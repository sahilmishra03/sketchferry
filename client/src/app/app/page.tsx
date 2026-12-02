import type { Metadata } from "next";
import { Footer, Logo, NavDock } from "@/components/chrome";
import { Migrator } from "@/components/Migrator";

export const metadata: Metadata = { title: "App" };

export default function AppPage() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background">
      <NavDock />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-16 sm:px-8">
        <Logo className="mb-10 self-start" />
        <Migrator />
      </main>
      <Footer />
    </div>
  );
}
