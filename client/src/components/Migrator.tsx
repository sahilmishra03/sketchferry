"use client";

import { useEffect, useState } from "react";
import { ExportPanel } from "./ExportPanel";
import { ImportPanel } from "./ImportPanel";

type Tab = "export" | "import";

export function Migrator() {
  const [tab, setTab] = useState<Tab>("export");
  // Deep link: /app#import opens the Import tab.
  useEffect(() => {
    if (location.hash === "#import") setTab("import");
  }, []);

  const tabs: { value: Tab; label: string; sub: string }[] = [
    { value: "export", label: "Export", sub: "Back up an account to a ZIP" },
    { value: "import", label: "Import", sub: "Load a ZIP into an account" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-medium tracking-[-0.03em] sm:text-3xl">Move your scenes</h1>
      <p className="mt-1.5 text-muted-foreground">Export from the old account, then import into the new one. Keys are never saved.</p>

      <div role="tablist" className="mt-6 mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1">
        {tabs.map((t, i) => (
          <button
            key={t.value}
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => {
              setTab(t.value);
              history.replaceState(null, "", t.value === "import" ? "#import" : location.pathname);
            }}
            className={`flex cursor-pointer flex-col items-start rounded-xl px-4 py-2.5 text-left transition-colors ${
              tab === t.value ? "surface" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="text-sm font-medium">
              <span className="mr-1.5 font-mono text-xs text-primary">{i + 1}</span>
              {t.label}
            </span>
            <span className="hidden text-xs text-muted-foreground sm:block">{t.sub}</span>
          </button>
        ))}
      </div>

      {/* Both panels stay mounted so switching tabs keeps your progress */}
      <div hidden={tab !== "export"}>
        <ExportPanel />
      </div>
      <div hidden={tab !== "import"}>
        <ImportPanel />
      </div>
    </div>
  );
}
