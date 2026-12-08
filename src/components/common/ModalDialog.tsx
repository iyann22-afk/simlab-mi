import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function ModalDialog({
  open,
  title,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevActive?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`surface-admin max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto rounded-2xl p-6 text-xs outline-none`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 id={titleId} className="font-display text-lg font-bold text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Tutup dialog ${title}`}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ActionReasonDialog({
  open,
  title,
  description,
  label,
  placeholder,
  required = false,
  defaultValue = '',
  confirmLabel = 'Konfirmasi',
  danger = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string;
  confirmLabel?: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: (note: string) => Promise<void> | void;
}) {
  const [note, setNote] = useState(defaultValue);
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setNote(defaultValue);
      setErr(null);
      setSubmitting(false);
    }
  }, [open, defaultValue]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = note.trim();
    if (required && !trimmed) {
      setErr('Alasan atau catatan wajib diisi.');
      return;
    }
    setSubmitting(true);
    setErr(null);
    try {
      await onConfirm(trimmed);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal memproses aksi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={open} title={title} onClose={onClose} maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {description ? <p className="text-slate-300">{description}</p> : null}
        {label ? (
          <label className="block space-y-1.5">
            <span className="text-slate-300">
              {label} {required ? '*' : ''}
            </span>
            <textarea
              rows={3}
              required={required}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>
        ) : null}
        {err ? <p className="text-rose-300">{err}</p> : null}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`rounded-xl px-4 py-2 font-semibold disabled:opacity-50 ${
              danger
                ? 'bg-rose-500 text-white hover:bg-rose-400'
                : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
            }`}
          >
            {submitting ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
