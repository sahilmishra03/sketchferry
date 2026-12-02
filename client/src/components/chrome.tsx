"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GithubIcon, GridDashboard02Icon, HomeIcon, LayerThreeIcon, MoonIcon, PlayCircleSolidIcon, QuestionMarkCircleIcon, SunIcon } from "@/components/icons";
import { SITE } from "@/lib/site";

/* ---------- logo ---------- */

export function LogoMark({ className = "size-6" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo-mark.svg" alt="" className={`shrink-0 ${className}`} draggable={false} />;
}

export function Logo({ className = "", size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <Link
      href="/"
      className={`flex items-center font-semibold tracking-[-0.045em] text-foreground select-none ${lg ? "gap-3 text-[30px]" : "gap-2.5 text-[22px]"} ${className}`}
    >
      <LogoMark className={lg ? "size-11" : "size-8"} />
      {SITE.name}
    </Link>
  );
}

/* ---------- buttons ---------- */

type BtnProps = { variant?: "primary" | "secondary" | "ghost"; size?: "sm" | "md" | "lg"; className?: string; children: React.ReactNode };
const btnClass = ({ variant = "primary", size = "md", className = "" }: Omit<BtnProps, "children">) => {
  const sizes = { sm: "h-8 px-3 text-[13px] gap-1.5", md: "h-10 px-4.5 text-sm gap-2", lg: "h-12 px-6 text-[15px] gap-2" };
  const variants = { primary: "btn-primary", secondary: "btn-secondary", ghost: "text-foreground/70 hover:text-foreground hover:bg-muted" };
  return `inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap outline-none transition-[transform,filter,background-color,color] active:translate-y-px focus-visible:ring-3 focus-visible:ring-primary/30 ${sizes[size]} ${variants[variant]} ${className}`;
};

export function ButtonLink({ href, external, ...p }: BtnProps & { href: string; external?: boolean }) {
  if (external)
    return (
      <a href={href} target="_blank" rel="noreferrer" className={btnClass(p)}>
        {p.children}
      </a>
    );
  return (
    <Link href={href} className={btnClass(p)}>
      {p.children}
    </Link>
  );
}

/* ---------- theme ---------- */

function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {}
  };
  return { dark, toggle };
}

/* ---------- dock navigation ---------- */

function DockItem({ label, children, href, onClick, external, active }: {
  label: string;
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  external?: boolean;
  active?: boolean;
}) {
  const inner = (
    <span
      className={`group relative flex size-10 items-center justify-center rounded-full transition-colors duration-200 ${
        active ? "bg-foreground/[0.08] text-foreground" : "text-foreground/65 hover:bg-foreground/[0.06] hover:text-foreground"
      }`}
    >
      <span className="pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2 translate-y-1 rounded-md bg-foreground px-2 py-1 text-[11px] font-medium whitespace-nowrap text-background opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
        {label}
      </span>
      <span className="flex size-[19px] items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-90 [&>svg]:size-full">{children}</span>
    </span>
  );
  if (onClick)
    return (
      <button type="button" onClick={onClick} aria-label={label} className="cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
        {inner}
      </button>
    );
  if (external)
    return (
      <a href={href} target="_blank" rel="noreferrer" aria-label={label} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
        {inner}
      </a>
    );
  return (
    <Link href={href!} aria-label={label} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
      {inner}
    </Link>
  );
}

export function NavDock() {
  const { dark, toggle } = useTheme();
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
      {/* fade-up lives on the glass itself: an animating ancestor would cut the backdrop blur off from the page */}
      <div className="glass fade-up flex items-center gap-0.5 rounded-full p-1.5">
        <DockItem label="Home" href="/" active={path === "/"}>
          <HomeIcon />
        </DockItem>
        <DockItem label="Live demo" href="/#demo">
          <PlayCircleSolidIcon />
        </DockItem>
        <DockItem label="Features" href="/#features">
          <LayerThreeIcon />
        </DockItem>
        <DockItem label="FAQ" href="/#faq">
          <QuestionMarkCircleIcon />
        </DockItem>
        <span className="mx-1.5 h-5 w-px shrink-0 bg-border" />
        <DockItem label="GitHub" href={SITE.github} external>
          <GithubIcon />
        </DockItem>
        <DockItem label={dark ? "Light mode" : "Dark mode"} onClick={toggle}>
          {dark ? <SunIcon /> : <MoonIcon />}
        </DockItem>
        <span className="mx-1.5 h-5 w-px shrink-0 bg-border" />
        <Link href="/app" className={btnClass({ size: "md", className: "h-10" })}>
          <GridDashboard02Icon className="size-4" />
          <span className="hidden sm:inline">Open app</span>
        </Link>
      </div>
    </nav>
  );
}

/* ---------- footer ---------- */

export function Footer() {
  return (
    <footer className="mt-auto pb-28">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-4 px-4 pt-10 text-center sm:flex-row sm:justify-between sm:px-8 sm:text-left">
        <div className="flex items-center gap-2.5">
          <LogoMark className="size-5" />
          <span className="text-sm font-medium tracking-tight">{SITE.name}</span>
          <span className="text-sm text-muted-foreground">· MIT licensed</span>
        </div>
        <div className="flex items-center gap-5 text-sm text-muted-foreground">
          <Link href="/app" className="hover:text-foreground">
            App
          </Link>
          <Link href="/#faq" className="hover:text-foreground">
            Privacy
          </Link>
          <a href={SITE.github} target="_blank" rel="noreferrer" className="hover:text-foreground">
            GitHub
          </a>
        </div>
      </div>
      <p className="mx-auto mt-4 max-w-5xl px-4 text-center text-xs text-muted-foreground/80 sm:px-8 sm:text-left">
        Not affiliated with or endorsed by Excalidraw. Uses the official Excalidraw+ API with your own key.
      </p>
    </footer>
  );
}
