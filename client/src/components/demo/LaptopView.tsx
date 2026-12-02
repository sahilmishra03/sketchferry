"use client";

import { useEffect, useRef, useState } from "react";
import { Dock, dockCentre, DOCK_APPS, DOCK_REST_WIDTH } from "./Dock";
import { DESK_H, DESK_W, DemoFilter, DemoState, DockApp, Focus, matches, SCENES } from "./state";

export type DemoHandlers = {
  onLoad?: () => void;
  onFilter?: (f: DemoFilter) => void;
  onToggle?: (id: string) => void;
  onPng?: () => void;
  onDownload?: () => void;
  onTab?: (t: "export" | "import") => void;
  onDropZip?: () => void;
  onCheckKey?: () => void;
  onImport?: () => void;
  onDock?: (app: DockApp) => void;
  onDockHover?: (x: number | null) => void;
  onCloseWindow?: (w: "app" | "files" | "notes") => void;
  onDropHover?: (on: boolean) => void;
};

export const DOCK_LEFT = (DESK_W - DOCK_REST_WIDTH) / 2;

/* ---------- small pieces (styled like the real app's components) ---------- */

const Pulse = ({ on }: { on: boolean }) =>
  on ? <span className="pointer-events-none absolute -inset-[3px] animate-pulse rounded-[inherit] ring-2 ring-primary/70" /> : null;

function Btn({ id, pulse, ghost, className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { id: string; pulse: string | null; ghost?: boolean }) {
  return (
    <button
      data-target={id}
      {...p}
      className={`relative inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap disabled:cursor-default disabled:opacity-50 ${
        ghost ? "btn-secondary" : "btn-primary"
      } ${className}`}
    >
      {p.children}
      <Pulse on={pulse === id} />
    </button>
  );
}

function Box({ on, disabled }: { on: boolean; disabled?: boolean }) {
  return (
    <span
      className={`mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border ${
        on ? "border-primary bg-primary text-white" : "border-foreground/30 bg-card"
      } ${disabled ? "opacity-50" : ""}`}
    >
      {on && (
        <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M2.5 6.2l2.3 2.3 4.7-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

function Badge({ tone, children }: { tone: "priv" | "ws" | "pub"; children: React.ReactNode }) {
  const t = { priv: "bg-amber-500/12 text-amber-600", ws: "bg-sky-500/12 text-sky-600", pub: "bg-emerald-500/12 text-emerald-600" };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${t[tone]}`}>{children}</span>;
}

function KeyField({ id, value, pulse, caret, placeholder, action }: { id: string; value: string; pulse: string | null; caret: boolean; placeholder: string; action: React.ReactNode }) {
  return (
    <div className="surface relative flex w-full items-center gap-1 rounded-full p-1">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-3 size-4 shrink-0 text-muted-foreground" aria-hidden>
        <circle cx="8" cy="15" r="4" />
        <path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2" strokeLinecap="round" />
      </svg>
      <span data-target={id} className="min-w-0 flex-1 truncate px-2 py-1.5 font-mono text-sm">
        {value ? "•".repeat(value.length) : <span className="font-sans text-muted-foreground">{placeholder}</span>}
        {caret && <span className="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse bg-foreground" />}
      </span>
      {action}
      <Pulse on={pulse === id} />
    </div>
  );
}

function Log({ lines }: { lines: { m: string; t?: "ok" | "warn" }[] }) {
  if (!lines.length) return null;
  return (
    <div className="flex h-[124px] flex-col justify-end overflow-hidden rounded-xl border bg-muted/50 p-3 font-mono text-xs leading-relaxed">
      {lines.slice(-6).map((l, i) => (
        <div key={i} className={l.t === "ok" ? "text-ok" : l.t === "warn" ? "text-warn" : "text-muted-foreground"}>
          {l.m}
        </div>
      ))}
    </div>
  );
}

function Progress({ v }: { v: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: `${v * 100}%` }} />
    </div>
  );
}

function Section({ step, title, aside, children, secRef }: { step: string; title: string; aside?: React.ReactNode; children: React.ReactNode; secRef?: React.Ref<HTMLElement> }) {
  return (
    <section ref={secRef} className="rounded-2xl border bg-card p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-medium tracking-tight">
          <span className="font-mono text-xs text-primary">{step}</span>
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Check({ on, label, hint, id, pulse, onClick, disabled }: { on: boolean; label: string; hint?: string; id?: string; pulse?: string | null; onClick?: () => void; disabled?: boolean }) {
  return (
    <button data-target={id} onClick={onClick} className={`relative flex items-start gap-2.5 rounded-md text-left text-sm ${onClick ? "cursor-pointer" : "cursor-default"}`}>
      <Box on={on} disabled={disabled} />
      <span className={disabled ? "opacity-60" : ""}>
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      {id && <Pulse on={pulse === id} />}
    </button>
  );
}

/* ---------- the real Sketchferry /app page, inside Chrome ---------- */

const VIEW_H = 574; // Chrome content height inside the window
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function AppScreen({ s, h, scripted }: { s: DemoState; h: DemoHandlers; scripted: boolean }) {
  const page = useRef<HTMLDivElement>(null);
  const refs = {
    exChoose: useRef<HTMLElement>(null),
    exDownload: useRef<HTMLElement>(null),
    imList: useRef<HTMLElement>(null),
    imSend: useRef<HTMLElement>(null),
  };
  const [wheel, setWheel] = useState(0);
  const [, force] = useState(0);
  const viewRef = useRef<HTMLDivElement>(null);

  // Where each "focus" scrolls the page to (measured from the rendered page)
  const target = (f: Focus) => {
    const max = Math.max(0, (page.current?.scrollHeight ?? 0) - VIEW_H);
    const top = (r: React.RefObject<HTMLElement | null>) => (r.current ? r.current.offsetTop - 18 : 0);
    const v =
      f === "ex-choose" ? top(refs.exChoose) : f === "ex-download" ? top(refs.exDownload) : f === "im-list" ? top(refs.imList) : f === "im-send" ? top(refs.imSend) : 0;
    return Math.min(max, Math.max(0, v));
  };
  const base = target(s.focusPrev) + (target(s.focus) - target(s.focusPrev)) * ease(s.focusP);
  const max = Math.max(0, (page.current?.scrollHeight ?? 0) - VIEW_H);
  const y = Math.min(max, Math.max(0, base + (scripted ? 0 : wheel)));

  // re-measure after layout changes so scroll targets are right on the first frame
  useEffect(() => {
    force((n) => n + 1);
  }, [s.exStage, s.imStage, s.tab]);
  useEffect(() => setWheel(0), [s.focus]);
  // mouse-wheel scrolling inside the browser window (landing-page demo only)
  useEffect(() => {
    const el = viewRef.current;
    if (!el || scripted) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setWheel((w) => w + e.deltaY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scripted]);
  useEffect(() => {
    if (wheel + base < 0) setWheel(-base);
    else if (wheel + base > max) setWheel(max - base);
  }, [wheel, base, max]);

  const chosen = SCENES.filter((x) => s.sel.includes(x.id));
  const visible = SCENES.filter((x) => matches(s.filter, x));
  const exLines: { m: string; t?: "ok" | "warn" }[] = [{ m: `Found ${SCENES.length} scenes in 3 collections.`, t: "ok" }];
  chosen.slice(0, s.exDone).forEach((x) => exLines.push({ m: `✓ ${x.name}`, t: "ok" }));
  if (s.exStage === "done") exLines.push({ m: `\nDone: ${chosen.length} exported. ZIP downloaded.`, t: "ok" });
  const imLines: { m: string; t?: "ok" | "warn" }[] = [{ m: `Loaded ${chosen.length} scenes (with manifest).`, t: "ok" }];
  if (s.imChecked) imLines.push({ m: "Key OK · 2 collections · private collection available.", t: "ok" });
  chosen.slice(0, s.imDone).forEach((x, i) => {
    if (i === 0) imLines.push({ m: `+ created collection "${x.collection}"` });
    imLines.push({ m: `✓ ${x.name}`, t: "ok" });
  });
  if (s.imStage === "done") imLines.push({ m: `Done: ${chosen.length} imported, 0 skipped, 0 failed.`, t: "ok" });
  const filters: { v: DemoFilter; l: string }[] = [
    { v: "all", l: "All" },
    { v: "private", l: "Private" },
    { v: "workspace", l: "Workspace" },
    { v: "public", l: "Public link" },
  ];
  const listed = s.exStage === "list" || s.exStage === "exporting" || s.exStage === "done";

  return (
    <div ref={viewRef} data-lenis-prevent className="relative h-full overflow-hidden bg-background text-foreground">
      <div ref={page} className="mx-auto w-[800px] pt-7 pb-10" style={{ transform: `translateY(${-y}px)`, transition: scripted ? "none" : "transform 600ms cubic-bezier(.2,.7,.2,1)" }}>
        <div className="mb-8 flex items-center gap-2.5 text-[22px] font-semibold tracking-[-0.045em]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.svg" alt="" className="size-8" draggable={false} />
          Sketchferry
        </div>
        <h1 className="text-[28px] font-medium tracking-[-0.03em]">Move your scenes</h1>
        <p className="mt-1.5 text-[15px] text-muted-foreground">Export from the old account, then import into the new one. Keys are never saved.</p>

        <div className="mt-6 mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1">
          {(["export", "import"] as const).map((t, i) => (
            <button
              key={t}
              data-target={`tab-${t}`}
              onClick={() => h.onTab?.(t)}
              className={`relative flex cursor-pointer flex-col items-start rounded-xl px-4 py-2.5 text-left ${s.tab === t ? "surface" : "text-muted-foreground"}`}
            >
              <span className="text-sm font-medium">
                <span className="mr-1.5 font-mono text-xs text-primary">{i + 1}</span>
                {t === "export" ? "Export" : "Import"}
              </span>
              <span className="text-xs text-muted-foreground">{t === "export" ? "Back up an account to a ZIP" : "Load a ZIP into an account"}</span>
              <Pulse on={s.pulse === `tab-${t}`} />
            </button>
          ))}
        </div>

        {s.tab === "export" && (
          <div className="flex flex-col gap-4">
            <Section step="01" title="Connect the account you're leaving">
              <KeyField
                id="ex-key"
                value={s.exKey}
                pulse={s.pulse}
                caret={s.exStage === "connect" && s.exKey.length > 0}
                placeholder="Paste API key (Workspace settings → API keys)"
                action={
                  <Btn id="load" pulse={s.pulse} onClick={h.onLoad} disabled={s.exStage === "loading"}>
                    {s.exStage === "loading" ? "Loading…" : "Load scenes"}
                  </Btn>
                }
              />
              <p className="mt-2.5 px-1 text-xs text-muted-foreground">
                Use a <b className="font-medium text-foreground">personal</b> key to include private scenes. The key stays in this tab and is never saved.
              </p>
            </Section>

            {listed && (
              <>
                <Section
                  secRef={refs.exChoose}
                  step="02"
                  title="Choose scenes"
                  aside={
                    <span className="text-xs text-muted-foreground">
                      {chosen.length} of {SCENES.length} selected · {chosen.filter((x) => x.priv).length} private · {chosen.filter((x) => x.pub).length} public link
                    </span>
                  }
                >
                  <div className="mb-3 flex items-center gap-2">
                    <div className="inline-flex gap-1 rounded-full bg-muted p-1">
                      {filters.map((f) => (
                        <button
                          key={f.v}
                          data-target={`f-${f.v}`}
                          onClick={() => h.onFilter?.(f.v)}
                          className={`relative h-7 cursor-pointer rounded-full px-3 text-[13px] font-medium ${s.filter === f.v ? "surface" : "text-muted-foreground"}`}
                        >
                          {f.l}
                          <Pulse on={s.pulse === `f-${f.v}`} />
                        </button>
                      ))}
                    </div>
                    <span className="surface flex h-9 flex-1 items-center rounded-full px-4 text-sm text-muted-foreground">Search…</span>
                    <span className="surface flex h-9 items-center rounded-full px-3 text-sm">All collections ▾</span>
                  </div>
                  <div className="overflow-hidden rounded-xl border">
                    <div className="grid grid-cols-[40px_1fr_130px_170px_90px] bg-muted px-0 py-2 text-[11px] tracking-wide text-muted-foreground uppercase">
                      <span className="flex justify-center">
                        <Box on={visible.every((x) => s.sel.includes(x.id))} />
                      </span>
                      <span className="px-3 font-medium">Scene</span>
                      <span className="px-3 font-medium">Collection</span>
                      <span className="px-3 font-medium">Type</span>
                      <span className="px-3 font-medium">Updated</span>
                    </div>
                    {visible.map((x) => (
                      <button
                        key={x.id}
                        data-target={`row-${x.id}`}
                        onClick={() => h.onToggle?.(x.id)}
                        className="grid w-full cursor-pointer grid-cols-[40px_1fr_130px_170px_90px] items-center border-t py-2 text-left text-sm hover:bg-muted/50"
                      >
                        <span className="flex justify-center">
                          <Box on={s.sel.includes(x.id)} />
                        </span>
                        <span className="truncate px-3 font-medium">{x.name}</span>
                        <span className="truncate px-3 text-muted-foreground">{x.collection}</span>
                        <span className="flex gap-1 px-3">
                          {x.priv ? <Badge tone="priv">Private</Badge> : <Badge tone="ws">Workspace</Badge>}
                          {x.pub && <Badge tone="pub">{x.pub}</Badge>}
                        </span>
                        <span className="px-3 text-muted-foreground">{x.updated}</span>
                      </button>
                    ))}
                  </div>
                </Section>

                <Section secRef={refs.exDownload} step="03" title="Download">
                  <div className="grid grid-cols-2 gap-3">
                    <Check on disabled label=".excalidraw files" hint="Needed for import. Open on excalidraw.com too." />
                    <Check on label="Combined backup.json" hint="Every scene in one file." />
                    <Check on={false} label="SVG image of each scene" hint="Rendered in your browser." />
                    <Check on={s.png} id="png" pulse={s.pulse} onClick={h.onPng} label="PNG image of each scene" hint="Rendered in your browser." />
                  </div>
                  <div className="mt-5 flex flex-col gap-3">
                    <Btn id="download" pulse={s.pulse} onClick={h.onDownload} disabled={s.exStage === "exporting" || !chosen.length} className="self-start">
                      {s.exStage === "exporting" ? "Exporting…" : `Download ${chosen.length} scene${chosen.length === 1 ? "" : "s"} as ZIP`}
                    </Btn>
                    {s.exStage !== "list" && <Progress v={s.exStage === "done" ? 1 : chosen.length ? s.exDone / chosen.length : 0} />}
                    <Log lines={exLines} />
                  </div>
                </Section>
              </>
            )}
          </div>
        )}

        {s.tab === "import" && (
          <div className="flex flex-col gap-4">
            <Section step="01" title="Add your backup">
              <div
                data-target="drop"
                onClick={h.onDropZip}
                onDragOver={(e) => {
                  e.preventDefault();
                  h.onDropHover?.(true);
                }}
                onDragLeave={() => h.onDropHover?.(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  h.onDropZip?.();
                }}
                className={`relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center ${
                  s.dropHover ? "border-primary bg-primary-soft/50" : ""
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-6 text-muted-foreground" aria-hidden>
                  <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="text-sm font-medium">{s.imStage === "drop" ? "Drop your Sketchferry ZIP here" : "✓ sketchferry-backup.zip"}</span>
                <span className="text-xs text-muted-foreground">or loose .excalidraw files · click to browse</span>
                <Pulse on={s.pulse === "drop"} />
              </div>
            </Section>

            {s.imStage !== "drop" && (
              <>
                <Section secRef={refs.imList} step="02" title="Choose scenes" aside={<span className="text-xs text-muted-foreground">{chosen.length} of {chosen.length} selected · {chosen.filter((x) => x.priv).length} private</span>}>
                  <div className="overflow-hidden rounded-xl border">
                    {chosen.map((x, i) => (
                      <div key={x.id} className={`grid grid-cols-[40px_1fr_150px_120px_70px] items-center py-2 text-sm ${i ? "border-t" : ""}`}>
                        <span className="flex justify-center">
                          {i < s.imDone ? <span className="flex size-4 items-center justify-center rounded-full bg-ok text-[10px] text-white">✓</span> : <Box on />}
                        </span>
                        <span className="truncate px-3 font-medium">{x.name}</span>
                        <span className="truncate px-3 text-muted-foreground">{x.collection}</span>
                        <span className="px-3">{x.priv ? <Badge tone="priv">Private</Badge> : <Badge tone="ws">Workspace</Badge>}</span>
                        <span className="px-3 text-right text-muted-foreground tabular-nums">{12 + i * 7}</span>
                      </div>
                    ))}
                  </div>
                </Section>

                <Section secRef={refs.imSend} step="03" title="Send to the new account">
                  <KeyField
                    id="im-key"
                    value={s.imKey}
                    pulse={s.pulse}
                    caret={!s.imChecked && s.imKey.length > 0}
                    placeholder="API key of the NEW account (needs write access)"
                    action={
                      <Btn id="check" ghost pulse={s.pulse} onClick={h.onCheckKey}>
                        {s.imChecked ? "✓ Key OK" : "Check key"}
                      </Btn>
                    }
                  />
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <Check on label="Recreate the same collections" hint="Matched by name; missing ones are created." />
                    <Check on={false} label="Put everything into one collection" />
                    <Check on label="Private scenes → my private collection" hint="Needs a personal key." />
                    <Check on label="Skip scenes that already exist" hint="Same name in the new account." />
                  </div>
                  <div className="mt-5 flex flex-col gap-3">
                    <Btn id="import" pulse={s.pulse} onClick={h.onImport} disabled={s.imStage === "importing"} className="self-start">
                      {s.imStage === "importing" ? "Importing…" : `Import ${chosen.length} scenes`}
                    </Btn>
                    {s.imStage !== "list" && <Progress v={s.imStage === "done" ? 1 : s.imDone / Math.max(1, chosen.length)} />}
                    <Log lines={imLines} />
                  </div>
                </Section>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- desktop pieces ---------- */

function Traffic({ onClose }: { onClose?: () => void }) {
  return (
    <div className="flex gap-2">
      <button onClick={onClose} aria-label="Close" className="size-3 cursor-pointer rounded-full bg-[#ff5f57] ring-1 ring-black/10" />
      <span className="size-3 rounded-full bg-[#febc2e] ring-1 ring-black/10" />
      <span className="size-3 rounded-full bg-[#28c840] ring-1 ring-black/10" />
    </div>
  );
}

function Win({
  x,
  y,
  w,
  h,
  open,
  title,
  onClose,
  children,
  z,
  originX,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  open: boolean;
  title?: React.ReactNode;
  onClose?: () => void;
  children: React.ReactNode;
  z: number;
  originX: number;
}) {
  return (
    <div
      className="absolute flex flex-col overflow-hidden rounded-[12px] bg-background shadow-[0_0_0_0.5px_rgba(0,0,0,.35),0_22px_70px_rgba(0,0,30,.45)] transition-[transform,opacity] duration-300 ease-out"
      style={{
        left: x,
        top: y,
        width: w,
        height: h,
        zIndex: z,
        transformOrigin: `${originX - x}px ${DESK_H - y}px`,
        transform: open ? "none" : "scale(0.08)",
        opacity: open ? 1 : 0,
        pointerEvents: open ? "auto" : "none",
      }}
    >
      {title !== undefined && (
        <div className="flex h-9 shrink-0 items-center gap-3 border-b bg-muted/70 px-3.5">
          <Traffic onClose={onClose} />
          <div className="flex-1 text-center text-[12px] font-medium text-muted-foreground">{title}</div>
          <span className="w-[52px]" />
        </div>
      )}
      {children}
    </div>
  );
}

function ZipIcon({ size = 54 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 56" width={size} height={size * 1.16} aria-hidden>
      <path d="M4 4a4 4 0 014-4h24l12 12v40a4 4 0 01-4 4H8a4 4 0 01-4-4z" fill="#f4f6fa" stroke="#cfd5df" />
      <path d="M32 0v8a4 4 0 004 4h8" fill="#e3e8f0" stroke="#cfd5df" />
      <path d="M20 4h4v4h-4zM24 8h4v4h-4zM20 12h4v4h-4zM24 16h4v4h-4zM20 20h4v4h-4z" fill="#8a94a6" />
      <rect x="18" y="26" width="12" height="10" rx="2" fill="#8a94a6" />
      <rect x="10" y="40" width="28" height="10" rx="3" fill="#2f6bff" />
      <text x="24" y="47.6" textAnchor="middle" fontSize="7" fontWeight="700" fill="#fff" fontFamily="sans-serif">
        ZIP
      </text>
    </svg>
  );
}

export function Cursor({ x, y, down }: { x: number; y: number; down: boolean }) {
  return (
    <div className="pointer-events-none absolute z-[100]" style={{ left: x - 4, top: y - 2, transform: `scale(${down ? 0.88 : 1})`, transformOrigin: "4px 2px" }}>
      <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden>
        <path d="M4 2l17 16.5h-9.6l5.4 9.4-3.4 1.9-5.4-9.5L4 26.6z" fill="#111" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

const I = {
  back: (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M19 12H5M11 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  fwd: (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  reload: (
    <svg viewBox="0 0 24 24" className="size-[17px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M20 12a8 8 0 11-2.3-5.6M20 4v5h-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  tune: (
    <svg viewBox="0 0 24 24" className="size-[15px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 8h9M17 8h3M4 16h3M11 16h9" strokeLinecap="round" />
      <circle cx="15" cy="8" r="2" />
      <circle cx="9" cy="16" r="2" />
    </svg>
  ),
  star: (
    <svg viewBox="0 0 24 24" className="size-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" strokeLinejoin="round" />
    </svg>
  ),
  dots: (
    <svg viewBox="0 0 24 24" className="size-[17px]" fill="currentColor" aria-hidden>
      <circle cx="12" cy="5" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="12" cy="19" r="1.7" />
    </svg>
  ),
};

/* ---------- the laptop ---------- */

export function useFitScale(ref: React.RefObject<HTMLElement | null>, base = DESK_W) {
  const [k, setK] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setK(el.clientWidth / base));
    ro.observe(el);
    setK(el.clientWidth / base);
    return () => ro.disconnect();
  }, [ref, base]);
  return k;
}

export function LaptopView({
  s,
  h = {},
  cursor,
  scripted = false,
  clock = "Wed 2 Dec  10:41",
}: {
  s: DemoState;
  h?: DemoHandlers;
  cursor?: { x: number; y: number; down: boolean; ripple?: number } | null;
  scripted?: boolean; // video studio: dock hover comes from state, not the mouse
  clock?: string;
}) {
  const screenRef = useRef<HTMLDivElement>(null);
  const k = useFitScale(screenRef);
  const running: DockApp[] = ["browser", ...(s.filesOpen ? (["files"] as const) : []), ...(s.notesOpen ? (["notes"] as const) : [])];
  const dockCenter = (app: DockApp) => DOCK_LEFT + dockCentre(DOCK_APPS.findIndex((a) => a.id === app));
  const hoverName =
    scripted && s.dockHoverX !== null ? (DOCK_APPS.find((_, i) => Math.abs(s.dockHoverX! - dockCentre(i)) < 30)?.id ?? null) : null;
  const dark = s.dark;
  const tabBar = dark ? "bg-[#1e1f22]" : "bg-[#dfe3ea]";
  const toolbar = dark ? "bg-[#2a2b2e] text-[#c4c7cc]" : "bg-white text-[#5f6368]";

  return (
    <div className="mx-auto w-full select-none" data-laptop>
      {/* lid: aluminium edge around a black glass bezel */}
      <div className="relative mx-auto w-[86%] rounded-[2.6%/4.1%] bg-gradient-to-b from-[#c9ccd1] via-[#b4b8be] to-[#a2a6ad] p-[0.32%] shadow-[0_40px_80px_-30px_rgba(0,0,0,.45)] dark:from-[#4a4c51] dark:via-[#3a3c40] dark:to-[#2e3034]">
        <div className="relative rounded-[2.3%/3.7%] bg-[#050505] p-[1.15%] pt-[1.35%] pb-[1.6%]">
          <div ref={screenRef} className="relative aspect-[1280/800] w-full overflow-hidden rounded-[0.9%/1.4%] bg-black">
            {k > 0 && (
              <div
                className={`absolute top-0 left-0 overflow-hidden ${dark ? "theme-dark" : "theme-light"}`}
                style={{ width: DESK_W, height: DESK_H, transform: `scale(${k})`, transformOrigin: "0 0" }}
                data-desktop
              >
                {/* wallpaper */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/demo/dock-light.jpg" alt="" className="absolute inset-0 size-full object-cover" draggable={false} />
                <div className={`absolute inset-0 transition-colors duration-500 ${dark ? "bg-black/45" : "bg-transparent"}`} />

                {/* menu bar, with the notch */}
                <div className="absolute inset-x-0 top-0 z-50 flex h-[30px] items-center gap-[18px] bg-black/10 px-4 text-[13px] text-white backdrop-blur-xl">
                  {/* apple menu */}
                  <svg viewBox="0 0 24 24" className="size-[15px] -translate-y-[1px]" fill="currentColor" aria-hidden>
                    <path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.8zM14.1 5.8c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.7-1.3z" />
                  </svg>
                  <span className="font-semibold">Chrome</span>
                  {["File", "Edit", "View", "History", "Bookmarks", "Window", "Help"].map((m) => (
                    <span key={m} className="opacity-90">
                      {m}
                    </span>
                  ))}
                  <span className="ml-auto flex items-center gap-4">
                    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M2 9a15 15 0 0120 0M5 12.5a10 10 0 0114 0M8.5 16a5 5 0 017 0" strokeLinecap="round" />
                      <circle cx="12" cy="19" r="1" fill="currentColor" />
                    </svg>
                    <span className="flex h-[11px] w-[23px] items-center rounded-[3px] border border-white/80 p-px">
                      <span className="h-full w-[78%] rounded-[1px] bg-white" />
                    </span>
                    <span className="whitespace-pre tabular-nums">{clock}</span>
                  </span>
                </div>
                <div className="absolute top-0 left-1/2 z-[55] flex h-[30px] w-[190px] -translate-x-1/2 items-center justify-center rounded-b-[12px] bg-black">
                  {/* camera, centred in the notch */}
                  <span className="size-[9px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#3a4a6a_0%,#101320_55%,#05060a_100%)] ring-1 ring-[#1d2230]" />
                </div>

                {/* desktop file */}
                {s.zipOnDesktop && !s.dragZip && (
                  <div
                    data-target="desk-zip"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", "backup.zip");
                      h.onTab?.("import");
                    }}
                    onDragEnd={() => h.onDropHover?.(false)}
                    onDoubleClick={h.onDropZip}
                    className="absolute top-[52px] right-[30px] z-[1] flex w-[110px] cursor-grab flex-col items-center gap-1"
                  >
                    <ZipIcon />
                    <span className="text-center text-[11.5px] leading-tight font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,40,.6)]">
                      sketchferry-backup.zip
                    </span>
                  </div>
                )}

                {/* Chrome window with the site */}
                <Win x={56} y={42} w={1050} h={652} z={10} open={s.appOpen} originX={dockCenter("browser")} onClose={() => h.onCloseWindow?.("app")}>
                  <div className={`flex h-[38px] shrink-0 items-end gap-2 pr-3 pl-3.5 ${tabBar}`}>
                    <div className="mr-3 mb-[13px]">
                      <Traffic onClose={() => h.onCloseWindow?.("app")} />
                    </div>
                    <div
                      className={`relative flex h-[30px] w-[230px] items-center gap-2 rounded-t-[10px] px-3 text-[12px] ${
                        dark ? "bg-[#2a2b2e] text-[#e3e3e3]" : "bg-white text-[#1f1f1f]"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/logo-mark.svg" alt="" className="size-[15px]" draggable={false} />
                      <span className="flex-1 truncate">Sketchferry · Move your scenes</span>
                      <span className="text-[13px] opacity-60">×</span>
                    </div>
                    <span className={`mb-[7px] text-[18px] leading-none ${dark ? "text-[#9aa0a6]" : "text-[#5f6368]"}`}>+</span>
                  </div>
                  <div className={`flex h-[40px] shrink-0 items-center gap-3 border-b px-3 ${toolbar}`}>
                    {I.back}
                    <span className="opacity-40">{I.fwd}</span>
                    {I.reload}
                    <div className={`flex h-[30px] flex-1 items-center gap-2.5 rounded-full px-3.5 text-[13px] ${dark ? "bg-[#1e1f22]" : "bg-[#eef1f5]"}`}>
                      {I.tune}
                      <span>
                        <span className={dark ? "text-[#e3e3e3]" : "text-[#1f1f1f]"}>sketchferry.app</span>/app
                      </span>
                      <span className="ml-auto">{I.star}</span>
                    </div>
                    <span className="flex size-[22px] items-center justify-center rounded-full bg-[#2f6bff] text-[10px] font-semibold text-white">S</span>
                    {I.dots}
                  </div>
                  <div className="min-h-0 flex-1">
                    <AppScreen s={s} h={h} scripted={scripted} />
                  </div>
                </Win>

                {/* Files window */}
                <Win x={720} y={300} w={400} h={250} z={s.filesOpen ? 20 : 5} open={s.filesOpen} title="Downloads" originX={dockCenter("files")} onClose={() => h.onCloseWindow?.("files")}>
                  <div className="flex flex-1 gap-5 p-5">
                    {s.zipOnDesktop ? (
                      <div className="flex w-[110px] flex-col items-center gap-1">
                        <ZipIcon size={46} />
                        <span className="text-center text-[11px] leading-tight">sketchferry-backup.zip</span>
                      </div>
                    ) : (
                      <p className="m-auto text-[12.5px] text-muted-foreground">No downloads yet. Export a backup first.</p>
                    )}
                  </div>
                </Win>

                {/* Notes window */}
                <Win x={60} y={250} w={330} h={300} z={s.notesOpen ? 21 : 4} open={s.notesOpen} title="Notes" originX={dockCenter("notes")} onClose={() => h.onCloseWindow?.("notes")}>
                  <div className="flex-1 bg-[#fffdf3] p-5 text-[13px] leading-relaxed text-neutral-800">
                    <div className="mb-2 font-semibold">Moving to the new team account</div>
                    <div>1. Export everything from old account ✓</div>
                    <div>2. Keep the ZIP as an offline backup</div>
                    <div>3. Import into the new workspace</div>
                    <div className="mt-3 text-neutral-500">Comments and version history stay behind.</div>
                  </div>
                </Win>

                {/* notification */}
                <div
                  className={`absolute top-10 right-4 z-[60] flex w-[330px] items-start gap-3 rounded-2xl border p-3 shadow-[0_10px_30px_rgba(0,0,30,.3)] backdrop-blur-xl transition-all duration-300 ${
                    dark ? "border-white/10 bg-neutral-800/80 text-white" : "border-white/60 bg-white/80 text-neutral-900"
                  } ${s.toast ? "translate-x-0 opacity-100" : "translate-x-[110%] opacity-0"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/demo/dock-chrome.png" alt="" className="size-9 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold">Chrome · sketchferry.app</span>
                    <span className="block text-[12.5px] opacity-80">{s.toast}</span>
                  </span>
                </div>

                {/* dock */}
                <div className="absolute inset-x-0 bottom-[6px] z-[70] flex justify-center">
                  <Dock running={running} onOpen={h.onDock} pointerX={scripted ? s.dockHoverX : undefined} hop={s.bounce} hoverName={hoverName} />
                </div>

                {/* drag ghost */}
                {s.dragZip && (
                  <div
                    className="pointer-events-none absolute z-[90] flex w-[110px] -translate-x-1/2 -translate-y-1/3 flex-col items-center opacity-90"
                    style={{ left: s.dragZip.x, top: s.dragZip.y }}
                  >
                    <ZipIcon />
                  </div>
                )}

                {cursor && (
                  <>
                    {cursor.ripple !== undefined && cursor.ripple < 1 && (
                      <span
                        className="pointer-events-none absolute z-[99] rounded-full border-2 border-primary"
                        style={{
                          left: cursor.x - 22 * (0.4 + cursor.ripple),
                          top: cursor.y - 22 * (0.4 + cursor.ripple),
                          width: 44 * (0.4 + cursor.ripple),
                          height: 44 * (0.4 + cursor.ripple),
                          opacity: 1 - cursor.ripple,
                        }}
                      />
                    )}
                    <Cursor x={cursor.x} y={cursor.y} down={cursor.down} />
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {/* base: aluminium deck with the opening notch */}
      <div className="relative mx-auto -mt-px w-full">
        <div className="h-[clamp(8px,1.25vw,17px)] rounded-t-[3px] rounded-b-[50%_100%] bg-gradient-to-b from-[#e9ebee] via-[#c7cad0] to-[#8f939a] shadow-[0_18px_30px_-12px_rgba(0,0,0,.4)] dark:from-[#5a5c61] dark:via-[#3d3f44] dark:to-[#1f2023]" />
        <div className="absolute top-0 left-1/2 h-[45%] w-[14%] -translate-x-1/2 rounded-b-[10px] bg-gradient-to-b from-[#a6aab1] to-[#cdd0d5] dark:from-[#26272b] dark:to-[#3d3f44]" />
      </div>
    </div>
  );
}
