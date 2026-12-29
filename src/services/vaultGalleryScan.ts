import { App, TFile } from "obsidian";
import { extractReferencedTargets } from "./vaultCleanerLogic";

const IMG_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "avif"]);
export type GalleryGroupMode = "noteFolder" | "storageFolder";

export interface GalleryImageEntry {
  path: string;
  name: string;
  src: string;
  size: number;
  mtime: number;
  storageFolder: string;
  noteFolders: string[];
  linkedNotes: Array<{ path: string; name: string }>;
}

export interface GalleryFolderBucket {
  folder: string;
  count: number;
}

export function getFolderLabel(filePath: string): string {
  const idx = filePath.lastIndexOf("/");
  return idx === -1 ? "根目录" : filePath.slice(0, idx);
}

export function buildFolderBuckets(
  items: GalleryImageEntry[], mode: GalleryGroupMode
): GalleryFolderBucket[] {
  const map = new Map<string, number>();
  for (const it of items) {
    const keys = mode === "storageFolder"
      ? [it.storageFolder]
      : (it.noteFolders.length ? it.noteFolders : ["未引用 / 仅存附件"]);
    for (const k of keys) map.set(k, (map.get(k) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([folder, count]) => ({ folder, count }))
    .sort((a, b) => (a.folder.startsWith("未引用") ? 1 : b.folder.startsWith("未引用") ? -1 : b.count - a.count || a.folder.localeCompare(b.folder)));
}

export function filterGalleryItems(
  items: GalleryImageEntry[], mode: GalleryGroupMode, folder: string, query: string
): GalleryImageEntry[] {
  const q = query.trim().toLowerCase();
  return items.filter((it) => {
    if (folder !== "__ALL__") {
      const keys = mode === "storageFolder" ? [it.storageFolder] : (it.noteFolders.length ? it.noteFolders : ["未引用 / 仅存附件"]);
      if (!keys.includes(folder)) return false;
    }
    if (!q) return true;
    return it.name.toLowerCase().includes(q) || it.path.toLowerCase().includes(q) ||
      it.noteFolders.some((f) => f.toLowerCase().includes(q)) || it.linkedNotes.some((n) => n.name.toLowerCase().includes(q));
  });
}

export async function scanVaultGalleryImages(app: App): Promise<GalleryImageEntry[]> {
  const all = app.vault.getFiles().filter((f) => !f.path.startsWith(".") && !f.path.includes("/."));
  const imgFiles = all.filter((f) => IMG_EXTS.has(f.extension.toLowerCase()));
  const byKey = new Map<string, TFile>();
  for (const f of imgFiles) { byKey.set(f.path.toLowerCase(), f); byKey.set(f.name.toLowerCase(), f); }
  const noteLinks = new Map<string, Map<string, string>>();
  const bind = (imgPath: string, notePath: string) => {
    let m = noteLinks.get(imgPath);
    if (!m) { m = new Map<string, string>(); noteLinks.set(imgPath, m); }
    m.set(notePath, notePath.split("/").pop()?.replace(/\.md$/i, "") || notePath);
  };
  for (const [srcNote, targets] of Object.entries(app.metadataCache.resolvedLinks || {})) {
    for (const target of Object.keys(targets)) {
      const hit = byKey.get(target.toLowerCase());
      if (hit) bind(hit.path, srcNote);
    }
  }
  for (const md of all.filter((f) => f.extension === "md")) {
    const refs = extractReferencedTargets(await app.vault.cachedRead(md), false);
    for (const r of refs) { const hit = byKey.get(r); if (hit) bind(hit.path, md.path); }
  }
  return imgFiles.sort((a, b) => b.stat.mtime - a.stat.mtime).map((f) => {
    const linked = Array.from((noteLinks.get(f.path) || new Map()).entries()).map(([path, name]) => ({ path, name }));
    const noteFolders = Array.from(new Set(linked.map((n) => getFolderLabel(n.path))));
    return {
      path: f.path, name: f.name, src: app.vault.getResourcePath(f),
      size: f.stat.size, mtime: f.stat.mtime, storageFolder: getFolderLabel(f.path), noteFolders, linkedNotes: linked,
    };
  });
}
