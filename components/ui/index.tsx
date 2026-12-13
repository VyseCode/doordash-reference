"use client";
import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from "react";
import { XIcon, CheckIcon, AlertIcon, InfoIcon } from "@/components/icons";

/* ---------- Button ---------- */
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "dark";
type BtnSize = "sm" | "md" | "lg";
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  size?: BtnSize;
  loading?: boolean;
}
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-accent text-white hover:bg-accent-dark",
  secondary: "bg-bg-panel text-text-primary hover:bg-bg-hover border border-border-subtle",
  ghost: "bg-transparent text-text-primary hover:bg-bg-hover",
  danger: "bg-danger text-white hover:opacity-90",
  dark: "bg-text-primary text-white hover:opacity-85",
};
const btnSizes: Record<BtnSize, string> = {
  sm: "h-9 px-3 text-[13px] rounded-full",
  md: "h-11 px-5 text-sm rounded-full",
  lg: "h-12 px-6 text-[15px] rounded-full",
};
export function Button({ variant = "primary", size = "md", loading, className = "", children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ${btnVariants[variant]} ${btnSizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Spinner size={16} /> : null}
      {children}
    </button>
  );
}

export function IconButton({ label, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button aria-label={label} title={label} className={`inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-bg-hover transition-colors active:scale-95 ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="animate-spin">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Form fields ---------- */
interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}
export function Field({ label, htmlFor, hint, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-text-primary">{label}</label>
      {children}
      {error ? <p className="text-[12px] text-danger" role="alert">{error}</p> : hint ? <p className="text-[12px] text-text-muted">{hint}</p> : null}
    </div>
  );
}

const inputCls = "w-full h-11 px-3.5 rounded-lg border border-border-subtle bg-bg-raised text-sm placeholder:text-text-muted focus:border-text-primary focus:outline-none transition-colors";
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`w-full px-3.5 py-2.5 rounded-lg border border-border-subtle bg-bg-raised text-sm placeholder:text-text-muted focus:border-text-primary focus:outline-none transition-colors ${props.className ?? ""}`} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}

/* ---------- Badge / Pill ---------- */
export function Badge({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: "neutral" | "accent" | "success" | "warning" | "danger"; className?: string }) {
  const tones: Record<string, string> = {
    neutral: "bg-bg-panel text-text-secondary border-border-subtle",
    accent: "bg-accent-soft text-accent border-transparent",
    success: "bg-success-soft text-success border-transparent",
    warning: "bg-[#fdf3e3] text-warning border-transparent",
    danger: "bg-danger-soft text-danger border-transparent",
  };
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${tones[tone]} ${className}`}>{children}</span>;
}

/* ---------- Avatar ---------- */
const AVATAR_HUES = [12, 32, 95, 150, 190, 220, 260, 300, 340];
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const hue = AVATAR_HUES[hash % AVATAR_HUES.length];
  return (
    <span
      aria-hidden="true"
      className="inline-flex items-center justify-center rounded-full text-white font-bold shrink-0 select-none"
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.38), background: `hsl(${hue} 55% 45%)` }}
    >
      {initials}
    </span>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>("button, input, select, textarea, [tabindex]")?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close dialog" className="absolute inset-0 bg-black/50 anim-fade" onClick={onClose} />
      <div ref={ref} className={`relative bg-bg-raised w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"} max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-pop anim-slide-up`}>
        {title ? (
          <div className="sticky top-0 bg-bg-raised flex items-center justify-between px-5 py-4 border-b border-border-subtle z-10">
            <h2 className="text-lg font-bold">{title}</h2>
            <IconButton label="Close" onClick={onClose}><XIcon size={20} /></IconButton>
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}

/* ---------- Toast ---------- */
export interface ToastItem { id: number; kind: "success" | "error" | "info"; message: string }
export function Toasts({ toasts, dismiss }: { toasts: ToastItem[]; dismiss: (id: number) => void }) {
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 w-[min(92vw,420px)]" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} role="status" className="anim-slide-up flex items-center gap-2.5 bg-text-primary text-white pl-3 pr-2 py-2.5 rounded-full shadow-pop text-sm font-medium w-full">
          <span className={t.kind === "success" ? "text-emerald-400" : t.kind === "error" ? "text-red-400" : "text-sky-300"}>
            {t.kind === "success" ? <CheckIcon size={18} /> : t.kind === "error" ? <AlertIcon size={18} /> : <InfoIcon size={18} />}
          </span>
          <span className="flex-1">{t.message}</span>
          <button aria-label="Dismiss" onClick={() => dismiss(t.id)} className="p-1 rounded-full hover:bg-white/15"><XIcon size={16} /></button>
        </div>
      ))}
    </div>
  );
}

/* ---------- Empty / Error states ---------- */
export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 gap-2">
      <div className="w-16 h-16 rounded-full bg-bg-panel flex items-center justify-center text-text-muted mb-2">{icon}</div>
      <h3 className="text-lg font-bold">{title}</h3>
      {body ? <p className="text-sm text-text-secondary max-w-sm">{body}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 gap-2" role="alert">
      <div className="w-16 h-16 rounded-full bg-danger-soft flex items-center justify-center text-danger mb-2"><AlertIcon size={28} /></div>
      <h3 className="text-lg font-bold">Something went wrong</h3>
      <p className="text-sm text-text-secondary max-w-sm">{message}</p>
      {onRetry ? <Button variant="secondary" className="mt-3" onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}

/* ---------- Skeletons ---------- */
export function RestaurantCardSkeleton() {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="skeleton aspect-[16/9] w-full !rounded-xl" />
      <div className="skeleton h-4 w-3/4" />
      <div className="skeleton h-3.5 w-1/2" />
      <div className="skeleton h-3.5 w-2/3" />
    </div>
  );
}
export function MenuItemSkeleton() {
  return (
    <div className="flex gap-4 py-4 border-b border-border-subtle">
      <div className="flex-1 flex flex-col gap-2"><div className="skeleton h-4 w-1/2" /><div className="skeleton h-3.5 w-full" /><div className="skeleton h-3.5 w-2/3" /><div className="skeleton h-4 w-16" /></div>
      <div className="skeleton w-[120px] h-[96px] !rounded-xl shrink-0" />
    </div>
  );
}

/* ---------- Tabs ---------- */
export function Tabs({ tabs, active, onChange }: { tabs: { id: string; label: string }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="flex gap-1 border-b border-border-subtle overflow-x-auto no-scrollbar" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={active === t.id}
          onClick={() => onChange(t.id)}
          className={`px-4 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors ${active === t.id ? "border-accent text-accent" : "border-transparent text-text-secondary hover:text-text-primary"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Stars ---------- */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const [rating, setRating] = useState(0);
  void rating; void setRating;
  return (
    <span className="inline-flex items-center gap-0.5 text-text-primary" aria-label={`Rated ${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= Math.round(value) ? "text-text-primary" : "text-border-subtle"}>
          <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9L6.6 19.6l1.1-6L3.2 9.4l6.1-.8L12 3Z" /></svg>
        </span>
      ))}
    </span>
  );
}

export function StarRatingInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? "s" : ""}`}
          onMouseEnter={() => setHover(i)}
          onClick={() => onChange(i)}
          className={`p-0.5 transition-transform hover:scale-110 ${(hover || value) >= i ? "text-amber-500" : "text-border-subtle"}`}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9L6.6 19.6l1.1-6L3.2 9.4l6.1-.8L12 3Z" /></svg>
        </button>
      ))}
    </div>
  );
}
