"use client";

// Dock component from designs.here (https://designs.here/designs/dock/), used
// with permission. Ported to TypeScript. Two additions for the launch video:
// `pointerX` drives the magnification without a real mouse, and `hop` drives
// the bounce frame by frame.

import { useRef, useState } from "react";
import type { DockApp } from "./state";
import "./dock.css";

const reach = 100;
const growth = 0.4;

export const DOCK_SIZE = 50; // icon size inside the laptop screen
const SLOT = DOCK_SIZE + 5; // icon + 2 × 2.5px margin
const PAD = 5;

export type DockEntry = { id: DockApp; name: string; icon: string };

export const DOCK_APPS: DockEntry[] = [
  { id: "files", name: "Files", icon: "/demo/files.svg" },
  { id: "browser", name: "Chrome", icon: "/demo/dock-chrome.png" },
  { id: "notes", name: "Notes", icon: "/demo/notes.svg" },
  { id: "settings", name: "Appearance", icon: "/demo/appearance.svg" },
  { id: "trash", name: "Trash", icon: "/demo/trash.svg" },
];

export const DOCK_REST_WIDTH = DOCK_APPS.length * SLOT + PAD * 2;
export const dockCentre = (i: number) => PAD + i * SLOT + SLOT / 2;

const scaleFor = (x: number, centre: number) => {
  const away = Math.min(Math.abs(x - centre) / reach, 1);
  return 1 + (growth * (Math.cos(away * Math.PI) + 1)) / 2;
};

export function Dock({
  running,
  onOpen,
  pointerX,
  hop,
  hoverName,
}: {
  running: DockApp[];
  onOpen?: (app: DockApp) => void;
  pointerX?: number | null; // dock-local x; when set, overrides the real pointer
  hop?: { app: DockApp; phase: number } | null;
  hoverName?: DockApp | null;
}) {
  const dock = useRef<HTMLElement>(null);
  const centres = useRef<number[]>([]);
  const width = useRef(0);
  const [scales, setScales] = useState<number[] | null>(null);
  const [opening, setOpening] = useState<DockApp | null>(null);

  function measure() {
    centres.current = [...dock.current!.children].map((app) => {
      const el = app as HTMLElement;
      return el.offsetLeft + el.offsetWidth / 2;
    });
    width.current = dock.current!.offsetWidth;
  }

  function move(event: React.PointerEvent) {
    if (event.pointerType !== "mouse") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!scales) measure();
    const box = dock.current!.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * width.current;
    setScales(centres.current.map((centre) => scaleFor(x, centre)));
  }

  const driven = pointerX !== undefined;
  const shown = driven ? (pointerX === null ? null : DOCK_APPS.map((_, i) => scaleFor(pointerX, dockCentre(i)))) : scales;

  return (
    <nav
      className="dh-dock"
      aria-label="Apps"
      ref={dock}
      style={{ "--dh-dock-size": `${DOCK_SIZE}px` } as React.CSSProperties}
      data-near={shown ? "" : undefined}
      onPointerMove={driven ? undefined : move}
      onPointerLeave={driven ? undefined : () => setScales(null)}
    >
      {DOCK_APPS.map((app, index) => {
        const up = hop?.app === app.id ? Math.abs(Math.sin(hop.phase * Math.PI * 2)) * 22 * (1 - hop.phase * 0.5) : 0;
        return (
          <a
            key={app.id}
            href="#"
            data-target={`dock-${app.id}`}
            data-running={running.includes(app.id) ? "" : undefined}
            data-opening={opening === app.id ? "" : undefined}
            data-hover={hoverName === app.id ? "" : undefined}
            style={shown ? ({ "--dh-dock-scale": shown[index].toFixed(3) } as React.CSSProperties) : undefined}
            onClick={(event) => {
              event.preventDefault();
              setOpening(app.id);
              onOpen?.(app.id);
            }}
            onAnimationEnd={() => setOpening(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={app.icon} alt={app.name} width={DOCK_SIZE} height={DOCK_SIZE} draggable={false} style={up ? { transform: `translateY(${-up}px)` } : undefined} />
            <span aria-hidden="true">{app.name}</span>
          </a>
        );
      })}
    </nav>
  );
}
