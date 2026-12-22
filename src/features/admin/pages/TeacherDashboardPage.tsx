import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../app/PageShell';
import { Button } from '../../../components/Button';
import { StackedCard } from '../../../components/StackedCard';
import { LoadingState, Notice } from '../../../components/States';
import { formatDateId, modeLabel, portionLabel } from '../../../lib/quizLabels';
import type { Portion, QuizMode } from '../../../types/quiz';
import {
  fetchStudentGameSessions,
  fetchStudentsByClass,
  fetchTeacherClasses,
  getCurrentStaffProfile,
  signOutStaff,
  type ClassRecord,
  type GameSessionRecord,
  type StaffProfile,
  type StudentRecord,
} from '../../../services/supabase/auth';

/**
 * Dashboard Guru: memantau kelas yang diampu, daftar santri di kelasnya,
 * riwayat latihan, skor, akurasi, dan ayat yang salah dari game_sessions (RLS).
 */
export function TeacherDashboardPage() {
  const navigate = useNavigate();
  const [staff, setStaff] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [sessions, setSessions] = useState<GameSessionRecord[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [showSelectedPin, setShowSelectedPin] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);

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
        if (current.role === 'superadmin') {
          navigate('/admin/superadmin', { replace: true });
          return;
        }
        setStaff(current);
        const teacherClasses = await fetchTeacherClasses(current.id);
        if (cancelled) return;
        setClasses(teacherClasses);
        if (teacherClasses.length > 0) {
          setSelectedClassId(teacherClasses[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data guru.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    if (!selectedClassId) {
      setStudents([]);
      setSelectedStudent(null);
      return;
    }
    let cancelled = false;
    void fetchStudentsByClass(selectedClassId)
      .then((rows) => {
        if (cancelled) return;
        setStudents(rows);
        setSelectedStudent(rows[0] ?? null);
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar santri.');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedClassId]);

  useEffect(() => {
    if (!selectedStudent) {
      setSessions([]);
      return;
    }
    let cancelled = false;
    setSessionsLoading(true);
    void fetchStudentGameSessions(selectedStudent.id)
      .then((rows) => {
        if (!cancelled) setSessions(rows);
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat riwayat santri.');
      })
      .finally(() => {
        if (!cancelled) setSessionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStudent]);

  const handleCopyPin = async (pin: string) => {
    try {
      await navigator.clipboard.writeText(pin);
      setCopiedPin(true);
      window.setTimeout(() => setCopiedPin(false), 1800);
    } catch {
      // Clipboard bisa diblokir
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
          <LoadingState label="Memuat dashboard guru..." />
        </div>
      </PageShell>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-gutter-xl bg-surface px-page-margin py-gutter-xl text-on-surface">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <span className="font-label text-label-md text-on-surface-variant">
            Dashboard Guru · HafidzQuest
          </span>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {staff?.full_name || staff?.email}
          </h1>
        </div>
        <Button type="button" variant="secondary" icon="logout" onClick={handleLogout}>
          Keluar
        </Button>
      </header>

      {errorMsg ? (
        <Notice icon="error" title="Terjadi kendala" tone="yellow">
          <p>{errorMsg}</p>
        </Notice>
      ) : null}

      {classes.length === 0 ? (
        <Notice icon="school" title="Belum ada kelas yang diampu" tone="mint">
          <p>
            Akun guru Anda belum dihubungkan ke kelas mana pun. Hubungi Superadmin untuk menautkan
            kelas melalui import CSV atau pengaturan kelas.
          </p>
        </Notice>
      ) : (
        <>
          {/* Pilih kelas */}
          <section aria-label="Kelas yang diampu" className="flex flex-wrap gap-gutter-sm">
            {classes.map((cls) => {
              const active = cls.id === selectedClassId;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`press ink-border min-h-11 rounded-full px-gutter-lg font-label text-label-lg ${
                    active ? 'bg-primary text-on-primary' : 'bg-mint-surface text-on-mint-surface'
                  }`}
                >
                  {cls.name}
                </button>
              );
            })}
          </section>

          <div className="grid gap-gutter-xl md:grid-cols-12">
            {/* Daftar Santri */}
            <section className="flex flex-col gap-gutter-md md:col-span-4">
              <h2 className="font-title text-title-md text-on-surface">
                Daftar Santri ({students.length})
              </h2>
              <div className="flex flex-col gap-gutter-sm">
                {students.map((student) => {
                  const selected = selectedStudent?.id === student.id;
                  return (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => setSelectedStudent(student)}
                      className={`press ink-border flex flex-col gap-0.5 rounded-card p-gutter-md text-left ${
                        selected ? 'bg-mint-surface' : 'bg-surface hover:bg-surface-subtle'
                      }`}
                    >
                      <span className="font-label text-label-lg text-on-surface">
                        {student.full_name}
                      </span>
                      <span className="font-body text-body-md text-on-surface-variant">
                        @{student.username} · NIS {student.nis}
                      </span>
                    </button>
                  );
                })}
                {students.length === 0 ? (
                  <p className="font-body text-body-md text-on-surface-variant">
                    Belum ada santri di kelas ini.
                  </p>
                ) : null}
              </div>
            </section>

            {/* Detail Progres Santri */}
            <section className="flex flex-col gap-gutter-md md:col-span-8">
              {selectedStudent ? (
                <>
                  <StackedCard offset="primary" className="flex flex-col gap-gutter-sm bg-mint-surface p-gutter-lg">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <div>
                        <h2 className="font-headline text-headline-md text-on-surface">
                          {selectedStudent.full_name}
                        </h2>
                        <p className="font-body text-body-md text-on-surface-variant">
                          Panggilan: {selectedStudent.nama_panggilan ?? selectedStudent.nickname} ·
                          NIS: {selectedStudent.nis} · Ortu:{' '}
                          {selectedStudent.nama_ortu ?? selectedStudent.parent_name ?? '-'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        {selectedStudent.pin ? (
                          <div className="ink-border inline-flex items-center gap-1.5 rounded-full bg-surface px-gutter-md py-gutter-xs">
                            <span className="font-label text-label-md text-on-surface-variant">
                              PIN:
                            </span>
                            <span className="font-mono font-bold tabular-nums">
                              {showSelectedPin ? selectedStudent.pin : '••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowSelectedPin((prev) => !prev)}
                              aria-label={showSelectedPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface"
                            >
                              {showSelectedPin ? (
                                <EyeOff className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Eye className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyPin(selectedStudent.pin!)}
                              aria-label="Salin PIN"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface"
                            >
                              {copiedPin ? (
                                <Check className="h-4 w-4 text-success" aria-hidden="true" />
                              ) : (
                                <Copy className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="ink-border rounded-full bg-yellow-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-yellow-surface">
                            Belum ada PIN
                          </span>
                        )}
                        <span className="ink-border rounded-full bg-yellow-surface px-gutter-md py-gutter-xs font-label text-label-md tabular-nums">
                          {sessions.length} sesi selesai
                        </span>
                      </div>
                    </div>
                  </StackedCard>

                  {sessionsLoading ? (
                    <LoadingState label="Memuat riwayat latihan..." />
                  ) : sessions.length === 0 ? (
                    <p className="ink-border rounded-card bg-surface-subtle p-gutter-lg font-body text-body-md text-on-surface-variant">
                      Santri ini belum memiliki riwayat latihan yang tersinkronkan.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-gutter-md">
                      {sessions.map((item) => (
                        <div
                          key={item.id}
                          className="ink-border flex flex-col gap-gutter-sm rounded-card bg-surface p-gutter-lg"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                            <div>
                              <h3 className="font-title text-title-md text-on-surface">
                                {modeLabel(item.mode as QuizMode)} · Juz {item.juz} (
                                {portionLabel(item.portion as Portion)})
                              </h3>
                              <p className="font-body text-body-md text-on-surface-variant">
                                {formatDateId(item.played_at)}
                              </p>
                            </div>
                            <div className="flex items-center gap-gutter-sm">
                              <span className="ink-border rounded-full bg-mint-surface px-gutter-md py-gutter-xs font-label text-label-md tabular-nums">
                                Skor {item.score}
                              </span>
                              <span className="ink-border rounded-full bg-yellow-surface px-gutter-md py-gutter-xs font-label text-label-md tabular-nums">
                                Akurasi {item.accuracy_percent}%
                              </span>
                            </div>
                          </div>

                          <p className="font-body text-body-md text-on-surface-variant">
                            Benar {item.correct_count} dari {item.question_count} soal · Lentera:{' '}
                            {item.lantern_lit ? 'Menyala' : 'Belum menyala'}
                          </p>

                          {Array.isArray(item.wrong_items) && item.wrong_items.length > 0 ? (
                            <details className="ink-border rounded-card bg-surface-subtle p-gutter-md">
                              <summary className="cursor-pointer font-label text-label-md text-on-surface">
                                Lihat {item.wrong_items.length} ayat yang perlu muraja&apos;ah
                              </summary>
                              <ul className="mt-gutter-sm flex flex-col gap-gutter-xs">
                                {item.wrong_items.map((w, idx) => (
                                  <li
                                    key={idx}
                                    className="border-t border-outline-muted pt-gutter-xs font-body text-body-md"
                                  >
                                    <span className="font-label text-label-md">
                                      {w.label || `Soal ${w.questionNo ?? idx + 1}`}:{' '}
                                    </span>
                                    <span className="text-on-surface-variant">
                                      Jawaban benar: {w.correctText || '-'}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </details>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="font-body text-body-md text-on-surface-variant">
                  Pilih santri di sebelah kiri untuk melihat detail progresnya.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
