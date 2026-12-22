import {
  formatSupabaseError,
  type ClassRecord,
  type StaffProfile,
  type StudentRecord,
} from './auth';
import { requireSupabase } from './client';

export const QLMS_CSV_HEADERS = [
  'Nama Santri',
  'Nama Panggilan',
  'NIS',
  'Nama Ortu (Ayah/Ibu)',
  'Kelas',
  'Nama Guru',
  'PIN',
] as const;

export const PIN_REGEX = /^[0-9]{6}$/;

export type PinValidationStatus = 'valid' | 'empty' | 'invalid' | 'duplicate';

export type CsvRowActionBadge =
  | 'Santri Baru'
  | 'Update Data & PIN'
  | 'Update Data'
  | 'PIN Tidak Valid'
  | 'PIN Duplikat';

export interface CsvImportRow {
  rowIndex: number;
  fullName: string;
  nickname: string;
  /** Disimpan strictly sebagai string untuk menjaga leading zero (mis. "00099") & alfanumerik ("HQ-747914"). */
  nis: string;
  parentName: string;
  className: string;
  teacherName: string;
  /** Nilai PIN mentah dari CSV (strictly string, mis. "001234" atau ""). */
  pin: string;
  pinStatus: PinValidationStatus;
  pinErrorHint?: string;
  duplicateConflictWith?: string;
  isNewStudent: boolean;
  isNewClassOrTeacher: boolean;
  existingStudentId?: string;
  existingPin?: string | null;
  actionBadge: CsvRowActionBadge;
  username: string;
  teacherEmail: string;
  included: boolean;
}

export interface CsvPreviewSummary {
  newStudents: number;
  updatedStudents: number;
  pinChanged: number;
  errorOrSkipped: number;
}

export interface CsvSaveResult {
  classesCreatedOrUpdated: number;
  studentsInserted: number;
  studentsUpdated: number;
  skippedErrors: number;
  missingTeachers: string[];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  const bytes = Array.from(new Uint8Array(hashBuffer));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Parser CSV RFC 4180 (strict string):
 * - Menghapus UTF-8 BOM (\uFEFF)
 * - Auto-deteksi pemisah `,` atau `;`
 * - Mendukung tanda kutip ganda (koma di dalam nama/ortu)
 * - Trim whitespace tanpa pernah mengubah NIS/PIN menjadi Number
 */
export function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/)[0] ?? '';
  const delimiter = firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

function findHeader(headers: string[], exactAliases: string[], partialAliases: string[] = []): number {
  const normalized = headers.map((h) => h.toLowerCase().replace(/\s+/g, ' ').trim());
  for (const alias of exactAliases) {
    const idx = normalized.findIndex((h) => h === alias);
    if (idx !== -1) return idx;
  }
  for (const alias of partialAliases) {
    const idx = normalized.findIndex((h) => h.includes(alias));
    if (idx !== -1) return idx;
  }
  return -1;
}

export interface ParseQlmCsvContext {
  existingStudents: Pick<StudentRecord, 'id' | 'nis' | 'full_name' | 'username' | 'pin'>[];
  existingClasses: Pick<ClassRecord, 'id' | 'name'>[];
  existingTeachers: Pick<StaffProfile, 'id' | 'email' | 'full_name'>[];
  overwritePin?: boolean;
}

/**
 * Mem-parse CSV format 7-kolom QLMS v1 (atau legacy 6-kolom tanpa PIN) dan memvalidasi
 * NIS, PIN 6-digit (mempertahankan leading zero), serta duplikasi PIN.
 */
export function parseAndValidateQlmCsv(
  csvText: string,
  context: ParseQlmCsvContext = {
    existingStudents: [],
    existingClasses: [],
    existingTeachers: [],
    overwritePin: true,
  },
): CsvImportRow[] {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    throw new Error('File CSV kosong atau tidak memiliki baris data.');
  }

  const headers = matrix[0];
  const idxFullName = findHeader(
    headers,
    ['nama santri', 'nama lengkap', 'full_name', 'nama'],
    ['nama santri'],
  );
  const idxNickname = findHeader(
    headers,
    ['nama panggilan', 'panggilan', 'nickname', 'nama_panggilan'],
    ['panggilan'],
  );
  const idxNis = findHeader(headers, ['nis'], ['nis']);
  const idxParent = findHeader(
    headers,
    ['nama ortu (ayah/ibu)', 'nama ortu', 'nama_ortu', 'ortu', 'orang tua'],
    ['ortu'],
  );
  const idxClass = findHeader(headers, ['kelas', 'class'], ['kelas']);
  const idxTeacher = findHeader(headers, ['nama guru', 'guru', 'pembimbing', 'teacher'], ['guru']);
  const idxPin = findHeader(
    headers,
    ['pin', 'pin_code', 'hafidzquest_pin', 'pin hafidzquest'],
    [],
  );

  if (idxFullName === -1 || idxNis === -1 || idxClass === -1) {
    throw new Error(
      'Kolom wajib tidak ditemukan. Pastikan CSV memiliki minimal kolom: Nama Santri, NIS, dan Kelas.',
    );
  }

  const overwritePin = context.overwritePin ?? true;
  const studentByNis = new Map<string, (typeof context.existingStudents)[number]>();
  const dbPinOwnerByPin = new Map<string, { nis: string; fullName: string }>();
  const usedUsernames = new Set<string>();

  for (const s of context.existingStudents) {
    const cleanNis = String(s.nis ?? '').trim().toLowerCase();
    if (cleanNis) studentByNis.set(cleanNis, s);
    if (s.username) usedUsernames.add(s.username.toLowerCase());
    if (s.pin) dbPinOwnerByPin.set(s.pin.trim(), { nis: s.nis, fullName: s.full_name });
  }

  const knownClassNames = new Set(context.existingClasses.map((c) => c.name.trim().toLowerCase()));
  const knownTeacherNames = new Set(
    context.existingTeachers.map((t) => t.full_name.trim().toLowerCase()),
  );
  const knownTeacherEmails = new Set(
    context.existingTeachers.map((t) => t.email.trim().toLowerCase()),
  );

  const csvPinSeen = new Map<string, { nis: string; fullName: string }>();
  const result: CsvImportRow[] = [];

  for (let r = 1; r < matrix.length; r += 1) {
    const cols = matrix[r];
    const fullName = String(cols[idxFullName] ?? '').trim();
    const nis = String(cols[idxNis] ?? '').trim();
    const className = String(cols[idxClass] ?? '').trim() || 'Umum';
    if (!fullName && !nis) continue;
    if (!fullName || !nis) {
      throw new Error(`Baris ${r + 1}: Nama Santri dan NIS tidak boleh kosong.`);
    }

    const nickname =
      (idxNickname !== -1 ? String(cols[idxNickname] ?? '').trim() : '') ||
      fullName.split(' ')[0];
    const parentName = idxParent !== -1 ? String(cols[idxParent] ?? '').trim() : '';
    const teacherName = idxTeacher !== -1 ? String(cols[idxTeacher] ?? '').trim() : '';
    const rawPin = idxPin !== -1 ? String(cols[idxPin] ?? '').trim() : '';

    const existing = studentByNis.get(nis.toLowerCase());
    const isNewStudent = !existing;

    let username = existing?.username ?? '';
    if (!username) {
      const baseSlug = slugify(nickname || fullName).slice(0, 16) || 'santri';
      const nisSuffix = slugify(nis).slice(-4) || '01';
      let candidate = `${baseSlug}_${nisSuffix}`;
      let counter = 2;
      while (usedUsernames.has(candidate)) {
        candidate = `${baseSlug}_${nisSuffix}${counter}`;
        counter += 1;
      }
      usedUsernames.add(candidate);
      username = candidate;
    }

    const teacherSlug = slugify(teacherName) || 'guru';
    const teacherEmail = `${teacherSlug}@guru.genqupa.com`;

    const isNewClass = !knownClassNames.has(className.toLowerCase());
    const isNewTeacher =
      Boolean(teacherName) &&
      teacherName !== '-' &&
      !knownTeacherNames.has(teacherName.toLowerCase()) &&
      !knownTeacherEmails.has(teacherEmail.toLowerCase());

    let pinStatus: PinValidationStatus = 'empty';
    let pinErrorHint: string | undefined;
    let duplicateConflictWith: string | undefined;

    if (rawPin.length === 0) {
      pinStatus = 'empty';
    } else if (!PIN_REGEX.test(rawPin)) {
      pinStatus = 'invalid';
      pinErrorHint =
        'Harus 6 digit teks — pastikan file CSV dari QLMS tidak disimpan ulang di Excel.';
    } else {
      const seenInCsv = csvPinSeen.get(rawPin);
      const ownerInDb = dbPinOwnerByPin.get(rawPin);
      if (seenInCsv && seenInCsv.nis.toLowerCase() !== nis.toLowerCase()) {
        pinStatus = 'duplicate';
        duplicateConflictWith = `CSV (${seenInCsv.fullName} / NIS ${seenInCsv.nis})`;
        pinErrorHint = `PIN sudah dipakai santri lain di CSV: ${seenInCsv.fullName} (NIS ${seenInCsv.nis}).`;
      } else if (ownerInDb && ownerInDb.nis.toLowerCase() !== nis.toLowerCase()) {
        pinStatus = 'duplicate';
        duplicateConflictWith = `Database (${ownerInDb.fullName} / NIS ${ownerInDb.nis})`;
        pinErrorHint = `PIN sudah dipakai santri lain di database: ${ownerInDb.fullName} (NIS ${ownerInDb.nis}).`;
      } else {
        pinStatus = 'valid';
        csvPinSeen.set(rawPin, { nis, fullName });
      }
    }

    const willUpdatePin =
      pinStatus === 'valid' &&
      (isNewStudent || (overwritePin && rawPin !== (existing?.pin ?? '')));

    const actionBadge: CsvRowActionBadge =
      pinStatus === 'invalid'
        ? 'PIN Tidak Valid'
        : pinStatus === 'duplicate'
          ? 'PIN Duplikat'
          : isNewStudent
            ? 'Santri Baru'
            : willUpdatePin
              ? 'Update Data & PIN'
              : 'Update Data';

    result.push({
      rowIndex: r,
      fullName,
      nickname,
      nis,
      parentName,
      className,
      teacherName: teacherName || '-',
      pin: rawPin,
      pinStatus,
      pinErrorHint,
      duplicateConflictWith,
      isNewStudent,
      isNewClassOrTeacher: isNewClass || isNewTeacher,
      existingStudentId: existing?.id,
      existingPin: existing?.pin ?? null,
      actionBadge,
      username,
      teacherEmail,
      included: pinStatus !== 'invalid' && pinStatus !== 'duplicate',
    });
  }

  if (result.length === 0) {
    throw new Error('Tidak ada baris santri yang valid di dalam CSV.');
  }
  return result;
}

export function summarizeCsvPreview(
  rows: CsvImportRow[],
  overwritePin: boolean,
): CsvPreviewSummary {
  let newStudents = 0;
  let updatedStudents = 0;
  let pinChanged = 0;
  let errorOrSkipped = 0;

  for (const row of rows) {
    if (!row.included || row.pinStatus === 'invalid' || row.pinStatus === 'duplicate') {
      errorOrSkipped += 1;
      continue;
    }
    if (row.isNewStudent) {
      newStudents += 1;
      if (row.pinStatus === 'valid') pinChanged += 1;
    } else {
      updatedStudents += 1;
      if (row.pinStatus === 'valid' && overwritePin && row.pin !== (row.existingPin ?? '')) {
        pinChanged += 1;
      }
    }
  }

  return { newStudents, updatedStudents, pinChanged, errorOrSkipped };
}

const IMPORT_CHUNK_SIZE = 25;

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Menyimpan hasil import CSV yang valid ke tabel Supabase `classes` dan `students`.
 * - Menggunakan chunk per 25 baris untuk memudahkan pelacakan error
 * - `upsert` berdasarkan `onConflict: 'nis'` untuk baris yang memiliki NIS
 * - `insert` terpisah untuk baris tanpa NIS
 * - Menyertakan `pin` teks dan `pin_hash` SHA-256 serta pesan error lengkap (code, message, details)
 */
export async function saveImportedCsvToSupabase(
  rows: CsvImportRow[],
  options: { overwritePin: boolean } = { overwritePin: true },
): Promise<CsvSaveResult> {
  const client = requireSupabase();
  const validRows = rows.filter(
    (r) => r.included && r.pinStatus !== 'invalid' && r.pinStatus !== 'duplicate',
  );
  const skippedErrors = rows.length - validRows.length;

  if (validRows.length === 0) {
    throw new Error('Tidak ada baris valid yang siap di-import. Perbaiki baris PIN yang error.');
  }

  const { data: teachersData, error: teacherErr } = await client
    .from('profiles')
    .select('id, email, full_name')
    .eq('role', 'guru');
  if (teacherErr) throw new Error(formatSupabaseError(teacherErr, 'Gagal memuat profil guru'));

  const teacherByEmail = new Map<string, string>();
  const teacherByName = new Map<string, string>();
  for (const t of teachersData ?? []) {
    if (t.email) teacherByEmail.set(String(t.email).toLowerCase(), String(t.id));
    if (t.full_name) teacherByName.set(String(t.full_name).toLowerCase().trim(), String(t.id));
  }

  const { data: existingClasses, error: classReadErr } = await client
    .from('classes')
    .select('id, name, teacher_id');
  if (classReadErr) throw new Error(formatSupabaseError(classReadErr, 'Gagal memuat kelas'));

  const classIdByName = new Map<string, string>();
  for (const c of existingClasses ?? []) {
    classIdByName.set(String(c.name).toLowerCase().trim(), String(c.id));
  }

  const missingTeachers = new Set<string>();
  const uniqueClasses = new Map<
    string,
    { name: string; teacherEmail: string; teacherName: string }
  >();
  for (const row of validRows) {
    const key = row.className.toLowerCase().trim();
    if (!uniqueClasses.has(key)) {
      uniqueClasses.set(key, {
        name: row.className,
        teacherEmail: row.teacherEmail,
        teacherName: row.teacherName,
      });
    }
  }

  let classesCount = 0;
  for (const [key, cls] of uniqueClasses.entries()) {
    const teacherId =
      teacherByEmail.get(cls.teacherEmail.toLowerCase()) ??
      teacherByName.get(cls.teacherName.toLowerCase().trim()) ??
      null;

    if (!teacherId && cls.teacherName && cls.teacherName !== '-') {
      missingTeachers.add(`${cls.teacherName} (${cls.teacherEmail})`);
    }

    const existingId = classIdByName.get(key);
    if (existingId) {
      if (teacherId) {
        const { error: updateClsErr } = await client
          .from('classes')
          .update({ teacher_id: teacherId })
          .eq('id', existingId);
        if (updateClsErr) {
          throw new Error(formatSupabaseError(updateClsErr, `Gagal memperbarui kelas "${cls.name}"`));
        }
      }
      classesCount += 1;
    } else {
      const { data: inserted, error: insertClassErr } = await client
        .from('classes')
        .insert({ name: cls.name, teacher_id: teacherId })
        .select('id')
        .single();
      if (insertClassErr) {
        throw new Error(formatSupabaseError(insertClassErr, `Gagal membuat kelas "${cls.name}"`));
      }
      if (inserted?.id) {
        classIdByName.set(key, String(inserted.id));
        classesCount += 1;
      }
    }
  }

  // Pastikan setiap baris memiliki username unik (lowercase, tanpa spasi) dalam batch ini
  const usedBatchUsernames = new Set<string>();
  const ensureUniqueUsername = (rawUsername: string, nis: string): string => {
    const base =
      rawUsername
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_]/g, '') || `santri_${slugify(nis) || '01'}`;
    let candidate = base;
    let suffix = 2;
    while (usedBatchUsernames.has(candidate)) {
      candidate = `${base}_${suffix}`;
      suffix += 1;
    }
    usedBatchUsernames.add(candidate);
    return candidate;
  };

  const nowIso = new Date().toISOString();
  const upsertWithNisPayloads: Record<string, unknown>[] = [];
  const insertWithoutNisPayloads: Record<string, unknown>[] = [];

  let studentsInserted = 0;
  let studentsUpdated = 0;

  for (const row of validRows) {
    const classId = classIdByName.get(row.className.toLowerCase().trim()) ?? null;
    const uniqueUsername = ensureUniqueUsername(row.username, row.nis);
    const shouldWritePin =
      row.pinStatus === 'valid' && (row.isNewStudent || options.overwritePin);
    const effectivePin = shouldWritePin
      ? row.pin
      : row.isNewStudent
        ? null
        : (row.existingPin ?? null);
    const effectivePinHash = effectivePin ? await sha256Hex(effectivePin) : null;

    const payload: Record<string, unknown> = {
      nis: row.nis.trim(),
      full_name: row.fullName,
      nickname: row.nickname,
      nama_panggilan: row.nickname,
      parent_name: row.parentName || null,
      nama_ortu: row.parentName || null,
      class_id: classId,
      username: uniqueUsername,
      pin: effectivePin,
      pin_hash: effectivePinHash,
      pin_updated_at: shouldWritePin ? nowIso : undefined,
      is_active: true,
    };

    if (row.isNewStudent) studentsInserted += 1;
    else studentsUpdated += 1;

    if (row.nis.trim().length > 0) {
      upsertWithNisPayloads.push(payload);
    } else {
      insertWithoutNisPayloads.push(payload);
    }
  }

  const upsertChunks = chunkArray(upsertWithNisPayloads, IMPORT_CHUNK_SIZE);
  for (let i = 0; i < upsertChunks.length; i += 1) {
    const chunk = upsertChunks[i];
    const startRow = i * IMPORT_CHUNK_SIZE + 1;
    const endRow = startRow + chunk.length - 1;
    const { error: upsertErr } = await client
      .from('students')
      .upsert(chunk, { onConflict: 'nis' });
    if (upsertErr) {
      throw new Error(
        formatSupabaseError(upsertErr, `Gagal upsert santri (baris ${startRow}–${endRow})`),
      );
    }
  }

  const insertChunks = chunkArray(insertWithoutNisPayloads, IMPORT_CHUNK_SIZE);
  for (let i = 0; i < insertChunks.length; i += 1) {
    const chunk = insertChunks[i];
    const startRow = i * IMPORT_CHUNK_SIZE + 1;
    const endRow = startRow + chunk.length - 1;
    const { error: insertErr } = await client.from('students').insert(chunk);
    if (insertErr) {
      throw new Error(
        formatSupabaseError(insertErr, `Gagal insert santri tanpa NIS (baris ${startRow}–${endRow})`),
      );
    }
  }

  return {
    classesCreatedOrUpdated: classesCount,
    studentsInserted,
    studentsUpdated,
    skippedErrors,
    missingTeachers: Array.from(missingTeachers),
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export interface ExportStudentCsvRow {
  fullName: string;
  nickname: string;
  nis: string;
  parentName: string;
  className: string;
  teacherName: string;
  pin: string;
}

/**
 * Membangun string CSV 7-kolom QLMS v1 dengan UTF-8 BOM dan PIN teks polos (tanpa wrapper Excel).
 */
export function buildQlm7ColCsv(rows: ExportStudentCsvRow[]): string {
  const lines = [
    QLMS_CSV_HEADERS.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [r.fullName, r.nickname, r.nis, r.parentName, r.className, r.teacherName, r.pin]
        .map((cell) => escapeCsvCell(String(cell ?? '')))
        .join(','),
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

function triggerCsvDownload(csvWithBom: string, filename: string): void {
  const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Mengunduh Template CSV 7-kolom QLMS v1 (UTF-8 BOM) beserta contoh leading-zero.
 */
export function downloadQlmTemplateCsv(): void {
  const csv = buildQlm7ColCsv([
    {
      fullName: 'Ahmad Fathan',
      nickname: 'Fathan',
      nis: '00099',
      parentName: 'Bapak Budi / Ibu Sari',
      className: 'Tahfidz 1A',
      teacherName: 'Ustadz Umar',
      pin: '001234',
    },
  ]);
  triggerCsvDownload(csv, 'template-santri-qlms-v1.csv');
}

/**
 * Mengunduh Export CSV 7-kolom dari daftar santri aktif di database atau hasil preview.
 */
export function downloadStudentsQlmCsv(
  rows: ExportStudentCsvRow[],
  filename = 'hafidzquest-santri-qlms-v1.csv',
): void {
  triggerCsvDownload(buildQlm7ColCsv(rows), filename);
}
