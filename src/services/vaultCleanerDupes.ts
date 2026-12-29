import { App, TFile } from "obsidian";
import { rewriteAttachmentReferences } from "./vaultCleanerLogic";
import { DuplicateGroup } from "./vaultCleanerTypes";

const MAX_HASH_BYTES = 80 * 1024 * 1024;

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const hashBuf = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function findDuplicateAttachments(
  app: App, attachments: TFile[], refCounts: Map<string, number>
): Promise<DuplicateGroup[]> {
  const bySize = new Map<number, TFile[]>();
  for (const f of attachments) {
    if (f.stat.size <= 0 || f.stat.size > MAX_HASH_BYTES) continue;
    const list = bySize.get(f.stat.size) || [];
    list.push(f);
    bySize.set(f.stat.size, list);
  }
  const byHash = new Map<string, TFile[]>();
  for (const bucket of bySize.values()) {
    if (bucket.length < 2) continue;
    for (const f of bucket) {
      const hex = await sha256Hex(await app.vault.readBinary(f));
      const g = byHash.get(hex) || [];
      g.push(f);
      byHash.set(hex, g);
    }
  }
  const groups: DuplicateGroup[] = [];
  for (const [hash, list] of byHash.entries()) {
    if (list.length < 2) continue;
    list.sort((a, b) => (refCounts.get(b.path) || 0) - (refCounts.get(a.path) || 0) || a.path.length - b.path.length);
    const keep = list[0];
    const redundant = list.slice(1).map((f) => f.path);
    groups.push({ hash, size: keep.stat.size, keepPath: keep.path, keepName: keep.name, redundantPaths: redundant, savableBytes: keep.stat.size * redundant.length });
  }
  return groups.sort((a, b) => b.savableBytes - a.savableBytes);
}

export async function deduplicateGroupsSafely(
  app: App, groups: DuplicateGroup[]
): Promise<{ trashed: number; updatedNotes: number; savedBytes: number }> {
  const textFiles = app.vault.getFiles().filter((f) => f.extension === "md" || f.extension === "canvas");
  let updatedNotes = 0, trashed = 0, savedBytes = 0;
  for (const tf of textFiles) {
    let content = await app.vault.cachedRead(tf);
    let dirty = false;
    for (const g of groups) {
      for (const oldPath of g.redundantPaths) {
        const oldName = oldPath.split("/").pop() || oldPath;
        const r = rewriteAttachmentReferences(content, oldPath, oldName, g.keepPath, g.keepName);
        if (r.changed) { content = r.next; dirty = true; }
      }
    }
    if (dirty) { await app.vault.modify(tf, content); updatedNotes++; }
  }
  for (const g of groups) {
    for (const p of g.redundantPaths) {
      const af = app.vault.getAbstractFileByPath(p);
      if (af instanceof TFile) { await app.fileManager.trashFile(af); trashed++; savedBytes += g.size; }
    }
  }
  return { trashed, updatedNotes, savedBytes };
}
