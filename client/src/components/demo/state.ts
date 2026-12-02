// The laptop demo renders purely from this state. The landing page drives it
// with clicks and timers; the video studio (/stage) drives it from a timeline.

export type DemoScene = { id: string; name: string; collection: string; priv: boolean; pub?: "view" | "edit"; updated: string };

export const SCENES: DemoScene[] = [
  { id: "s1", name: "System architecture", collection: "Engineering", priv: false, pub: "view", updated: "Nov 28" },
  { id: "s2", name: "Q3 roadmap", collection: "Private", priv: true, updated: "Nov 26" },
  { id: "s3", name: "Onboarding flow", collection: "Product", priv: false, pub: "edit", updated: "Nov 21" },
  { id: "s4", name: "DB schema v2", collection: "Engineering", priv: false, updated: "Nov 17" },
  { id: "s5", name: "Sprint retro board", collection: "Product", priv: false, updated: "Nov 12" },
  { id: "s6", name: "Wireframes · mobile", collection: "Private", priv: true, updated: "Nov 03" },
];

export type DemoFilter = "all" | "private" | "workspace" | "public";
export type DockApp = "files" | "browser" | "notes" | "settings" | "trash";

export type DemoState = {
  tab: "export" | "import";
  exKey: string;
  exStage: "connect" | "loading" | "list" | "exporting" | "done";
  filter: DemoFilter;
  sel: string[];
  png: boolean;
  exDone: number; // scenes exported so far
  imStage: "drop" | "list" | "importing" | "done";
  imKey: string;
  imChecked: boolean;
  imDone: number;
  zipOnDesktop: boolean;
  appOpen: boolean;
  filesOpen: boolean;
  notesOpen: boolean;
  dark: boolean;
  toast: string | null;
  dockHoverX: number | null; // desktop x of the pointer over the dock
  bounce: { app: DockApp; phase: number } | null; // phase 0..1 of a dock bounce
  pulse: string | null; // data-target id that gets a "click me" ring
  dragZip: { x: number; y: number } | null; // ghost of backup.zip while dragging
  dropHover: boolean;
  focus: Focus; // which part of the /app page the browser is scrolled to
  focusPrev: Focus;
  focusP: number; // 0..1 progress of the scroll from focusPrev to focus (video); 1 in the live demo
};

export type Focus = "top" | "ex-choose" | "ex-download" | "im-list" | "im-send";

export const initialState = (): DemoState => ({
  tab: "export",
  exKey: "",
  exStage: "connect",
  filter: "all",
  sel: SCENES.map((s) => s.id),
  png: false,
  exDone: 0,
  imStage: "drop",
  imKey: "",
  imChecked: false,
  imDone: 0,
  zipOnDesktop: false,
  appOpen: true,
  filesOpen: false,
  notesOpen: false,
  dark: false,
  toast: null,
  dockHoverX: null,
  bounce: null,
  pulse: "load",
  dragZip: null,
  dropHover: false,
  focus: "top",
  focusPrev: "top",
  focusP: 1,
});

export const DEMO_KEY = "exc_live_8f3a2c91d7e4b605";
export const NEW_KEY = "exc_live_41b7e0d2a9c3f817";

export const matches = (f: DemoFilter, s: DemoScene) =>
  f === "all" || (f === "private" && s.priv) || (f === "workspace" && !s.priv) || (f === "public" && !!s.pub);

export const DESK_W = 1280;
export const DESK_H = 800;
