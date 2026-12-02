"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Smooth, inertial page scrolling. Anchor links (#demo, #faq…) glide too.
export function SmoothScroll() {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith("/stage")) return; // the video studio renders frame by frame
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ duration: 1.1, anchors: { offset: -24 }, autoRaf: true });
    return () => lenis.destroy();
  }, [path]);
  return null;
}
