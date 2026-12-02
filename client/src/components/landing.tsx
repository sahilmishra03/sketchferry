"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckTickCircleIcon,
  EyeOffIcon,
  FilterFunnelIcon,
  FolderIcon,
  GlobeIcon,
  LayerThreeIcon,
  LinkSlantIcon,
  LockCloseIcon,
  LockOpenIcon,
  PhotoImageIcon,
  ShieldCheckIcon,
} from "@/components/icons";

/* ---------- reveal on scroll ---------- */

export function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform,filter] duration-700 ease-[cubic-bezier(.2,.7,.2,1)] motion-reduce:transition-none ${
        shown ? "translate-y-0 opacity-100 blur-0" : "translate-y-4 opacity-0 blur-[6px]"
      } ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ---------- bento ---------- */

function Card({ className = "", title, body, icon, children, delay = 0 }: { className?: string; title: string; body: string; icon: React.ReactNode; children?: React.ReactNode; delay?: number }) {
  return (
    <Reveal delay={delay} className={className}>
      <div className="group relative flex h-full flex-col overflow-hidden rounded-3xl border bg-card p-6 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-[0_20px_50px_-30px_rgba(0,0,0,.35)]">
        <div className="flex-1">{children}</div>
        <div className="mt-6">
          <span className="mb-3 inline-flex size-8 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground transition-transform duration-300 group-hover:scale-110 [&>svg]:size-4">
            {icon}
          </span>
          <h3 className="text-[17px] font-medium tracking-tight">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
        </div>
      </div>
    </Reveal>
  );
}

const ROWS = [
  { n: "System architecture", c: "Engineering", priv: false, pub: true },
  { n: "Q3 roadmap", c: "Private", priv: true, pub: false },
  { n: "Onboarding flow", c: "Product", priv: false, pub: true },
  { n: "Wireframes · mobile", c: "Private", priv: true, pub: false },
  { n: "Sprint retro board", c: "Product", priv: false, pub: false },
];
type F = "All" | "Private" | "Workspace" | "Public link";
const FILTERS: F[] = ["All", "Private", "Workspace", "Public link"];

function FilterCard() {
  const [f, setF] = useState<F>("All");
  const [sel, setSel] = useState<Set<string>>(new Set(["System architecture", "Q3 roadmap", "Onboarding flow"]));
  const rows = ROWS.filter((r) => f === "All" || (f === "Private" && r.priv) || (f === "Workspace" && !r.priv) || (f === "Public link" && r.pub)).slice(0, 3);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex flex-wrap gap-1 self-start rounded-full bg-muted p-1 text-[12.5px] font-medium">
          {FILTERS.map((x) => (
            <button
              key={x}
              onClick={() => setF(x)}
              className={`cursor-pointer rounded-full px-3 py-1 transition-all duration-200 ${
                f === x ? "bg-background text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_rgba(0,0,0,.06)]" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {x}
            </button>
          ))}
        </div>
        <span className="hidden text-xs text-muted-foreground tabular-nums sm:block">{sel.size} selected</span>
      </div>
      <div className="flex min-h-[132px] flex-col gap-2">
        {rows.map((r, i) => {
          const on = sel.has(r.n);
          return (
            <button
              key={`${f}-${r.n}`}
              onClick={() =>
                setSel((p) => {
                  const n = new Set(p);
                  if (n.has(r.n)) n.delete(r.n);
                  else n.add(r.n);
                  return n;
                })
              }
              className="row-in flex cursor-pointer items-center gap-3 rounded-xl border bg-background px-3 py-2 text-left text-[13px] transition-colors hover:border-foreground/20"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <span
                className={`flex size-4 items-center justify-center rounded-[5px] border transition-all duration-200 ${
                  on ? "scale-100 border-primary bg-primary text-white" : "border-foreground/25"
                }`}
              >
                <svg viewBox="0 0 12 12" className={`size-2.5 transition-transform duration-200 ${on ? "scale-100" : "scale-0"}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M2.5 6.2l2.3 2.3 4.7-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="flex-1 font-medium">{r.n}</span>
              <span className="text-muted-foreground">{r.c}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PrivacyCard() {
  const [locked, setLocked] = useState(true);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 py-6">
      <button
        onClick={() => setLocked((l) => !l)}
        aria-label={locked ? "Locked" : "Unlocked"}
        className={`flex size-20 cursor-pointer items-center justify-center rounded-[28px] text-white transition-all duration-300 hover:scale-105 active:scale-95 [&>svg]:size-9 ${
          locked ? "bg-primary shadow-[0_12px_30px_-10px_var(--primary)]" : "bg-foreground/80"
        }`}
      >
        {locked ? <LockCloseIcon /> : <LockOpenIcon />}
      </button>
      <div className="flex w-full flex-col gap-2">
        {["Keys never saved", "Nothing logged", "Open source"].map((t, i) => (
          <span
            key={t}
            className="flex items-center gap-2 rounded-xl border bg-background px-3 py-2 text-[13px] font-medium transition-transform duration-300 group-hover:translate-x-1"
            style={{ transitionDelay: `${i * 60}ms` }}
          >
            <CheckTickCircleIcon className="size-4 text-ok" />
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

const pill =
  "inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-[13px] font-medium shadow-[0_1px_2px_rgba(0,0,0,.04)] transition-transform duration-300 hover:-translate-y-0.5";

export function Bento() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card className="md:col-span-2" icon={<FilterFunnelIcon />} title="Take exactly what you want" body="All, private, workspace or public-link scenes. Try the filters.">
        <FilterCard />
      </Card>
      <Card className="md:row-span-2" delay={80} icon={<ShieldCheckIcon />} title="Private by design" body="No login, no database. Your key stays in the tab and the ZIP is built in your browser.">
        <PrivacyCard />
      </Card>
      <Card delay={120} icon={<LayerThreeIcon />} title="Collections kept" body="Recreated by name. Private scenes go back to your private collection.">
        <div className="flex flex-wrap gap-2">
          <span className={pill}>
            <FolderIcon className="size-3.5 text-primary" /> Engineering
          </span>
          <span className={pill}>
            <FolderIcon className="size-3.5 text-primary" /> Product
          </span>
          <span className={pill}>
            <EyeOffIcon className="size-3.5 text-warn" /> Private
          </span>
        </div>
      </Card>
      <Card delay={160} icon={<LinkSlantIcon />} title="Links and images" body="Turn public links back on, and add SVG or PNG renders of every scene.">
        <div className="flex flex-wrap gap-2">
          <span className={pill}>
            <GlobeIcon className="size-3.5 text-ok" /> Public link
          </span>
          <span className={pill}>
            <PhotoImageIcon className="size-3.5 text-primary" /> .png
          </span>
          <span className={pill}>
            <PhotoImageIcon className="size-3.5 text-primary" /> .svg
          </span>
        </div>
      </Card>
    </div>
  );
}

/* ---------- FAQ with smooth open / close ---------- */

export function Faq({ items }: { items: string[][] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="divide-y rounded-3xl border">
      {items.map(([q, a], i) => {
        const on = open === i;
        return (
          <div key={q}>
            <button
              onClick={() => setOpen(on ? null : i)}
              aria-expanded={on}
              className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-3xl px-6 py-4 text-left text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {q}
              <span className={`text-lg leading-none text-muted-foreground transition-transform duration-300 ${on ? "rotate-45" : ""}`}>+</span>
            </button>
            <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden">
                <p className="px-6 pb-5 text-sm leading-relaxed text-muted-foreground">{a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
