"use client";

// Deterministic launch-video scene. window.render(t) draws frame t; the
// recorder in /video steps through it frame by frame. Everything on screen is
// a pure function of t, using the same LaptopView as the landing-page demo.

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { DOCK_LEFT, LaptopView } from "./LaptopView";
import { DEMO_KEY, DemoState, Focus, initialState, NEW_KEY, SCENES } from "./state";

/* ---------- easing ---------- */
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const pr = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eo = (x: number) => 1 - Math.pow(1 - x, 3);
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const win = (t: number, a: number, b: number, fade = 0.45) => Math.min(eo(pr(t, a, a + fade)), 1 - eo(pr(t, b - fade, b)));
const typed = (str: string, t: number, a: number, b: number) => str.slice(0, Math.round(str.length * pr(t, a, b)));

/* ---------- timeline ---------- */
const REVEAL = 7.85; // laptop rises; the music drops here
const OUTRO = 45.6;
export const END = 52;

type Pt = { x: number; y: number };
type Way = [number, string | Pt, ("click" | "down" | "up")?];
const CURSOR: Way[] = [
  [8.6, { x: 760, y: 560 }],
  [10.0, "ex-key", "click"],
  [12.1, "load"],
  [12.3, "load", "click"],
  [15.3, "f-private"],
  [15.6, "f-private", "click"],
  [16.9, "f-all"],
  [17.2, "f-all", "click"],
  [18.3, "row-s5"],
  [18.6, "row-s5", "click"],
  [21.0, "png"],
  [21.3, "png", "click"],
  [22.1, "download"],
  [22.4, "download", "click"],
  [28.1, "tab-import"],
  [28.4, "tab-import", "click"],
  [29.6, "desk-zip"],
  [29.75, "desk-zip", "down"],
  [31.0, "drop"],
  [31.1, "drop", "up"],
  [32.0, "im-key"],
  [32.2, "im-key", "click"],
  [34.1, "check"],
  [34.4, "check", "click"],
  [35.3, "import"],
  [35.6, "import", "click"],
  [40.6, { x: DOCK_LEFT + 14, y: 768 }],
  [42.6, "dock-settings"],
  [43.0, "dock-settings", "click"],
  [44.8, { x: 980, y: 560 }],
];
const EXPORT_AT = 22.4;
const EX_STEP = 0.5;
const IMPORT_AT = 35.8;
const IM_STEP = 0.5;
const DRAG = [29.75, 31.1];

const CAPTIONS: [number, number, string, string, string][] = [
  [9.0, 14.9, "01", "Connect the account you're leaving", "Paste an API key. It's never saved."],
  [15.0, 20.9, "02", "Pick exactly what to take", "All, private, workspace or public-link scenes."],
  [21.0, 27.9, "03", "Download a ZIP backup", "Standard .excalidraw files, plus images if you want."],
  [28.0, 40.3, "04", "Import into the new account", "Collections, private scenes and pins come along."],
  [40.4, 45.2, "05", "Free and open source", "No login. Nothing stored. Run it yourself."],
];

/* ---------- sound cues (read by make_audio.py) ---------- */
const SFX: { t: number; type: string }[] = [];
(() => {
  [2.45, 5.05, REVEAL, OUTRO - 0.2].forEach((t) => SFX.push({ t, type: "whoosh" }));
  [5.7, 5.85, 6.0, 6.15].forEach((t) => SFX.push({ t, type: "pop" }));
  CURSOR.forEach(([t, , k]) => k && k !== "up" && SFX.push({ t, type: "click" }));
  const keys = (n: number, a: number, b: number) => {
    for (let i = 0; i < n; i++) SFX.push({ t: a + ((b - a) * (i + 0.5)) / n, type: "key" });
  };
  keys(16, 10.3, 11.7);
  keys(16, 32.4, 33.8);
  SFX.push({ t: EXPORT_AT + 5 * EX_STEP + 0.2, type: "chime" });
  SFX.push({ t: IMPORT_AT + 5 * IM_STEP + 0.2, type: "chime" });
  SFX.push({ t: 43.05, type: "sparkle" });
  SFX.push({ t: OUTRO + 0.4, type: "logo" });
})();

// page scrolls inside Chrome: [start, focus, duration]
const SCROLLS: [number, Focus, number][] = [
  [0, "top", 0],
  [13.35, "ex-choose", 0.8],
  [19.9, "ex-download", 0.8],
  [27.1, "top", 0.8],
  [31.3, "im-send", 0.9],
];

function stateAt(t: number): DemoState {
  const s = initialState();
  s.pulse = null;
  s.exKey = typed(DEMO_KEY, t, 10.3, 11.7);
  if (t >= 12.3) s.exStage = "loading";
  if (t >= 13.1) s.exStage = "list";
  if (t >= 15.6) s.filter = "private";
  if (t >= 17.2) s.filter = "all";
  if (t >= 18.6) s.sel = SCENES.map((x) => x.id).filter((x) => x !== "s5");
  if (t >= 21.3) s.png = true;
  const exEnd = EXPORT_AT + s.sel.length * EX_STEP + 0.2;
  if (t >= EXPORT_AT) {
    s.exStage = "exporting";
    s.exDone = clamp(Math.floor((t - EXPORT_AT) / EX_STEP) + 1, 0, s.sel.length);
  }
  if (t >= exEnd) {
    s.exStage = "done";
    s.zipOnDesktop = true;
  }
  if (t >= exEnd && t < exEnd + 1.1) s.bounce = { app: "files", phase: (t - exEnd) / 1.1 };
  if (t >= 28.4) s.tab = "import";
  if (t >= DRAG[1]) s.imStage = "list";
  s.imKey = typed(NEW_KEY, t, 32.4, 33.8);
  if (t >= 34.6) s.imChecked = true;
  const imEnd = IMPORT_AT + s.sel.length * IM_STEP + 0.2;
  if (t >= IMPORT_AT) {
    s.imStage = "importing";
    s.imDone = clamp(Math.floor((t - IMPORT_AT) / IM_STEP) + 1, 0, s.sel.length);
  }
  if (t >= imEnd) s.imStage = "done";
  if (t >= exEnd && t < exEnd + 3.2) s.toast = "sketchferry-backup.zip saved to Downloads";
  if (t >= imEnd && t < imEnd + 3) s.toast = `${s.sel.length} scenes imported into the new account`;
  if (t >= 43.0) s.dark = true;
  let i = 0;
  while (i < SCROLLS.length - 1 && SCROLLS[i + 1][0] <= t) i++;
  s.focus = SCROLLS[i][1];
  s.focusPrev = SCROLLS[Math.max(0, i - 1)][1];
  s.focusP = SCROLLS[i][2] ? eio(pr(t, SCROLLS[i][0], SCROLLS[i][0] + SCROLLS[i][2])) : 1;
  return s;
}

/* ---------- component ---------- */

type Frame = { t: number; cursor: (Pt & { down: boolean; ripple?: number }) | null; hover: number | null; drag: Pt | null };

export function Stage() {
  const [f, setF] = useState<Frame>({ t: 0, cursor: null, hover: null, drag: null });
  const [poster, setPoster] = useState(false);
  const deskRef = useRef<HTMLDivElement>(null);
  const cache = useRef<Record<string, Pt>>({});

  useEffect(() => {
    const measure = () => {
      const desk = document.querySelector("[data-desktop]") as HTMLElement | null;
      if (!desk) return;
      const dr = desk.getBoundingClientRect();
      const k = dr.width / desk.offsetWidth;
      desk.querySelectorAll<HTMLElement>("[data-target]").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width) return;
        const id = el.dataset.target!;
        // inputs: aim left of centre, like a person clicking into a field
        const fx = id.endsWith("-key") ? 0.3 : 0.5;
        cache.current[id] = { x: (r.left + r.width * fx - dr.left) / k, y: (r.top + r.height / 2 - dr.top) / k };
      });
    };
    const pos = (w: Way): Pt => (typeof w[1] === "string" ? cache.current[w[1]] || { x: 640, y: 400 } : w[1]);
    const cursorAt = (t: number): Frame["cursor"] => {
      if (t < CURSOR[0][0] - 0.6 || t > OUTRO - 0.3) return null;
      let i = 0;
      while (i < CURSOR.length - 1 && CURSOR[i + 1][0] <= t) i++;
      const a = CURSOR[i];
      const b = CURSOR[Math.min(i + 1, CURSOR.length - 1)];
      const pa = pos(a);
      const pb = pos(b);
      const start = Math.max(a[0], b[0] - 1.0);
      const e = b === a ? 1 : eio(pr(t, start, b[0]));
      const x = pa.x + (pb.x - pa.x) * e;
      const y = pa.y + (pb.y - pa.y) * e;
      let down = t >= DRAG[0] && t < DRAG[1];
      let ripple: number | undefined;
      for (const [ct, , k] of CURSOR) {
        if (k === "click" && t >= ct - 0.06 && t < ct + 0.1) down = true;
        if ((k === "click" || k === "up") && t >= ct && t < ct + 0.45) ripple = (t - ct) / 0.45;
      }
      return { x, y, down, ripple };
    };

    const draw = (t: number) => {
      flushSync(() => setF((p) => ({ ...p, t })));
      measure();
      const c = cursorAt(t);
      const hover = c && c.y > 700 && t > 40 ? c.x - DOCK_LEFT : null;
      const drag = c && t >= DRAG[0] && t < DRAG[1] ? { x: c.x, y: c.y } : null;
      flushSync(() => setF({ t, cursor: c, hover, drag }));
    };

    const w = window as unknown as Record<string, unknown>;
    w.DURATION = END;
    w.SFX = SFX;
    w.render = (t: number) => {
      setPoster(false);
      draw(t);
    };
    w.renderPoster = () => {
      draw(24.6);
      flushSync(() => {
        setPoster(true);
        setF((p) => ({ ...p, cursor: null }));
      });
    };
    w.READY = (async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => (i.complete ? 0 : i.decode().catch(() => 0))));
      // Warm the target cache: visit every waypoint so positions are known for random access.
      for (const [t] of CURSOR) draw(t + 0.01);
      draw(0);
      return true;
    })();
  }, []);

  const { t } = f;
  const s = stateAt(t);
  s.dockHoverX = f.hover;
  s.dragZip = f.drag;
  s.dropHover = !!f.drag && t > DRAG[1] - 0.5;

  // intro
  const line = (a: number, b: number) => {
    const v = win(t, a, b, 0.55);
    return { opacity: v, transform: `translateY(${(1 - v) * 18}px)`, filter: `blur(${(1 - v) * 10}px)` };
  };
  const meet = win(t, 5.1, REVEAL + 0.2, 0.5);
  const chips = ["Private scenes", "Collections", "Public links", "ZIP backup"];
  const chipPos = [
    [-430, -130],
    [430, -120],
    [-400, 140],
    [410, 150],
  ];

  // laptop camera
  const rise = eo(pr(t, REVEAL - 0.15, REVEAL + 1.1));
  const out = eio(pr(t, OUTRO - 0.3, OUTRO + 0.7));
  const drift = 1 + 0.025 * pr(t, REVEAL, OUTRO);
  const lapStyle = {
    opacity: rise * (1 - out),
    transform: `translateY(${(1 - rise) * 700 + out * 60}px) scale(${drift * (1 - out * 0.08)})`,
  };
  const cap = CAPTIONS.find(([a, b]) => t >= a - 0.1 && t < b + 0.1);
  const capV = cap ? win(t, cap[0], cap[1], 0.4) : 0;
  const outro = (d: number) => {
    const v = eo(pr(t, OUTRO + 0.2 + d, OUTRO + 0.9 + d));
    return { opacity: v, transform: `translateY(${(1 - v) * 22}px)`, filter: `blur(${(1 - v) * 8}px)` };
  };

  return (
    <div data-stage className="theme-light fixed inset-0 overflow-hidden bg-[#f6f4f0] font-sans text-[#0a0a0a]" style={{ width: 1920, height: 1080 }} ref={deskRef}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/stage/backdrop.jpg" alt="" className="absolute inset-0 size-full object-cover" />

      {/* intro */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="absolute text-center text-[88px] leading-tight font-medium tracking-[-0.04em]" style={line(0.3, 2.55)}>
          Leaving an Excalidraw+ account?
        </div>
        <div className="absolute text-center text-[88px] leading-tight font-medium tracking-[-0.04em]" style={line(2.75, 5.05)}>
          Take every scene with you.
        </div>
        <div className="absolute flex items-center gap-6 text-[104px] font-semibold tracking-[-0.05em]" style={{ ...line(5.15, REVEAL + 0.15) }}>
          <span className="font-medium text-black/45">Meet</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark-ink.svg" alt="" className="size-[112px]" />
          Sketchferry
        </div>
        {chips.map((c, i) => {
          const v = eo(pr(t, 5.6 + i * 0.15, 6.4 + i * 0.15)) * meet;
          return (
            <div
              key={c}
              className="absolute rounded-full bg-white px-6 py-3 text-[28px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.08),0_10px_30px_rgba(0,0,0,.08)]"
              style={{ opacity: v, transform: `translate(${chipPos[i][0] * (0.6 + 0.4 * v)}px, ${chipPos[i][1] * (0.6 + 0.4 * v)}px) scale(${0.8 + 0.2 * v})` }}
            >
              {c}
            </div>
          );
        })}
      </div>

      {/* caption above the laptop */}
      <div
        className="absolute inset-x-0 top-[62px] flex flex-col items-center text-center"
        style={{ opacity: poster ? 1 : capV, transform: `translateY(${(1 - (poster ? 1 : capV)) * 14}px)`, filter: `blur(${(1 - (poster ? 1 : capV)) * 6}px)` }}
      >
        <div className="font-mono text-[20px] tracking-[0.18em] text-[#2f6bff]">{poster ? "PRODUCT TOUR · 0:52" : cap?.[2]}</div>
        <div className="mt-2 text-[54px] leading-tight font-medium tracking-[-0.035em]">{poster ? "Move your Excalidraw+ scenes, safely." : cap?.[3]}</div>
        <div className="mt-1 text-[26px] text-black/50">{poster ? "Back up to a ZIP, then import into any account." : cap?.[4]}</div>
      </div>

      {/* laptop */}
      <div className="absolute left-1/2 top-[250px] w-[1290px] -translate-x-1/2" style={{ transformOrigin: "50% 40%", ...lapStyle }}>
        <div style={{ transformOrigin: "50% 40%" }}>
          <LaptopView s={s} cursor={f.cursor} scripted />
        </div>
      </div>

      {/* outro */}
      <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ pointerEvents: "none" }}>
        <div className="flex items-center gap-5 text-[110px] font-semibold tracking-[-0.05em]" style={outro(0)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark-ink.svg" alt="" className="size-[118px]" />
          Sketchferry
        </div>
        <div className="mt-4 text-[40px] tracking-[-0.02em] text-black/55" style={outro(0.3)}>
          Back up and move your Excalidraw+ scenes.
        </div>
        <div className="mt-10 flex gap-4" style={outro(0.6)}>
          <span className="rounded-full bg-[#2f6bff] px-7 py-3.5 text-[26px] font-medium text-white">Free &amp; open source</span>
          <span className="rounded-full bg-white px-7 py-3.5 text-[26px] font-medium shadow-[0_0_0_1px_rgba(0,0,0,.1)]">No login · nothing stored</span>
        </div>
        <div className="mt-8 font-mono text-[22px] text-black/45" style={outro(0.9)}>
          github.com/sahilmishra03/sketchferry
        </div>
      </div>
    </div>
  );
}
