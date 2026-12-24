import { App, TFile, TFolder, normalizePath } from "obsidian";
import { WizardArtifactsRecord } from "../types";

export function computeContentHash(text: string): string {
  let hash = 2166136261;
  const normalized = text.replace(/\r\n/g, "\n").trim();
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function joinSandboxPath(root: string, relativePath: string): string {
  const cleanRoot = normalizePath(root || "").trim();
  const cleanRel = normalizePath(relativePath);
  if (!cleanRoot || cleanRoot === "/" || cleanRoot === ".") {
    return cleanRel;
  }
  return normalizePath(`${cleanRoot}/${cleanRel}`);
}

export function recordArtifact(
  record: WizardArtifactsRecord | undefined,
  folders: string[],
  files: Array<{ path: string; content: string }>
): void {
  if (!record) return;
  for (const f of folders) {
    if (!record.folders.includes(f)) record.folders.push(f);
  }
  for (const item of files) {
    if (!record.files.some((x) => x.path === item.path)) {
      record.files.push({ path: item.path, contentHash: computeContentHash(item.content) });
    }
  }
}

export interface CleanupSummary {
  deletedFiles: string[];
  keptModifiedFiles: string[];
  deletedFolders: string[];
  keptNonEmptyFolders: string[];
}

/**
 * 安全后悔药：只删除哈希未变化的示例文件与完全为空的插件创建目录，绝不误删用户任何内容
 */
export async function cleanupWizardArtifacts(
  app: App,
  record: WizardArtifactsRecord
): Promise<CleanupSummary> {
  const summary: CleanupSummary = {
    deletedFiles: [],
    keptModifiedFiles: [],
    deletedFolders: [],
    keptNonEmptyFolders: [],
  };

  for (const entry of [...record.files]) {
    const f = app.vault.getAbstractFileByPath(entry.path);
    if (!(f instanceof TFile)) continue;
    const current = await app.vault.read(f);
    if (computeContentHash(current) === entry.contentHash) {
      await app.fileManager.trashFile(f);
      summary.deletedFiles.push(entry.path);
    } else {
      summary.keptModifiedFiles.push(entry.path);
    }
  }

  // 按目录层级从深到浅尝试删除，仅删除完全为空的目录
  const sortedFolders = [...record.folders].sort((a, b) => b.split("/").length - a.split("/").length);
  for (const folderPath of sortedFolders) {
    const folder = app.vault.getAbstractFileByPath(folderPath);
    if (!(folder instanceof TFolder)) continue;
    if (folder.children.length === 0) {
      await app.fileManager.trashFile(folder);
      summary.deletedFolders.push(folderPath);
    } else {
      summary.keptNonEmptyFolders.push(folderPath);
    }
  }

  record.files = record.files.filter((x) => summary.keptModifiedFiles.includes(x.path));
  record.folders = record.folders.filter((p) => summary.keptNonEmptyFolders.includes(p));
  return summary;
}
