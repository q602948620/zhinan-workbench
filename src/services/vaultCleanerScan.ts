import { App, TFile, TFolder } from "obsidian";
import { findDuplicateAttachments } from "./vaultCleanerDupes";
import { classifyEmptyNote, computeVaultHealthScore, extractReferencedTargets, isAttachmentReferenced } from "./vaultCleanerLogic";
import { BrokenLinkItem, EmptyFolderItem, EmptyNoteItem, OrphanAttachmentItem, VaultCleanerReport } from "./vaultCleanerTypes";

function folderHasAnyFile(folder: TFolder): boolean {
  for (const child of folder.children) {
    if (child instanceof TFile) return true;
    if (child instanceof TFolder && folderHasAnyFile(child)) return true;
  }
  return false;
}

export async function scanVaultCleanerReport(app: App, customWallpaperUrl = ""): Promise<VaultCleanerReport> {
  const allFiles = app.vault.getFiles().filter((f) => !f.path.startsWith(".") && !f.path.includes("/."));
  let totalSize = 0;
  const refSet = new Set<string>();
  const refCounts = new Map<string, number>();
  const emptyNotes: EmptyNoteItem[] = [];
  const attachments: TFile[] = [];

  if (customWallpaperUrl) extractReferencedTargets(`![](${customWallpaperUrl})`).forEach((r) => refSet.add(r));
  for (const targets of Object.values(app.metadataCache.resolvedLinks || {})) {
    for (const targetPath of Object.keys(targets)) {
      refSet.add(targetPath.toLowerCase());
      const seg = targetPath.split("/").pop();
      if (seg) refSet.add(seg.toLowerCase());
      refCounts.set(targetPath, (refCounts.get(targetPath) || 0) + 1);
    }
  }
  for (const f of allFiles) {
    totalSize += f.stat.size;
    if (f.extension === "md" || f.extension === "canvas") {
      const content = await app.vault.cachedRead(f);
      extractReferencedTargets(content, f.extension === "canvas").forEach((r) => refSet.add(r));
      if (f.extension === "md") {
        const reason = classifyEmptyNote(f.basename, content);
        if (reason) emptyNotes.push({ path: f.path, name: f.name, reason, size: f.stat.size, mtime: f.stat.mtime });
      }
    } else if (f.extension !== "base") {
      attachments.push(f);
    }
  }
  const orphans: OrphanAttachmentItem[] = attachments
    .filter((f) => !isAttachmentReferenced(f.path, f.name, refSet))
    .map((f) => ({ path: f.path, name: f.name, size: f.stat.size, mtime: f.stat.mtime, ext: f.extension.toLowerCase() }))
    .sort((a, b) => b.size - a.size);
  const emptyFolders: EmptyFolderItem[] = app.vault.getAllLoadedFiles()
    .filter((f): f is TFolder => f instanceof TFolder && Boolean(f.path) && !f.path.startsWith(".") && !f.path.includes("/.") && !folderHasAnyFile(f))
    .map((f) => ({ path: f.path, depth: f.path.split("/").length }))
    .sort((a, b) => b.depth - a.depth || a.path.localeCompare(b.path));
  const brokenLinks: BrokenLinkItem[] = Object.entries(app.metadataCache.unresolvedLinks || {})
    .map(([src, map]) => ({ sourcePath: src, sourceName: src.split("/").pop() || src, targets: Object.keys(map) }))
    .filter((x) => x.targets.length > 0).sort((a, b) => b.targets.length - a.targets.length);
  const largeFiles = [...allFiles].sort((a, b) => b.stat.size - a.stat.size).slice(0, 20)
    .map((f) => ({ path: f.path, name: f.name, size: f.stat.size, ext: f.extension.toLowerCase() }));
  const duplicates = await findDuplicateAttachments(app, attachments, refCounts);
  const savableBytes = orphans.reduce((s, x) => s + x.size, 0) + duplicates.reduce((s, x) => s + x.savableBytes, 0);
  const healthScore = computeVaultHealthScore(orphans.length, emptyNotes.length, emptyFolders.length, duplicates.length, brokenLinks.length);
  return { scannedAt: Date.now(), totalFiles: allFiles.length, totalSize, healthScore, savableBytes, orphans, emptyNotes, emptyFolders, duplicates, brokenLinks, largeFiles };
}
