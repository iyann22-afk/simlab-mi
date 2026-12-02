import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertCircle, Cpu, Lock, Mail, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getDefaultRouteForRole } from '../../utils/rbac';

export function LoginPage() {
  const { login, user, role, configured } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user && role) {
    return <Navigate to={getDefaultRouteForRole(role)} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal. Periksa email dan kata sandi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md items-center px-4 py-12">
      <div className="surface-panel w-full space-y-6 rounded-3xl p-8">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/10 text-cyan-300">
            <Cpu className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">Masuk SIMLAB MI</h1>
          <p className="text-xs text-slate-400">
            Portal terpadu pengelola, teknisi, dosen, dan mahasiswa Laboratorium Software.
          </p>
        </div>

        {!configured ? (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-950/30 p-4 text-xs text-amber-200">
            <p className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              Supabase Belum Terhubung
            </p>
            <p className="mt-1 text-amber-200/80">
              Lengkapi <code className="rounded bg-amber-900/50 px-1">VITE_SUPABASE_URL</code> dan{' '}
              <code className="rounded bg-amber-900/50 px-1">VITE_SUPABASE_PUBLISHABLE_KEY</code> untuk
              mengaktifkan autentikasi.
            </p>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-slate-300">Email Institusi</span>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@polinela.ac.id"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 py-2.5 pr-3 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-slate-300">Kata Sandi</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 py-2.5 pr-3 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={submitting || !configured}
            className="w-full rounded-xl bg-cyan-400 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Memverifikasi...' : 'Masuk'}
          </button>
        </form>

        <p className="border-t border-slate-800 pt-4 text-center text-[11px] leading-relaxed text-slate-400">
          Akun pengelola, teknisi, dosen, dan mahasiswa didaftarkan atau diundang oleh Super Admin.
          Tidak tersedia pendaftaran role administratif secara publik.
        </p>
      </div>
    </div>
  );
}
