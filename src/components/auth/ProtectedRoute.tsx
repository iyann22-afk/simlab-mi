import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { Permission } from '../../utils/rbac';
import { ErrorState, LoadingState } from '../common/StateViews';

export function ProtectedRoute({
  children,
  permission,
}: {
  children: ReactNode;
  permission?: Permission;
}) {
  const { user, profile, profileError, role, loading, can, refreshProfile } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050a14]">
        <LoadingState message="Memeriksa sesi dan hak akses..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (profileError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050a14] px-4">
        <ErrorState message={profileError} onRetry={() => void refreshProfile()} />
      </div>
    );
  }

  if (!profile || !profile.is_active || !role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050a14] px-4">
        <div className="surface-panel max-w-md space-y-3 rounded-2xl p-6 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-rose-400" />
          <h1 className="font-display text-lg font-bold text-white">Akun Tidak Aktif / Belum Terdaftar</h1>
          <p className="text-xs text-slate-400">
            Profil akun Anda tidak aktif atau belum tersedia di tabel <code className="text-cyan-300">profiles</code>.
            Hubungi Super Admin SILABSMI.
          </p>
        </div>
      </div>
    );
  }

  if (permission && !can(permission)) {
    return (
      <div className="surface-admin m-6 rounded-2xl p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-amber-400" />
        <h2 className="mt-3 font-display text-lg font-bold text-white">Akses Dibatasi</h2>
        <p className="mt-1 text-xs text-slate-400">
          Role Anda tidak memiliki izin untuk mengakses modul ini.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
