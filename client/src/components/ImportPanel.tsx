"use client";

import { useMemo, useRef, useState } from "react";
import { api, Collection, paged, SceneMeta, sleep } from "@/lib/api";
import { readZip, ZipEntry } from "@/lib/zip";
import { Filter, matchFilter } from "./ExportPanel";
import { Badge, Button, Check, KeyInput, Log, LogLine, Progress, Section, Segmented } from "./ui";

type Doc = { type?: string; version?: number; source?: string; elements?: { isDeleted?: boolean }[]; appState?: object; files?: object };
type Scene = {
  key: string;
  doc: Doc;
  name: string;
  collectionName: string | null;
  isPrivate: boolean;
  isPublic: boolean;
  linkAccess: string;
  pinned: boolean;
  elements: number;
};
type ManifestEntry = Partial<Omit<Scene, "key" | "doc">> & { file: string };

export function ImportPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [hover, setHover] = useState(false);
  const [scenes, setScenes] = useState<Scene[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [key, setKey] = useState("");
  const [checked, setChecked] = useState<{ cols: Collection[]; canPrivate: boolean } | null>(null);
  const [checking, setChecking] = useState(false);
  const [mode, setMode] = useState<"same" | "one">("same");
  const [target, setTarget] = useState("");
  const [toPrivate, setToPrivate] = useState(true);
  const [restoreLinks, setRestoreLinks] = useState(false);
  const [skipDup, setSkipDup] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lines, setLines] = useState<LogLine[]>([]);
  const log = (msg: string, tone?: LogLine["tone"]) => setLines((l) => [...l, { msg, tone }]);

  async function loadFiles(list: File[]) {
    setLines([]);
    const entries: ZipEntry[] = [];
    for (const f of list) {
      if (f.name.toLowerCase().endsWith(".zip")) {
        try {
          entries.push(...(await readZip(await f.arrayBuffer())));
        } catch (e) {
          log(`${f.name}: ${(e as Error).message}`, "err");
        }
      } else entries.push({ name: f.name, text: () => f.text() });
    }
    let manifest: ManifestEntry[] | null = null;
    const mf = entries.find((e) => e.name.split("/").pop() === "manifest.json");
    if (mf) {
      try {
        manifest = JSON.parse(await mf.text()).scenes;
      } catch {}
    }
    const byFile = new Map((manifest || []).map((m) => [m.file, m]));

    const out: Scene[] = [];
    for (const e of entries.filter((x) => x.name.endsWith(".excalidraw") || (x.name.endsWith(".json") && !/manifest|backup/.test(x.name)))) {
      try {
        const doc: Doc = JSON.parse(await e.text());
        if (doc.type !== "excalidraw") continue;
        const m = byFile.get(e.name) || ({} as Partial<ManifestEntry>);
        const parts = e.name.split("/");
        const folder = parts.length > 2 ? parts[parts.length - 2] : null;
        out.push({
          key: e.name,
          doc,
          name: m.name || parts.pop()!.replace(/\.(excalidraw|json)$/, ""),
          collectionName: m.collectionName ?? (folder === "Private" ? "Private" : folder),
          isPrivate: m.isPrivate ?? folder === "Private",
          isPublic: !!m.isPublic,
          linkAccess: m.linkAccess || "none",
          pinned: !!m.pinned,
          elements: (doc.elements || []).filter((x) => !x.isDeleted).length,
        });
      } catch {
        log(`Skipped ${e.name} (not a valid Excalidraw file)`, "warn");
      }
    }
    setScenes(out);
    setSel(new Set(out.map((s) => s.key)));
    log(`Loaded ${out.length} scenes${manifest ? " (with manifest)" : ""}.`, out.length ? "ok" : "warn");
  }

  const visible = useMemo(() => {
    const ql = q.toLowerCase();
    return (scenes || []).filter((s) => matchFilter(filter, s) && (!ql || s.name.toLowerCase().includes(ql)));
  }, [scenes, filter, q]);
  const chosen = (scenes || []).filter((s) => sel.has(s.key));
  const allShown = visible.length > 0 && visible.every((s) => sel.has(s.key));
  const toggle = (k: string) =>
    setSel((prev) => {
      const n = new Set(prev);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const toggleAll = () =>
    setSel((prev) => {
      const n = new Set(prev);
      visible.forEach((s) => (allShown ? n.delete(s.key) : n.add(s.key)));
      return n;
    });

  async function checkKey() {
    const k = key.trim();
    if (!k) return log("Paste the API key of the new account.", "warn");
    setChecking(true);
    try {
      const cols = (await paged<Collection>(k, "/collections")).filter((c) => !c.isDeleted);
      let canPrivate = true;
      try {
        await api(k, "GET", "/scenes?collectionId=private&limit=1&offset=0");
      } catch {
        canPrivate = false;
      }
      setChecked({ cols, canPrivate });
      setTarget(canPrivate ? "private" : cols[0]?.id || "");
      if (!canPrivate) setToPrivate(false);
      log(
        `Key OK · ${cols.length} collections${canPrivate ? " · private collection available" : " · workspace key: private scenes will go into a normal collection"}.`,
        "ok",
      );
    } catch (e) {
      setChecked(null);
      log(`Key check failed: ${(e as Error).message}`, "err");
    } finally {
      setChecking(false);
    }
  }

  async function run() {
    const k = key.trim();
    if (!k) return log("Paste the API key of the new account.", "warn");
    if (!chosen.length) return log("Select at least one scene.", "warn");
    if (mode === "one" && !target) return log("Check the key, then pick a collection.", "warn");
    const usePrivate = toPrivate && checked?.canPrivate !== false;
    setBusy(true);
    setLines([]);
    setProgress(0);
    try {
      const cols = (await paged<Collection>(k, "/collections")).filter((c) => !c.isDeleted);
      const byName = new Map(cols.map((c) => [c.name, c.id]));
      const fallback = (cols.find((c) => c.isDefault) || cols[0])?.id;
      const existing = new Set<string | undefined>();
      if (skipDup) {
        for (const s of await paged<{ metadata: SceneMeta }>(k, "/scenes")) existing.add(s.metadata.name);
        if (usePrivate) {
          try {
            for (const s of await paged<{ metadata: SceneMeta }>(k, "/scenes?collectionId=private")) existing.add(s.metadata.name);
          } catch {}
        }
      }

      const targetFor = async (s: Scene) => {
        if (s.isPrivate && usePrivate) return "private";
        if (mode === "one") return target;
        const name = s.isPrivate ? "Private (imported)" : s.collectionName || null;
        if (!name) return fallback;
        if (!byName.has(name)) {
          const c = await api<{ id: string }>(k, "POST", "/collections", { name });
          byName.set(name, c.id);
          log(`+ created collection "${name}"`);
        }
        return byName.get(name);
      };

      let ok = 0;
      let skipped = 0;
      let fail = 0;
      for (let i = 0; i < chosen.length; i++) {
        const s = chosen[i];
        setProgress(i / chosen.length);
        if (skipDup && existing.has(s.name)) {
          skipped++;
          log(`– skipped "${s.name}" (already there)`);
          continue;
        }
        try {
          const collectionId = await targetFor(s);
          if (!collectionId) throw new Error("No collection to put it in");
          const created = await api<{ metadata: { id: string } }>(k, "POST", "/scenes", { name: s.name, collectionId, pinned: s.pinned });
          const id = created.metadata.id;
          const d = s.doc;
          await api(k, "PUT", `/scenes/${encodeURIComponent(id)}/content`, {
            type: "excalidraw",
            version: d.version || 2,
            source: d.source || "https://plus.excalidraw.com",
            elements: d.elements || [],
            appState: d.appState || {},
            files: d.files || {},
          });
          let extra = "";
          if (restoreLinks && s.isPublic) {
            const r = await api<{ url?: string }>(k, "PUT", `/scenes/${encodeURIComponent(id)}/link-sharing`, {
              access: s.linkAccess === "edit" ? "edit" : "view",
            });
            if (r?.url) extra = "  → " + r.url;
          }
          ok++;
          log(`✓ ${s.name}${extra}`, "ok");
        } catch (e) {
          fail++;
          log(`✗ ${s.name}: ${(e as Error).message}`, "err");
        }
        await sleep(120);
      }
      setProgress(1);
      log(`\nDone: ${ok} imported, ${skipped} skipped, ${fail} failed. Open Excalidraw+ to see them.`, fail ? "warn" : "ok");
    } catch (e) {
      log(`Import stopped: ${(e as Error).message}`, "err");
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <Section step="01" title="Add your backup">
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setHover(true);
          }}
          onDragLeave={() => setHover(false)}
          onDrop={(e) => {
            e.preventDefault();
            setHover(false);
            loadFiles([...e.dataTransfer.files]);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            hover ? "border-primary bg-primary-soft/50" : "hover:border-foreground/25"
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-6 text-muted-foreground" aria-hidden>
            <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-sm font-medium">Drop your Sketchferry ZIP here</span>
          <span className="text-xs text-muted-foreground">or loose .excalidraw files · click to browse</span>
          <input
            ref={fileRef}
            type="file"
            accept=".zip,.excalidraw,.json"
            multiple
            hidden
            onChange={(e) => {
              loadFiles([...(e.target.files || [])]);
              e.target.value = "";
            }}
          />
        </div>
        {!scenes && <div className="mt-4"><Log lines={lines} /></div>}
      </Section>

      {scenes && (
        <>
          <Section
            step="02"
            title="Choose scenes"
            aside={
              <span className="text-xs text-muted-foreground">
                {chosen.length} of {scenes.length} selected · {chosen.filter((s) => s.isPrivate).length} private
              </span>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Segmented
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All" },
                  { value: "private", label: "Private" },
                  { value: "workspace", label: "Workspace" },
                  { value: "public", label: "Had public link" },
                ]}
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search…"
                className="surface h-9 min-w-0 flex-1 rounded-full px-4 text-sm outline-none focus:ring-3 focus:ring-primary/25 sm:max-w-56"
              />
            </div>
            <div className="max-h-[420px] overflow-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-muted text-left text-[11px] tracking-wide text-muted-foreground uppercase">
                  <tr>
                    <th className="w-10 px-3 py-2">
                      <input type="checkbox" checked={allShown} onChange={toggleAll} className="accent-[var(--primary)]" aria-label="Select all shown" />
                    </th>
                    <th className="px-3 py-2 font-medium">Scene</th>
                    <th className="hidden px-3 py-2 font-medium sm:table-cell">Old collection</th>
                    <th className="px-3 py-2 font-medium">Type</th>
                    <th className="hidden px-3 py-2 text-right font-medium md:table-cell">Elements</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((s) => (
                    <tr key={s.key} onClick={() => toggle(s.key)} className="cursor-pointer border-t transition-colors hover:bg-muted/50">
                      <td className="px-3 py-2">
                        <input type="checkbox" checked={sel.has(s.key)} onChange={() => toggle(s.key)} onClick={(e) => e.stopPropagation()} className="accent-[var(--primary)]" />
                      </td>
                      <td className="px-3 py-2 font-medium">{s.name}</td>
                      <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">{s.collectionName || "—"}</td>
                      <td className="px-3 py-2">
                        <span className="inline-flex flex-wrap gap-1">
                          {s.isPrivate ? <Badge tone="priv">Private</Badge> : <Badge tone="ws">Workspace</Badge>}
                          {s.isPublic && <Badge tone="pub">public</Badge>}
                        </span>
                      </td>
                      <td className="hidden px-3 py-2 text-right text-muted-foreground tabular-nums md:table-cell">{s.elements}</td>
                    </tr>
                  ))}
                  {!visible.length && (
                    <tr>
                      <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                        No scenes match.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Section>

          <Section step="03" title="Send to the new account">
            <KeyInput
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                setChecked(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && checkKey()}
              placeholder="API key of the NEW account (needs write access)"
              aria-label="API key of the new account"
              action={
                <Button variant="ghost" onClick={checkKey} disabled={checking}>
                  {checking ? "Checking…" : checked ? "✓ Key OK" : "Check key"}
                </Button>
              }
            />
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Check type="radio" name="dest" checked={mode === "same"} onChange={() => setMode("same")} label="Recreate the same collections" hint="Matched by name; missing ones are created." />
              <div className="flex flex-col gap-2">
                <Check type="radio" name="dest" checked={mode === "one"} onChange={() => setMode("one")} label="Put everything into one collection" hint={checked ? undefined : "Check the key first to list collections."} />
                {mode === "one" && checked && (
                  <select value={target} onChange={(e) => setTarget(e.target.value)} className="surface ml-6 h-9 rounded-full px-3 text-sm outline-none" aria-label="Target collection">
                    {checked.canPrivate && <option value="private">Private (only me)</option>}
                    {checked.cols.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <Check
                type="checkbox"
                checked={toPrivate && checked?.canPrivate !== false}
                disabled={checked?.canPrivate === false}
                onChange={(e) => setToPrivate(e.target.checked)}
                label="Private scenes → my private collection"
                hint="Needs a personal key."
              />
              <Check type="checkbox" checked={restoreLinks} onChange={(e) => setRestoreLinks(e.target.checked)} label="Turn public links back on" hint="They get new URLs, listed in the log." />
              <Check type="checkbox" checked={skipDup} onChange={(e) => setSkipDup(e.target.checked)} label="Skip scenes that already exist" hint="Same name in the new account." />
            </div>
            <div className="mt-5 flex flex-col gap-3">
              <Button onClick={run} disabled={busy || !chosen.length} className="self-start">
                {busy ? "Importing…" : `Import ${chosen.length} scene${chosen.length === 1 ? "" : "s"}`}
              </Button>
              {(busy || progress > 0) && <Progress value={progress} />}
              <Log lines={lines} />
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
