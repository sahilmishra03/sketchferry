import { API_URL } from "./site";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Calls the Excalidraw+ API through the app's /api proxy route. The key is only kept
// in memory for the length of the call; it's never saved anywhere.
export async function api<T = unknown>(key: string, method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + "/api" + path, {
      method,
      headers: { "x-excalidraw-key": key, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Can't reach the Sketchferry API. Check your internet connection and try again.", 0);
  }
  if (res.status === 413) {
    throw new ApiError(
      "This scene is too big for the hosted version (4.5 MB limit, usually from large pasted images). Run Sketchferry locally to move it.",
      413,
    );
  }
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const m = data && typeof data === "object" && "message" in data ? String((data as { message: unknown }).message) : "";
    const msg = m || `HTTP ${res.status}`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

type Page<T> = { data?: T[]; hasNextPage?: boolean };

export async function paged<T>(key: string, path: string): Promise<T[]> {
  const out: T[] = [];
  const sep = path.includes("?") ? "&" : "?";
  for (let offset = 0; ; offset += 100) {
    const page = await api<Page<T>>(key, "GET", `${path}${sep}limit=100&offset=${offset}`);
    out.push(...(page.data || []));
    if (!page.hasNextPage || !(page.data || []).length) break;
  }
  return out;
}

export type SceneMeta = {
  id: string;
  name?: string;
  collection?: string;
  isPrivate?: boolean;
  isDeleted?: boolean;
  pinned?: boolean;
  updated?: string;
  totalElements?: number;
  linkSharing?: unknown;
};
export type Collection = { id: string; name?: string; isDeleted?: boolean; isDefault?: boolean };

export const isPublic = (m: SceneMeta) => {
  const v = m.linkSharing as string | { access?: string; enabled?: boolean } | boolean | undefined;
  if (!v) return false;
  if (typeof v === "string") return v !== "none";
  if (typeof v === "object") return (!!v.access && v.access !== "none") || !!v.enabled;
  return !!v;
};
export const linkAccess = (m: SceneMeta): string => {
  const v = m.linkSharing as string | { access?: string } | undefined;
  return (typeof v === "string" ? v : v?.access) || (isPublic(m) ? "view" : "none");
};

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const safeName = (s: string) =>
  String(s || "Untitled")
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
    .trim()
    .slice(0, 80) || "Untitled";
