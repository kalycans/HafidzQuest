import { requireSupabase } from './client';

export type StaffRole = 'superadmin' | 'guru';

export interface StaffProfile {
  id: string;
  email: string;
  full_name: string;
  role: StaffRole;
  is_active: boolean;
}

export interface ClassRecord {
  id: string;
  name: string;
  teacher_id: string | null;
}

export interface StudentRecord {
  id: string;
  nis: string;
  full_name: string;
  nickname: string;
  nama_panggilan?: string | null;
  parent_name: string | null;
  nama_ortu?: string | null;
  class_id: string | null;
  username: string;
  pin: string | null;
  is_active: boolean;
  created_at?: string;
}

export function formatSupabaseError(
  err: { code?: string; message?: string; details?: string | null; hint?: string | null },
  context?: string,
): string {
  const parts: string[] = [];
  if (err.code) parts.push(`[${err.code}]`);
  if (err.message) parts.push(err.message);
  if (err.details) parts.push(`Detail: ${err.details}`);
  if (err.hint) parts.push(`Hint: ${err.hint}`);
  const detailText = parts.join(' — ') || 'Terjadi kesalahan pada server.';
  return context ? `${context}: ${detailText}` : detailText;
}

export interface WrongItemRecord {
  questionNo?: number;
  label?: string;
  promptText?: string;
  selectedText?: string;
  correctText?: string;
}

export interface GameSessionRecord {
  id: string;
  student_id: string;
  client_session_id: string;
  mode: 'sambung_ayat' | 'sambung_surat' | 'tebak_surat';
  category: 'juz30' | 'juz_lain';
  juz: number;
  portion: string;
  question_count: number;
  correct_count: number;
  score: number;
  accuracy_percent: number;
  lantern_lit: boolean;
  wrong_items: WrongItemRecord[];
  played_at: string;
  local_date?: string | null;
  answers?: unknown[];
}

/**
 * Login Superadmin atau Guru menggunakan Supabase Auth (email & password),
 * lalu memverifikasi profil aktif di tabel public.profiles.
 */
export async function signInStaff(email: string, password: string): Promise<StaffProfile> {
  const client = requireSupabase();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new Error('Email dan kata sandi wajib diisi.');
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error || !data.user) {
    throw new Error(
      error?.message === 'Invalid login credentials'
        ? 'Email atau kata sandi salah.'
        : error?.message ?? 'Gagal masuk ke akun pembimbing.',
    );
  }

  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('id, email, full_name, role, is_active')
    .eq('id', data.user.id)
    .single<StaffProfile>();

  if (profileError || !profile) {
    await client.auth.signOut();
    throw new Error('Profil admin atau guru tidak ditemukan di sistem.');
  }

  if (!profile.is_active) {
    await client.auth.signOut();
    throw new Error('Akun ini sedang dinonaktifkan. Hubungi superadmin.');
  }

  if (profile.role !== 'superadmin' && profile.role !== 'guru') {
    await client.auth.signOut();
    throw new Error('Akun tidak memiliki hak akses admin atau guru.');
  }

  return profile;
}

export async function signOutStaff(): Promise<void> {
  const client = requireSupabase();
  await client.auth.signOut();
}

export async function getCurrentStaffProfile(): Promise<StaffProfile | null> {
  const client = requireSupabase();
  const { data: sessionData } = await client.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) return null;

  const { data: profile, error } = await client
    .from('profiles')
    .select('id, email, full_name, role, is_active')
    .eq('id', userId)
    .single<StaffProfile>();

  if (error || !profile || !profile.is_active) return null;
  return profile;
}

export async function sendStaffPasswordReset(email: string): Promise<void> {
  const client = requireSupabase();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) throw new Error('Masukkan alamat email terlebih dahulu.');
  const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: `${window.location.origin}/admin`,
  });
  if (error) throw new Error(error.message);
}

/** Mengambil daftar kelas yang diampu oleh Guru tertentu (atau semua kelas untuk Superadmin). */
export async function fetchTeacherClasses(teacherId: string): Promise<ClassRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('classes')
    .select('id, name, teacher_id')
    .eq('teacher_id', teacherId)
    .order('name', { ascending: true });
  if (error) throw new Error(formatSupabaseError(error, 'Gagal memuat kelas guru'));
  return (data ?? []) as ClassRecord[];
}

export async function fetchAllClasses(): Promise<ClassRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('classes')
    .select('id, name, teacher_id')
    .order('name', { ascending: true });
  if (error) throw new Error(formatSupabaseError(error, 'Gagal memuat daftar kelas'));
  return (data ?? []) as ClassRecord[];
}

export async function fetchAllTeachers(): Promise<StaffProfile[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('id, email, full_name, role, is_active')
    .eq('role', 'guru')
    .order('full_name', { ascending: true });
  if (error) throw new Error(formatSupabaseError(error, 'Gagal memuat daftar guru'));
  return (data ?? []) as StaffProfile[];
}

export async function fetchStudentsByClass(classId: string): Promise<StudentRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('students')
    .select(
      'id, nis, full_name, nickname, nama_panggilan, parent_name, nama_ortu, class_id, username, pin, is_active, created_at',
    )
    .eq('class_id', classId)
    .order('full_name', { ascending: true });
  if (error) throw new Error(formatSupabaseError(error, 'Gagal memuat daftar santri kelas'));
  return (data ?? []) as StudentRecord[];
}

export async function fetchAllStudents(): Promise<StudentRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('students')
    .select(
      'id, nis, full_name, nickname, nama_panggilan, parent_name, nama_ortu, class_id, username, pin, is_active, created_at',
    )
    .order('full_name', { ascending: true });
  if (error) throw new Error(formatSupabaseError(error, 'Gagal memuat daftar santri'));
  return (data ?? []) as StudentRecord[];
}

export async function fetchStudentGameSessions(studentId: string): Promise<GameSessionRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('game_sessions')
    .select(
      'id, student_id, client_session_id, mode, category, juz, portion, question_count, correct_count, score, accuracy_percent, lantern_lit, wrong_items, played_at',
    )
    .eq('student_id', studentId)
    .order('played_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as GameSessionRecord[];
}
