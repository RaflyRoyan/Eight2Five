import { useState } from "react";
import { Icon, type IconName } from "./icons";

interface IconButtonProps {
  icon: IconName;
  /** Dipakai sebagai tooltip dan aria-label (ikon tanpa teks wajib punya label). */
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}

/** Tombol ikon 36px. `active` = alat/toggle menyala. */
export function IconButton({ icon, label, onClick, active, disabled }: IconButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors disabled:opacity-35 ${
        active ? "bg-blue-600 text-white" : "text-gray-300 hover:bg-gray-700 hover:text-white"
      }`}
    >
      <Icon name={icon} />
    </button>
  );
}

/** Tombol teks kecil untuk toggle (Loop, Metronom, dst.). */
export function ChipButton({ label, title, onClick, active, icon }: { label: string; title?: string; onClick: () => void; active?: boolean; icon?: IconName }) {
  return (
    <button
      type="button"
      title={title ?? label}
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
        active ? "bg-blue-600/25 text-blue-400 ring-1 ring-blue-500/50" : "text-gray-300 hover:bg-gray-700"
      }`}
    >
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {label}
    </button>
  );
}

export const Divider = () => <div className="my-1 h-px w-6 self-center bg-gray-600" role="separator" />;

/**
 * Input angka dengan draft lokal: nilai sementara yang belum valid (mis. "1" saat mengetik "140")
 * tidak ditolak/di-reset; `onCommit` dipanggil hanya untuk angka. Saat blur, draft kembali ke `value` dari store.
 * `onCommit` sendiri yang menolak nilai di luar batas (store tidak berubah).
 */
export function NumberField(props: { value: number; onCommit: (v: number) => void; className?: string; min?: number; max?: number; label?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      aria-label={props.label}
      className={props.className}
      min={props.min}
      max={props.max}
      value={draft ?? String(props.value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = e.target.valueAsNumber;
        if (Number.isFinite(v)) props.onCommit(v);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
