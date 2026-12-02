"use client";

import { forwardRef, useEffect, useRef } from "react";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) {
  const base =
    "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50";
  const v = variant === "primary" ? "btn-primary" : "surface text-foreground hover:bg-muted transition-colors";
  return <button {...props} className={`${base} ${v} ${className}`} />;
}

export const KeyInput = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { action?: React.ReactNode }
>(function KeyInput({ action, className = "", ...props }, ref) {
  return (
    <div
      className={`surface flex w-full items-center gap-1 rounded-full p-1 transition-shadow focus-within:ring-3 focus-within:ring-primary/25 ${className}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-3 size-4 shrink-0 text-muted-foreground" aria-hidden>
        <circle cx="8" cy="15" r="4" />
        <path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2" strokeLinecap="round" />
      </svg>
      <input
        ref={ref}
        type="password"
        autoComplete="off"
        spellCheck={false}
        {...props}
        className="min-w-0 flex-1 bg-transparent px-2 py-1.5 font-mono text-sm outline-none placeholder:font-sans placeholder:text-muted-foreground"
      />
      {action}
    </div>
  );
});

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-full bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`h-7 cursor-pointer rounded-full px-3 text-[13px] font-medium transition-colors ${
            value === o.value ? "surface text-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Badge({ tone, children }: { tone: "priv" | "ws" | "pub"; children: React.ReactNode }) {
  const tones = {
    priv: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    ws: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    pub: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Check({ label, hint, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode; hint?: string }) {
  return (
    <label className={`flex items-start gap-2.5 text-sm ${props.disabled ? "opacity-50" : "cursor-pointer"}`}>
      <input {...props} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" />
      <span>
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

export type LogLine = { msg: string; tone?: "ok" | "err" | "warn" };

export function Log({ lines }: { lines: LogLine[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines]);
  if (!lines.length) return null;
  const color = { ok: "text-ok", err: "text-err", warn: "text-warn" };
  return (
    <div ref={ref} className="max-h-56 overflow-auto rounded-xl border bg-muted/50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
      {lines.map((l, i) => (
        <div key={i} className={l.tone ? color[l.tone] : "text-muted-foreground"}>
          {l.msg}
        </div>
      ))}
    </div>
  );
}

export function Section({ title, step, children, aside }: { title: string; step?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-medium tracking-tight">
          {step && <span className="font-mono text-xs text-primary">{step}</span>}
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
