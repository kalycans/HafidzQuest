import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../app/PageShell';
import { Button } from '../../../components/Button';
import { StackedCard } from '../../../components/StackedCard';
import { LoadingState, Notice } from '../../../components/States';
import {
  downloadQlmTemplateCsv,
  downloadStudentsQlmCsv,
  parseAndValidateQlmCsv,
  saveImportedCsvToSupabase,
  summarizeCsvPreview,
  type CsvImportRow,
  type CsvSaveResult,
} from '../../../services/supabase/adminCsv';
import {
  fetchAllClasses,
  fetchAllStudents,
  fetchAllTeachers,
  getCurrentStaffProfile,
  signOutStaff,
  type ClassRecord,
  type StaffProfile,
  type StudentRecord,
} from '../../../services/supabase/auth';

type AdminTab = 'csv' | 'classes' | 'students';
type StudentFilter = 'all' | 'no_pin';

/**
 * Panel Superadmin (superadmin@genqupa.com):
 * - Modul Import/Export CSV (QLMS v1 7-kolom) dengan validasi PIN 6-digit
 * - Daftar Kelas & Guru
 * - Daftar Santri dengan kolom PIN (masking + Eye toggle + Copy + filter Belum Ada PIN)
 */
export function SuperadminDashboardPage() {
  const navigate = useNavigate();
  const [staff, setStaff] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>('csv');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Data Master
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [teachers, setTeachers] = useState<StaffProfile[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);

  // Modul CSV
  const [rawCsvText, setRawCsvText] = useState<string>('');
  const [csvFileName, setCsvFileName] = useState<string>('');
  const [overwritePin, setOverwritePin] = useState<boolean>(true);
  const [csvRows, setCsvRows] = useState<CsvImportRow[]>([]);
  const [savingCsv, setSavingCsv] = useState(false);
  const [saveResult, setSaveResult] = useState<CsvSaveResult | null>(null);

  // Filter & state PIN pada Daftar Santri
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [revealedPins, setRevealedPins] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadMasterData = async () => {
    const [cls, tch, std] = await Promise.all([
      fetchAllClasses(),
      fetchAllTeachers(),
      fetchAllStudents(),
    ]);
    setClasses(cls);
    setTeachers(tch);
    setStudents(std);
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const current = await getCurrentStaffProfile();
        if (cancelled) return;
        if (!current) {
          navigate('/admin', { replace: true });
          return;
        }
        if (current.role !== 'superadmin') {
          navigate('/admin/guru', { replace: true });
          return;
        }
        setStaff(current);
        await loadMasterData();
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data superadmin.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const runCsvValidation = (text: string, overwrite: boolean) => {
    const parsed = parseAndValidateQlmCsv(text, {
      existingStudents: students,
      existingClasses: classes,
      existingTeachers: teachers,
      overwritePin: overwrite,
    });
    setCsvRows(parsed);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSaveResult(null);
    setCsvFileName(file.name);
    try {
      const text = await file.text();
      setRawCsvText(text);
      runCsvValidation(text, overwritePin);
    } catch (err) {
      setRawCsvText('');
      setCsvRows([]);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file CSV.');
    }
  };

  const handleOverwriteToggle = (checked: boolean) => {
    setOverwritePin(checked);
    if (rawCsvText) {
      try {
        runCsvValidation(rawCsvText, checked);
      } catch {
        // Abaikan jika raw text belum valid
      }
    }
  };

  const toggleRowIncluded = (rowIndex: number) => {
    setCsvRows((prev) =>
      prev.map((row) =>
        row.rowIndex === rowIndex && row.pinStatus !== 'invalid' && row.pinStatus !== 'duplicate'
          ? { ...row, included: !row.included }
          : row,
      ),
    );
  };

  const previewSummary = useMemo(
    () => summarizeCsvPreview(csvRows, overwritePin),
    [csvRows, overwritePin],
  );

  const handleConfirmImport = async () => {
    if (csvRows.length === 0 || savingCsv) return;
    setSavingCsv(true);
    setErrorMsg(null);
    setSaveResult(null);
    try {
      const res = await saveImportedCsvToSupabase(csvRows, { overwritePin });
      setSaveResult(res);
      await loadMasterData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data ke Supabase.');
    } finally {
      setSavingCsv(false);
    }
  };

  const classById = useMemo(() => {
    const map = new Map<string, ClassRecord>();
    for (const c of classes) map.set(c.id, c);
    return map;
  }, [classes]);

  const handleExportStudentsCsv = () => {
    const exportRows = students.map((s) => {
      const cls = s.class_id ? classById.get(s.class_id) : undefined;
      const teacher = cls?.teacher_id ? teachers.find((t) => t.id === cls.teacher_id) : undefined;
      return {
        fullName: s.full_name,
        nickname: s.nama_panggilan ?? s.nickname,
        nis: s.nis,
        parentName: s.nama_ortu ?? s.parent_name ?? '',
        className: cls?.name ?? '',
        teacherName: teacher?.full_name ?? '',
        pin: s.pin ?? '',
      };
    });
    downloadStudentsQlmCsv(exportRows);
  };

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (studentFilter === 'no_pin' && s.pin) return false;
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        (s.nama_panggilan ?? s.nickname).toLowerCase().includes(q)
      );
    });
  }, [students, studentFilter, searchQuery]);

  const noPinCount = useMemo(() => students.filter((s) => !s.pin).length, [students]);

  const handleCopyPin = async (studentId: string, pin: string) => {
    try {
      await navigator.clipboard.writeText(pin);
      setCopiedId(studentId);
      window.setTimeout(() => setCopiedId((prev) => (prev === studentId ? null : prev)), 1800);
    } catch {
      // Clipboard bisa diblokir pada konteks non-HTTPS
    }
  };

  const handleLogout = async () => {
    await signOutStaff();
    navigate('/admin', { replace: true });
  };

  if (loading) {
    return (
      <PageShell>
        <div className="flex flex-1 flex-col justify-center px-page-margin py-gutter-xl">
          <LoadingState label="Memuat panel Superadmin..." />
        </div>
      </PageShell>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-gutter-xl bg-surface px-page-margin py-gutter-xl text-on-surface">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <span className="font-label text-label-md text-on-surface-variant">
            Panel Superadmin · HafidzQuest
          </span>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {staff?.full_name || staff?.email}
          </h1>
        </div>
        <Button type="button" variant="secondary" icon="logout" onClick={handleLogout}>
          Keluar
        </Button>
      </header>

      {/* Navigasi Tab */}
      <nav aria-label="Menu Superadmin" className="flex flex-wrap gap-gutter-sm">
        {(
          [
            { id: 'csv', label: 'Import / Export CSV (QLMS v1)' },
            { id: 'students', label: `Daftar Santri (${students.length})` },
            { id: 'classes', label: `Kelas & Guru (${classes.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`press ink-border min-h-11 rounded-full px-gutter-lg font-label text-label-lg ${
              tab === item.id ? 'bg-primary text-on-primary' : 'bg-mint-surface text-on-mint-surface'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {errorMsg ? (
        <Notice icon="error" title="Terjadi kesalahan" tone="yellow">
          <p>{errorMsg}</p>
        </Notice>
      ) : null}

      {tab === 'csv' ? (
        <section className="flex flex-col gap-gutter-xl">
          <StackedCard offset="primary" className="flex flex-col gap-gutter-lg bg-mint-surface p-gutter-xl">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-on-mint-surface">
                Sinkronisasi CSV QLMS v1 (7 Kolom)
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Mendukung format 7 kolom:{' '}
                <code className="rounded bg-surface px-1.5 py-0.5 text-xs">
                  Nama Santri,Nama Panggilan,NIS,Nama Ortu (Ayah/Ibu),Kelas,Nama Guru,PIN
                </code>{' '}
                maupun format lama 6 kolom. NIS dan PIN 6 digit dibaca sebagai teks agar angka nol di
                depan (mis. <code className="rounded bg-surface px-1 text-xs">001234</code>) tidak
                hilang.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md">
              <label className="press ink-border inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-surface px-gutter-lg font-label text-label-lg text-on-surface">
                <span className="material-symbols-outlined text-[20px] leading-none" aria-hidden="true">
                  upload_file
                </span>
                <span>{csvFileName ? `File: ${csvFileName}` : 'Pilih File CSV'}</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              <Button
                type="button"
                variant="secondary"
                icon="description"
                onClick={downloadQlmTemplateCsv}
              >
                Download Template CSV
              </Button>

              <Button
                type="button"
                variant="secondary"
                icon="download"
                disabled={students.length === 0}
                onClick={handleExportStudentsCsv}
              >
                Export CSV ({students.length} Santri)
              </Button>
            </div>

            <label className="flex cursor-pointer items-center gap-gutter-sm font-body text-body-md text-on-mint-surface">
              <input
                type="checkbox"
                checked={overwritePin}
                onChange={(e) => handleOverwriteToggle(e.target.checked)}
                className="ink-border h-5 w-5 rounded-sm accent-primary"
              />
              <span>Timpa PIN lama jika kolom PIN di CSV terisi</span>
            </label>

            {saveResult ? (
              <div className="ink-border rounded-card bg-yellow-surface p-gutter-md font-body text-body-md text-on-yellow-surface">
                <p className="font-label text-label-md">
                  Import selesai: {saveResult.studentsInserted} santri baru,{' '}
                  {saveResult.studentsUpdated} santri diperbarui,{' '}
                  {saveResult.classesCreatedOrUpdated} kelas tersinkron
                  {saveResult.skippedErrors > 0
                    ? `, ${saveResult.skippedErrors} baris dilewati.`
                    : '.'}
                </p>
                {saveResult.missingTeachers.length > 0 ? (
                  <p className="mt-1 text-on-surface-variant">
                    Catatan: Akun guru berikut belum terdaftar di Supabase Auth:{' '}
                    {saveResult.missingTeachers.join(', ')}.
                  </p>
                ) : null}
              </div>
            ) : null}
          </StackedCard>

          {csvRows.length > 0 ? (
            <div className="flex flex-col gap-gutter-md">
              {/* Ringkasan sebelum Konfirmasi & Import */}
              <div className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
                <div className="ink-border rounded-card bg-mint-surface p-gutter-md">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Santri Baru
                  </span>
                  <p className="font-headline text-headline-md tabular-nums">
                    {previewSummary.newStudents}
                  </p>
                </div>
                <div className="ink-border rounded-card bg-surface p-gutter-md">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Santri Di-update
                  </span>
                  <p className="font-headline text-headline-md tabular-nums">
                    {previewSummary.updatedStudents}
                  </p>
                </div>
                <div className="ink-border rounded-card bg-yellow-surface p-gutter-md">
                  <span className="font-label text-label-md text-on-surface-variant">
                    PIN Baru / Berubah
                  </span>
                  <p className="font-headline text-headline-md tabular-nums">
                    {previewSummary.pinChanged}
                  </p>
                </div>
                <div className="ink-border rounded-card bg-surface-subtle p-gutter-md">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Baris Error / Dilewati
                  </span>
                  <p className="font-headline text-headline-md tabular-nums text-error">
                    {previewSummary.errorOrSkipped}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <p className="font-body text-body-md text-on-surface-variant">
                  Pratinjau {csvRows.length} baris dari file CSV. Baris dengan status PIN error tidak
                  akan disimpan.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  icon="cloud_upload"
                  disabled={
                    savingCsv ||
                    previewSummary.newStudents + previewSummary.updatedStudents === 0
                  }
                  onClick={handleConfirmImport}
                >
                  {savingCsv
                    ? 'Menyimpan...'
                    : `Konfirmasi & Import (${
                        previewSummary.newStudents + previewSummary.updatedStudents
                      })`}
                </Button>
              </div>

              <div className="ink-border overflow-x-auto rounded-card bg-surface">
                <table className="w-full border-collapse text-left font-body text-body-md">
                  <thead className="border-b border-outline bg-surface-subtle font-label text-label-md">
                    <tr>
                      <th className="p-gutter-md">Pilih</th>
                      <th className="p-gutter-md">NIS</th>
                      <th className="p-gutter-md">Nama Santri</th>
                      <th className="p-gutter-md">Kelas &amp; Guru</th>
                      <th className="p-gutter-md">PIN (6 Digit)</th>
                      <th className="p-gutter-md">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvRows.map((row) => {
                      const isBlocked =
                        row.pinStatus === 'invalid' || row.pinStatus === 'duplicate';
                      return (
                        <tr
                          key={`${row.nis}-${row.rowIndex}`}
                          className={`border-b border-outline-muted ${
                            isBlocked ? 'bg-yellow-surface/40' : ''
                          }`}
                        >
                          <td className="p-gutter-md">
                            <input
                              type="checkbox"
                              checked={row.included}
                              disabled={isBlocked}
                              onChange={() => toggleRowIncluded(row.rowIndex)}
                              aria-label={`Sertakan ${row.fullName}`}
                              className="ink-border h-4 w-4 accent-primary disabled:opacity-40"
                            />
                          </td>
                          <td className="p-gutter-md font-mono tabular-nums">{row.nis}</td>
                          <td className="p-gutter-md">
                            <p className="font-label text-label-md">{row.fullName}</p>
                            <p className="text-xs text-on-surface-variant">
                              Panggilan: {row.nickname} · Ortu: {row.parentName || '-'}
                            </p>
                          </td>
                          <td className="p-gutter-md">
                            <p>{row.className}</p>
                            <p className="text-xs text-on-surface-variant">{row.teacherName}</p>
                            {row.isNewClassOrTeacher ? (
                              <span className="mt-1 inline-block rounded-full bg-surface-subtle px-2 py-0.5 font-label text-[11px] text-on-surface">
                                Kelas/Guru Baru
                              </span>
                            ) : null}
                          </td>
                          <td className="p-gutter-md font-mono tabular-nums">
                            {row.pin ? (
                              <span className={isBlocked ? 'font-bold text-error' : 'font-bold'}>
                                {row.pin}
                              </span>
                            ) : (
                              <span className="text-xs text-on-surface-variant">PIN Kosong</span>
                            )}
                          </td>
                          <td className="p-gutter-md">
                            <span
                              className={`ink-border inline-block rounded-full px-2.5 py-0.5 font-label text-xs ${
                                isBlocked
                                  ? 'bg-yellow-surface text-error'
                                  : row.actionBadge === 'Santri Baru'
                                    ? 'bg-mint-surface text-on-mint-surface'
                                    : 'bg-surface text-on-surface'
                              }`}
                            >
                              {row.actionBadge}
                            </span>
                            {row.pinErrorHint ? (
                              <p className="mt-1 max-w-xs text-xs text-error">
                                {row.pinErrorHint}
                              </p>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'students' ? (
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => setStudentFilter('all')}
                className={`press ink-border min-h-10 rounded-full px-gutter-md font-label text-label-md ${
                  studentFilter === 'all' ? 'bg-primary text-on-primary' : 'bg-surface'
                }`}
              >
                Semua ({students.length})
              </button>
              <button
                type="button"
                onClick={() => setStudentFilter('no_pin')}
                className={`press ink-border min-h-10 rounded-full px-gutter-md font-label text-label-md ${
                  studentFilter === 'no_pin'
                    ? 'bg-yellow-surface text-on-yellow-surface'
                    : 'bg-surface'
                }`}
              >
                Belum Ada PIN ({noPinCount})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau NIS..."
                className="ink-border min-h-10 rounded-field bg-surface px-gutter-md font-body text-body-md text-on-surface"
              />
              <Button
                type="button"
                variant="secondary"
                icon="download"
                disabled={students.length === 0}
                onClick={handleExportStudentsCsv}
              >
                Export CSV
              </Button>
            </div>
          </div>

          <div className="ink-border overflow-x-auto rounded-card bg-surface">
            <table className="w-full border-collapse text-left font-body text-body-md">
              <thead className="border-b border-outline bg-surface-subtle font-label text-label-md">
                <tr>
                  <th className="p-gutter-md">NIS</th>
                  <th className="p-gutter-md">Nama Santri</th>
                  <th className="p-gutter-md">Kelas</th>
                  <th className="p-gutter-md">PIN</th>
                  <th className="p-gutter-md">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((s) => {
                  const revealed = Boolean(revealedPins[s.id]);
                  return (
                    <tr key={s.id} className="border-b border-outline-muted">
                      <td className="p-gutter-md font-mono tabular-nums">{s.nis}</td>
                      <td className="p-gutter-md">
                        <p className="font-label text-label-md">{s.full_name}</p>
                        <p className="text-xs text-on-surface-variant">
                          Panggilan: {s.nama_panggilan ?? s.nickname}
                        </p>
                      </td>
                      <td className="p-gutter-md">
                        {(s.class_id ? classById.get(s.class_id)?.name : undefined) ?? '-'}
                      </td>
                      <td className="p-gutter-md">
                        {s.pin ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-mono font-bold tabular-nums">
                              {revealed ? s.pin : '••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedPins((prev) => ({ ...prev, [s.id]: !prev[s.id] }))
                              }
                              aria-label={revealed ? 'Sembunyikan PIN' : 'Lihat PIN'}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface"
                            >
                              {revealed ? (
                                <EyeOff className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Eye className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyPin(s.id, s.pin!)}
                              aria-label="Salin PIN"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface"
                            >
                              {copiedId === s.id ? (
                                <Check className="h-4 w-4 text-success" aria-hidden="true" />
                              ) : (
                                <Copy className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="ink-border inline-block rounded-full bg-yellow-surface px-2.5 py-0.5 font-label text-xs text-on-yellow-surface">
                            Belum ada PIN
                          </span>
                        )}
                      </td>
                      <td className="p-gutter-md">
                        <span className="ink-border rounded-full bg-mint-surface px-gutter-sm py-gutter-xs font-label text-label-md">
                          {s.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-gutter-lg text-center text-on-surface-variant">
                      Tidak ada santri yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === 'classes' ? (
        <section className="grid gap-gutter-lg md:grid-cols-2">
          <div className="ink-border flex flex-col gap-gutter-md rounded-card bg-surface p-gutter-lg">
            <h2 className="font-title text-title-md text-on-surface">Daftar Kelas</h2>
            {classes.map((cls) => {
              const teacher = teachers.find((t) => t.id === cls.teacher_id);
              return (
                <div
                  key={cls.id}
                  className="flex items-center justify-between border-b border-outline-muted pb-gutter-sm"
                >
                  <span className="font-label text-label-md">{cls.name}</span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    {teacher ? teacher.full_name : 'Belum ada guru'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="ink-border flex flex-col gap-gutter-md rounded-card bg-surface p-gutter-lg">
            <h2 className="font-title text-title-md text-on-surface">Daftar Guru</h2>
            {teachers.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between border-b border-outline-muted pb-gutter-sm"
              >
                <div>
                  <p className="font-label text-label-md">{t.full_name}</p>
                  <p className="font-body text-body-md text-on-surface-variant">{t.email}</p>
                </div>
                <span className="ink-border rounded-full bg-mint-surface px-gutter-sm py-gutter-xs font-label text-label-md">
                  {t.is_active ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
