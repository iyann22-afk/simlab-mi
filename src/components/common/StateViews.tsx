import type { ReactNode } from 'react';
import { AlertTriangle, Database, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabase';

export function LoadingState({ message = 'Memuat data laboratorium...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center text-slate-400">
      <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
      <p className="text-sm">{message}</p>
    </div>
  );
}

export function EmptyState({
  title = 'Belum ada data',
  description = 'Data akan muncul setelah diisi melalui dashboard pengelola.',
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/40 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-800/70 text-slate-400">
        <Inbox className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <p className="font-display text-base font-semibold text-slate-200">{title}</p>
        <p className="max-w-md text-sm text-slate-400">{description}</p>
      </div>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-950/20 px-6 py-10 text-center">
      <AlertTriangle className="h-7 w-7 text-rose-400" />
      <div className="space-y-1">
        <p className="font-display text-base font-semibold text-rose-200">Gagal Memuat Data</p>
        <p className="max-w-lg text-sm text-rose-300/80">{message}</p>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-lg border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Coba Lagi
        </button>
      ) : null}
    </div>
  );
}

export function SupabaseConnectionBanner() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="border-b border-amber-500/30 bg-amber-950/50 px-4 py-2 text-xs text-amber-200">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <Database className="h-3.5 w-3.5 text-amber-400" />
          <strong>Mode Offline / Belum Terhubung ke Supabase:</strong> Konfigurasikan{' '}
          <code className="rounded bg-amber-900/60 px-1 py-0.5 text-[11px]">VITE_SUPABASE_URL</code> dan{' '}
          <code className="break-all rounded bg-amber-900/60 px-1 py-0.5 text-[11px]">VITE_SUPABASE_PUBLISHABLE_KEY</code>{' '}
          di <code className="rounded bg-amber-900/60 px-1 py-0.5 text-[11px]">.env.local</code> untuk mengaktifkan database &amp; autentikasi.
        </span>
      </div>
    </div>
  );
}
