"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LaptopView } from "./LaptopView";
import { DEMO_KEY, DemoState, DockApp, Focus, initialState, NEW_KEY, SCENES } from "./state";

const HINTS: Record<string, string> = {
  load: "Connecting a sample account…",
  download: "Scenes loaded. Downloading the ZIP…",
  "tab-import": "Switching to Import…",
  drop: "Dropping backup.zip onto the new account…",
  import: "Importing the scenes…",
  done: "That's the whole flow. Replaying in a moment.",
};

export function InteractiveDemo() {
  const [s, setS] = useState<DemoState>(initialState);
  const timers = useRef<number[]>([]);
  const live = useRef(s);
  live.current = s;

  const set = useCallback((patch: Partial<DemoState> | ((p: DemoState) => Partial<DemoState>)) => {
    setS((p) => ({ ...p, ...(typeof patch === "function" ? patch(p) : patch) }));
  }, []);
  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const bounce = useCallback(
    (app: DockApp) => {
      const start = performance.now();
      const step = () => {
        const phase = (performance.now() - start) / 1100;
        if (phase >= 1) return set({ bounce: null });
        set({ bounce: { app, phase } });
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    [set],
  );
  const go = useCallback((focus: Focus) => set((p) => ({ focusPrev: p.focus, focus, focusP: 1 })), [set]);
  const toast = useCallback(
    (msg: string) => {
      set({ toast: msg });
      later(3200, () => set({ toast: null }));
    },
    [set, later],
  );

  const typeInto = (field: "exKey" | "imKey", value: string, then: () => void) => {
    for (let i = 1; i <= value.length; i++) later(i * 28, () => set({ [field]: value.slice(0, i) } as Partial<DemoState>));
    later(value.length * 28 + 150, then);
  };

  const onLoad = () => {
    if (live.current.exStage !== "connect") return;
    set({ pulse: null });
    typeInto("exKey", DEMO_KEY, () => {
      set({ exStage: "loading" });
      later(800, () => {
        set({ exStage: "list", pulse: "download" });
        later(120, () => go("ex-choose"));
      });
    });
  };

  const onDownload = () => {
    const cur = live.current;
    if (cur.exStage !== "list" || !cur.sel.length) return;
    const n = cur.sel.length;
    set({ exStage: "exporting", exDone: 0, pulse: null });
    go("ex-download");
    for (let i = 1; i <= n; i++) later(i * 380, () => set({ exDone: i }));
    later(n * 380 + 250, () => {
      set({ exStage: "done", zipOnDesktop: true, pulse: "tab-import" });
      toast("sketchferry-backup.zip saved to Downloads");
      bounce("files");
    });
  };

  const onDropZip = () => {
    const cur = live.current;
    if (cur.imStage !== "drop") return;
    // If they skipped the export, import the sample selection anyway.
    set({ tab: "import", imStage: "list", dropHover: false, pulse: "import" });
    later(150, () => go("im-list"));
    later(1300, () => go("im-send"));
  };

  const onImport = () => {
    const cur = live.current;
    if (cur.imStage !== "list") return;
    set({ pulse: null });
    const run = () => {
      set({ imChecked: true, imStage: "importing", imDone: 0 });
      const n = cur.sel.length || SCENES.length;
      for (let i = 1; i <= n; i++) later(300 + i * 420, () => set({ imDone: i }));
      later(300 + n * 420 + 250, () => {
        set({ imStage: "done", pulse: null });
        toast(`${n} scenes imported into the new account`);
        later(600, () => set({ pulse: "done" }));
      });
    };
    if (!cur.imKey) typeInto("imKey", NEW_KEY, run);
    else run();
  };

  const onCheckKey = () => {
    if (live.current.imKey) return set({ imChecked: true });
    typeInto("imKey", NEW_KEY, () => set({ imChecked: true }));
  };

  const onDock = (app: DockApp) => {
    if (app === "browser") set((p) => ({ appOpen: !p.appOpen }));
    else if (app === "files") set((p) => ({ filesOpen: !p.filesOpen }));
    else if (app === "notes") set((p) => ({ notesOpen: !p.notesOpen }));
    else if (app === "settings") set((p) => ({ dark: !p.dark }));
    bounce(app);
  };

  const onTab = (tab: DemoState["tab"]) => {
    set((p) => ({ tab, pulse: tab === "import" && p.imStage === "drop" ? "drop" : p.pulse === "tab-import" ? null : p.pulse }));
    go("top");
  };

  const reset = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setS(initialState());
  };

  // Autoplay: each step sets `pulse` to the next action, so we just perform
  // that action after a short pause. Clicking still works and the loop follows along.
  const wrap = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const steps = useRef<Record<string, [number, () => void]>>({});
  steps.current = {
    load: [1200, onLoad],
    download: [1600, onDownload],
    "tab-import": [1400, () => onTab("import")],
    drop: [1300, onDropZip],
    import: [1100, onImport],
    done: [5000, reset],
  };
  useEffect(() => {
    if (!inView || !s.pulse) return;
    const step = steps.current[s.pulse];
    if (!step) return;
    const id = window.setTimeout(() => steps.current[s.pulse!]?.[1](), step[0]);
    return () => clearTimeout(id);
  }, [inView, s.pulse]);

  const hint = s.pulse ? HINTS[s.pulse] : s.exStage === "exporting" ? "Exporting…" : s.imStage === "importing" ? "Importing…" : null;

  return (
    <div ref={wrap} className="w-full">
      <LaptopView
        s={s}
        h={{
          onLoad,
          onDownload,
          onDropZip,
          onImport,
          onCheckKey,
          onDock,
          onFilter: (filter) => set({ filter }),
          onToggle: (id) => {
            if (live.current.exStage !== "list") return;
            set((p) => ({ sel: p.sel.includes(id) ? p.sel.filter((x) => x !== id) : [...p.sel, id] }));
          },
          onPng: () => set((p) => ({ png: !p.png })),
          onTab,
          onDockHover: (x) => set({ dockHoverX: x }),
          onCloseWindow: (w) => set(w === "app" ? { appOpen: false } : w === "files" ? { filesOpen: false } : { notesOpen: false }),
          onDropHover: (dropHover) => set({ dropHover }),
        }}
      />
      <div className="mt-6 flex min-h-8 flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          {hint || "Interactive demo with sample data. Nothing is sent anywhere."}
        </span>
        <button onClick={reset} className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium text-foreground/70 ring-1 ring-border hover:bg-muted hover:text-foreground">
          ↺ Replay
        </button>
      </div>
    </div>
  );
}
