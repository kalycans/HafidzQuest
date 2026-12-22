import { Navigate } from 'react-router-dom';

/**
 * Rute cadangan `/admin/*`: Dashboard admin sudah tersedia di `/admin/superadmin`
 * dan `/admin/guru`, sehingga alamat lain di bawah `/admin` dikembalikan ke halaman login.
 */
export function AdminPendingPage() {
  return <Navigate to="/admin" replace />;
}
