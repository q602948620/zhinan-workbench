import { App, TFile, TFolder } from "obsidian";

export async function trashPathsSafely(
  app: App, paths: string[]
): Promise<{ count: number; freedBytes: number }> {
  const sorted = [...new Set(paths)].sort((a, b) => b.split("/").length - a.split("/").length);
  let count = 0;
  let freedBytes = 0;
  for (const p of sorted) {
    const af = app.vault.getAbstractFileByPath(p);
    if (!af) continue;
    if (af instanceof TFile) {
      freedBytes += af.stat.size;
      await app.fileManager.trashFile(af);
      count++;
    } else if (af instanceof TFolder && af.children.length === 0) {
      await app.fileManager.trashFile(af);
      count++;
    }
  }
  return { count, freedBytes };
}

export async function openFileByPath(app: App, filePath: string): Promise<void> {
  const af = app.vault.getAbstractFileByPath(filePath);
  if (af instanceof TFile) {
    await app.workspace.getLeaf(false).openFile(af);
  }
}
