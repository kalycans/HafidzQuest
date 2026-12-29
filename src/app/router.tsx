import { useEffect } from 'react';
import { Navigate, Outlet, createBrowserRouter, useLocation } from 'react-router-dom';
import { useProfile } from '../components/ProfileContext';
import { LoadingState } from '../components/States';
import { UpdateBanner } from '../components/UpdateBanner';
import { AdminLoginPage } from '../features/admin/pages/AdminLoginPage';
import { AdminPendingPage } from '../features/admin/pages/AdminPendingPage';
import { SuperadminDashboardPage } from '../features/admin/pages/SuperadminDashboardPage';
import { TeacherDashboardPage } from '../features/admin/pages/TeacherDashboardPage';
import { GenqupaLoginPage } from '../features/auth/pages/GenqupaLoginPage';
import { LandingPage } from '../features/auth/pages/LandingPage';
import { SantriUmumPage } from '../features/auth/pages/SantriUmumPage';
import { HomePage } from '../features/home/pages/HomePage';
import { ProfilePage } from '../features/profile/pages/ProfilePage';
import { HistoryPage } from '../features/progress/pages/HistoryPage';
import { ModePage } from '../features/quiz/pages/ModePage';
import { PlayPage } from '../features/quiz/pages/PlayPage';
import { RangePage } from '../features/quiz/pages/RangePage';
import { ResultPage } from '../features/quiz/pages/ResultPage';
import { PageShell } from './PageShell';

/** Kembalikan posisi gulir ke atas setiap pindah halaman. */
function RootLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <>
      <Outlet />
      <UpdateBanner />
    </>
  );
}

/** Halaman santri hanya bisa dibuka setelah profil aktif tersedia (gerbang H-02). */
function RequireProfile() {
  const { profile, ready } = useProfile();
  if (!ready) {
    return (
      <PageShell>
        <div className="flex flex-1 flex-col justify-center px-page-margin py-gutter-xl">
          <LoadingState label="Menyiapkan profil..." />
        </div>
      </PageShell>
    );
  }
  if (!profile) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      // Halaman umum
      { path: '/', element: <LandingPage /> },
      { path: '/mulai', element: <SantriUmumPage /> },
      { path: '/genqupa', element: <GenqupaLoginPage /> },
      { path: '/admin', element: <AdminLoginPage /> },
      { path: '/admin/guru', element: <TeacherDashboardPage /> },
      { path: '/admin/superadmin', element: <SuperadminDashboardPage /> },
      { path: '/admin/*', element: <AdminPendingPage /> },

      // Halaman santri (butuh profil aktif)
      {
        element: <RequireProfile />,
        children: [
          { path: '/beranda', element: <HomePage /> },
          { path: '/mode', element: <ModePage /> },
          { path: '/mode/:mode/rentang', element: <RangePage /> },
          { path: '/main/:sessionId', element: <PlayPage /> },
          { path: '/hasil', element: <HistoryPage /> },
          { path: '/hasil/:sessionId', element: <ResultPage /> },
          { path: '/profil', element: <ProfilePage /> },
        ],
      },

      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
