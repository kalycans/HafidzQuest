import { describe, expect, it } from 'vitest';
import {
  buildQlm7ColCsv,
  parseAndValidateQlmCsv,
  summarizeCsvPreview,
} from './adminCsv';

describe('adminCsv QLMS v1 7-column sync', () => {
  it('mempertahankan leading zero pada NIS ("00099") dan PIN ("001234") saat import & export', () => {
    const csv = [
      '\uFEFFNama Santri,Nama Panggilan,NIS,Nama Ortu (Ayah/Ibu),Kelas,Nama Guru,PIN',
      '"Ahmad, Fathan",Fathan,00099,"Bapak Budi, Ibu Sari",Tahfidz 1A,Ustadz Umar,001234',
    ].join('\n');

    const rows = parseAndValidateQlmCsv(csv, {
      existingStudents: [],
      existingClasses: [],
      existingTeachers: [],
      overwritePin: true,
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].nis).toBe('00099');
    expect(rows[0].pin).toBe('001234');
    expect(rows[0].fullName).toBe('Ahmad, Fathan');
    expect(rows[0].pinStatus).toBe('valid');
    expect(rows[0].actionBadge).toBe('Santri Baru');

    const exported = buildQlm7ColCsv([
      {
        fullName: rows[0].fullName,
        nickname: rows[0].nickname,
        nis: rows[0].nis,
        parentName: rows[0].parentName,
        className: rows[0].className,
        teacherName: rows[0].teacherName,
        pin: rows[0].pin,
      },
    ]);

    expect(exported.startsWith('\uFEFFNama Santri,Nama Panggilan,NIS,Nama Ortu (Ayah/Ibu),Kelas,Nama Guru,PIN')).toBe(true);
    expect(exported).toContain(',00099,');
    expect(exported).toContain(',001234');
    expect(exported).not.toContain('="001234"');
  });

  it('mendukung format legacy 6-kolom (tanpa PIN) dengan status PIN kosong', () => {
    const csv = [
      'Nama Santri;Nama Panggilan;NIS;Nama Ortu (Ayah/Ibu);Kelas;Nama Guru',
      'Zayd;Zayd;HQ-747914;Bapak Ali;Tahfidz 2;Ustadzah Fatimah',
    ].join('\n');

    const rows = parseAndValidateQlmCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].nis).toBe('HQ-747914');
    expect(rows[0].pin).toBe('');
    expect(rows[0].pinStatus).toBe('empty');
    expect(rows[0].included).toBe(true);
  });

  it('menandai PIN tidak valid (5 digit / huruf) dan PIN duplikat di CSV maupun DB', () => {
    const csv = [
      'Nama Santri,Nama Panggilan,NIS,Nama Ortu (Ayah/Ibu),Kelas,Nama Guru,PIN',
      'Santri A,A,00001,Ortu A,1A,Guru 1,12345',
      'Santri B,B,00002,Ortu B,1A,Guru 1,048291',
      'Santri C,C,00003,Ortu C,1A,Guru 1,048291',
      'Santri D,D,00004,Ortu D,1A,Guru 1,999888',
    ].join('\n');

    const rows = parseAndValidateQlmCsv(csv, {
      existingStudents: [
        { id: 's-db', nis: '00099', full_name: 'Santri DB', username: 'db_99', pin: '999888' },
      ],
      existingClasses: [],
      existingTeachers: [],
      overwritePin: true,
    });

    expect(rows[0].pinStatus).toBe('invalid');
    expect(rows[0].actionBadge).toBe('PIN Tidak Valid');
    expect(rows[0].included).toBe(false);

    expect(rows[1].pinStatus).toBe('valid');
    expect(rows[1].included).toBe(true);

    expect(rows[2].pinStatus).toBe('duplicate');
    expect(rows[2].actionBadge).toBe('PIN Duplikat');
    expect(rows[2].included).toBe(false);

    expect(rows[3].pinStatus).toBe('duplicate');
    expect(rows[3].duplicateConflictWith).toContain('00099');

    const summary = summarizeCsvPreview(rows, true);
    expect(summary).toEqual({
      newStudents: 1,
      updatedStudents: 0,
      pinChanged: 1,
      errorOrSkipped: 3,
    });
  });

  it('mencocokkan santri lama berdasarkan NIS dan menghormati opsi overwritePin', () => {
    const csv = [
      'Nama Santri,Nama Panggilan,NIS,Nama Ortu (Ayah/Ibu),Kelas,Nama Guru,PIN',
      'Fathan,Fathan,00099,Budi,1B,Umar,001234',
    ].join('\n');

    const rowsOverwrite = parseAndValidateQlmCsv(csv, {
      existingStudents: [
        { id: 's-1', nis: '00099', full_name: 'Fathan', username: 'fathan_99', pin: '654321' },
      ],
      existingClasses: [{ id: 'c-1', name: '1B' }],
      existingTeachers: [{ id: 't-1', email: 'umar@guru.genqupa.com', full_name: 'Umar' }],
      overwritePin: true,
    });

    expect(rowsOverwrite[0].isNewStudent).toBe(false);
    expect(rowsOverwrite[0].actionBadge).toBe('Update Data & PIN');

    const rowsKeep = parseAndValidateQlmCsv(csv, {
      existingStudents: [
        { id: 's-1', nis: '00099', full_name: 'Fathan', username: 'fathan_99', pin: '654321' },
      ],
      existingClasses: [{ id: 'c-1', name: '1B' }],
      existingTeachers: [{ id: 't-1', email: 'umar@guru.genqupa.com', full_name: 'Umar' }],
      overwritePin: false,
    });

    expect(rowsKeep[0].actionBadge).toBe('Update Data');
  });
});
