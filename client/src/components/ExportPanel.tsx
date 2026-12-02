"use client";

import { useMemo, useState } from "react";
import { api, ApiError, Collection, isPublic, linkAccess, paged, safeName, SceneMeta, sleep } from "@/lib/api";
import { download, enc, makeZip, ZipFile } from "@/lib/zip";
import { Badge, Button, Check, KeyInput, Log, LogLine, Progress, Section, Segmented } from "./ui";

export type Filter = "all" | "private" | "workspace" | "public";
type Scene = {
  id: string;
  name: string;
  collection: string;
  isPrivate: boolean;
  isPublic: boolean;
  linkAccess: string;
  pinned: boolean;
  updated?: string;
};
type SceneContent = { version?: number; source?: string; elements?: { isDeleted?: boolean }[]; appState?: Record<string, unknown>; files?: Record<string, unknown> };

export const matchFilter = (f: Filter, s: { isPrivate: boolean; isPublic: boolean }) =>
  f === "all" || (f === "private" && s.isPrivate) || (f === "workspace" && !s.isPrivate) || (f === "public" && s.isPublic);

type ExcalidrawLib = {
  exportToSvg: (o: object) => Promise<SVGSVGElement>;
  exportToBlob: (o: object) => Promise<Blob>;
};
let libPromise: Promise<ExcalidrawLib> | null = null;
function imageLib() {
  if (!libPromise) {
    (window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = "https://esm.sh/@excalidraw/excalidraw@0.18.0/dist/prod/";
    const url = "https://esm.sh/@excalidraw/excalidraw@0.18.0?bundle";
    libPromise = import(/* webpackIgnore: true */ url) as Promise<ExcalidrawLib>;
    libPromise.catch(() => (libPromise = null));
  }
  return libPromise;
}

export function ExportPanel() {
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [scenes, setScenes] = useState<Scene[] | null>(null);
  const [collections, setCollections] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [coll, setColl] = useState("");
  const [fmt, setFmt] = useState({ json: true, svg: false, png: false });
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lines, setLines] = useState<LogLine[]>([]);
  const log = (msg: string, tone?: LogLine["tone"]) => setLines((l) => [...l, { msg, tone }]);

  async function load() {
    const k = key.trim();
    if (!k) return setLines([{ msg: "Paste the API key of the account you're exporting from.", tone: "warn" }]);
    setLoading(true);
    setLines([]);
    try {
      const cols = await paged<Collection>(k, "/collections");
      const names: Record<string, string> = { private: "Private" };
      cols.filter((c) => !c.isDeleted).forEach((c) => (names[c.id] = c.name || "Untitled collection"));

      const byId = new Map<string, SceneMeta>();
      for (const s of await paged<{ metadata: SceneMeta }>(k, "/scenes")) byId.set(s.metadata.id, s.metadata);
      try {
        for (const s of await paged<{ metadata: SceneMeta }>(k, "/scenes?collectionId=private")) byId.set(s.metadata.id, s.metadata);
      } catch {
        log("This is a workspace key, so private scenes aren't visible. Use a personal key to include them.", "warn");
      }

      const list: Scene[] = [...byId.values()]
        .filter((m) => !m.isDeleted)
        .map((m) => ({
          id: m.id,
          name: m.name || "Untitled",
          collection: m.collection || (m.isPrivate ? "private" : ""),
          isPrivate: !!m.isPrivate || m.collection === "private",
          isPublic: isPublic(m),
          linkAccess: linkAccess(m),
          pinned: !!m.pinned,
          updated: m.updated,
        }))
        .sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
      setCollections(names);
      setScenes(list);
      setSel(new Set(list.map((s) => s.id)));
      setColl("");
      log(`Found ${list.length} scenes in ${Object.keys(names).length - 1} collections.`, "ok");
    } catch (e) {
      const err = e as ApiError;
      log(`Couldn't load scenes: ${err.message}${err.status === 401 ? " (check the API key)" : ""}`, "err");
    } finally {
      setLoading(false);
    }
  }

  const visible = useMemo(() => {
    const ql = q.toLowerCase();
    return (scenes || []).filter((s) => matchFilter(filter, s) && (!ql || s.name.toLowerCase().includes(ql)) && (!coll || s.collection === coll));
  }, [scenes, filter, q, coll]);
  const chosen = (scenes || []).filter((s) => sel.has(s.id));
  const allShown = visible.length > 0 && visible.every((s) => sel.has(s.id));
  const usedCollections = Object.entries(collections).filter(([id]) => (scenes || []).some((s) => s.collection === id));

  const toggle = (id: string) =>
    setSel((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAll = () =>
    setSel((prev) => {
      const n = new Set(prev);
      visible.forEach((s) => (allShown ? n.delete(s.id) : n.add(s.id)));
      return n;
    });

  async function run() {
    const k = key.trim();
    if (!chosen.length) return log("Select at least one scene.", "warn");
    setBusy(true);
    setLines([]);
    setProgress(0);

    let lib: ExcalidrawLib | null = null;
    if (fmt.svg || fmt.png) {
      try {
        log("Loading the Excalidraw image renderer…");
        lib = await imageLib();
      } catch (e) {
        log(`Couldn't load the image renderer, so SVG/PNG will be skipped: ${(e as Error).message}`, "warn");
      }
    }

    const files: ZipFile[] = [];
    const manifest: object[] = [];
    const combined: object[] = [];
    const usedPaths = new Set<string>();
    let ok = 0;
    let fail = 0;
    for (let i = 0; i < chosen.length; i++) {
      const s = chosen[i];
      setProgress(i / chosen.length);
      try {
        const content = await api<SceneContent>(k, "GET", `/scenes/${encodeURIComponent(s.id)}/content`);
        const folder = s.isPrivate ? "Private" : safeName(collections[s.collection] || "Workspace");
        let base = `scenes/${folder}/${safeName(s.name)}`;
        if (usedPaths.has(base)) base += "_" + s.id.slice(0, 6);
        usedPaths.add(base);

        const doc = {
          type: "excalidraw",
          version: content.version || 2,
          source: content.source || "https://plus.excalidraw.com",
          elements: content.elements || [],
          appState: content.appState || {},
          files: content.files || {},
        };
        files.push({ name: base + ".excalidraw", data: enc.encode(JSON.stringify(doc, null, 2)) });
        if (fmt.json) combined.push({ ...s, collectionName: collections[s.collection] || null, content: doc });

        if (lib) {
          const live = doc.elements.filter((e) => !e.isDeleted);
          const appState = { ...doc.appState, exportBackground: true, viewBackgroundColor: doc.appState.viewBackgroundColor || "#ffffff" };
          try {
            if (fmt.svg) {
              const svg = await lib.exportToSvg({ elements: live, appState, files: doc.files });
              files.push({ name: base + ".svg", data: enc.encode(svg.outerHTML) });
            }
            if (fmt.png) {
              const blob = await lib.exportToBlob({ elements: live, appState, files: doc.files, mimeType: "image/png", exportPadding: 20 });
              files.push({ name: base + ".png", data: new Uint8Array(await blob.arrayBuffer()) });
            }
          } catch (e) {
            log(`  image export failed for "${s.name}": ${(e as Error).message}`, "warn");
          }
        }

        manifest.push({
          id: s.id,
          name: s.name,
          file: base + ".excalidraw",
          collectionId: s.collection,
          collectionName: s.isPrivate ? "Private" : collections[s.collection] || null,
          isPrivate: s.isPrivate,
          isPublic: s.isPublic,
          linkAccess: s.linkAccess,
          pinned: s.pinned,
          updated: s.updated,
          elements: doc.elements.filter((e) => !e.isDeleted).length,
        });
        ok++;
        log(`✓ ${s.name}`, "ok");
      } catch (e) {
        fail++;
        log(`✗ ${s.name}: ${(e as Error).message}`, "err");
      }
      await sleep(60); // stay well under the API's 600 requests/minute
    }

    files.unshift({
      name: "manifest.json",
      data: enc.encode(JSON.stringify({ tool: "sketchferry", exportedAt: new Date().toISOString(), scenes: manifest }, null, 2)),
    });
    if (fmt.json) files.push({ name: "backup.json", data: enc.encode(JSON.stringify(combined)) });
    files.push({
      name: "README.txt",
      data: enc.encode(
        "Excalidraw+ backup made with Sketchferry\n\n" +
          "- scenes/<collection>/*.excalidraw : open on excalidraw.com or drag into Excalidraw+ to view & edit\n" +
          "- manifest.json : scene list with private/public info (used by Sketchferry's Import)\n" +
          "- backup.json   : everything in one file (optional)\n",
      ),
    });

    if (ok) download(makeZip(files), `sketchferry-backup-${new Date().toISOString().slice(0, 10)}.zip`);
    setProgress(1);
    log(`\nDone: ${ok} exported${fail ? `, ${fail} failed` : ""}.${ok ? " ZIP downloaded." : ""}`, fail ? "warn" : "ok");
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <Section step="01" title="Connect the account you're leaving">
        <KeyInput
          value={key}
          onChange={(e) => setKey(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()}
          placeholder="Paste API key (Workspace settings → API keys)"
          aria-label="API key of the old account"
          action={
            <Button onClick={load} disabled={loading}>
              {loading ? "Loading…" : "Load scenes"}
            </Button>
          }
        />
        <p className="mt-2.5 px-1 text-xs text-muted-foreground">
          Use a <b className="font-medium text-foreground">personal</b> key to include private scenes. The key stays in this tab and is never saved.
        </p>
        {!scenes && <div className="mt-4"><Log lines={lines} /></div>}
      </Section>

      {scenes && (
        <>
          <Section
            step="02"
            title="Choose scenes"
            aside={
              <span className="text-xs text-muted-foreground">
                {chosen.length} of {scenes.length} selected · {chosen.filter((s) => s.isPrivate).length} private ·{" "}
                {chosen.filter((s) => s.isPublic).length} public link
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
                  { value: "public", label: "Public link" },
                ]}
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search…"
                className="surface h-9 min-w-0 flex-1 rounded-full px-4 text-sm outline-none focus:ring-3 focus:ring-primary/25 sm:max-w-56"
              />
              <select
                value={coll}
                onChange={(e) => setColl(e.target.value)}
                className="surface h-9 rounded-full px-3 text-sm outline-none"
                aria-label="Collection"
              >
                <option value="">All collections</option>
                {usedCollections.map(([id, n]) => (
                  <option key={id} value={id}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div className="max-h-[420px] overflow-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-muted text-left text-[11px] tracking-wide text-muted-foreground uppercase">
                  <tr>
                    <th className="w-10 px-3 py-2">
                      <input type="checkbox" checked={allShown} onChange={toggleAll} className="accent-[var(--primary)]" aria-label="Select all shown" />
                    </th>
                    <th className="px-3 py-2 font-medium">Scene</th>
                    <th className="hidden px-3 py-2 font-medium sm:table-cell">Collection</th>
                    <th className="px-3 py-2 font-medium">Type</th>
                    <th className="hidden px-3 py-2 font-medium md:table-cell">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((s) => (
                    <tr key={s.id} onClick={() => toggle(s.id)} className="cursor-pointer border-t transition-colors hover:bg-muted/50">
                      <td className="px-3 py-2">
                        <input type="checkbox" checked={sel.has(s.id)} onChange={() => toggle(s.id)} onClick={(e) => e.stopPropagation()} className="accent-[var(--primary)]" />
                      </td>
                      <td className="px-3 py-2 font-medium">
                        {s.name}
                        {s.pinned && <span className="ml-1.5 text-xs text-muted-foreground">pinned</span>}
                      </td>
                      <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">{collections[s.collection] || "—"}</td>
                      <td className="px-3 py-2">
                        <span className="inline-flex flex-wrap gap-1">
                          {s.isPrivate ? <Badge tone="priv">Private</Badge> : <Badge tone="ws">Workspace</Badge>}
                          {s.isPublic && <Badge tone="pub">{s.linkAccess}</Badge>}
                        </span>
                      </td>
                      <td className="hidden px-3 py-2 whitespace-nowrap text-muted-foreground md:table-cell">
                        {s.updated ? new Date(s.updated).toLocaleDateString() : ""}
                      </td>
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

          <Section step="03" title="Download">
            <div className="grid gap-3 sm:grid-cols-2">
              <Check type="checkbox" checked disabled label=".excalidraw files" hint="Needed for import. Open on excalidraw.com too." />
              <Check type="checkbox" checked={fmt.json} onChange={(e) => setFmt({ ...fmt, json: e.target.checked })} label="Combined backup.json" hint="Every scene in one file." />
              <Check type="checkbox" checked={fmt.svg} onChange={(e) => setFmt({ ...fmt, svg: e.target.checked })} label="SVG image of each scene" hint="Rendered in your browser." />
              <Check type="checkbox" checked={fmt.png} onChange={(e) => setFmt({ ...fmt, png: e.target.checked })} label="PNG image of each scene" hint="Rendered in your browser." />
            </div>
            <div className="mt-5 flex flex-col gap-3">
              <Button onClick={run} disabled={busy || !chosen.length} className="self-start">
                {busy ? "Exporting…" : `Download ${chosen.length} scene${chosen.length === 1 ? "" : "s"} as ZIP`}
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
