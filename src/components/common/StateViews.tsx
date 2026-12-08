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
    <div
      role="alert"
      className="rounded-2xl border border-rose-500/20 bg-slate-950/60 p-4 shadow-lg shadow-black/10 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-400/20 bg-rose-500/10 text-rose-300">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="font-display text-sm font-semibold text-slate-100">Data belum dapat dimuat</p>
            <p className="text-sm leading-relaxed text-slate-400">
              Proses pemuatan data mengalami kendala. Coba lagi atau buka detail teknis untuk melihat penyebabnya.
            </p>
          </div>
        </div>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-cyan-400/25 bg-cyan-400/10 px-4 py-2.5 text-xs font-semibold text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        ) : null}
      </div>
      <details className="mt-4 border-t border-slate-800 pt-3">
        <summary className="w-fit cursor-pointer text-xs font-medium text-slate-400 transition hover:text-slate-200">
          Lihat detail teknis
        </summary>
        <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-800 bg-slate-900/70 p-3 font-mono text-xs leading-relaxed text-slate-300">
          {message}
        </pre>
      </details>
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
