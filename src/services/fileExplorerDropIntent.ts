import { Notice, normalizePath } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { getParentPath, resolveSiblingPath } from "./customSortLogic";
import { NAV_TITLE_SEL, pickSiblingDropTarget } from "./fileExplorerSort";

export interface DropIntent {
  mode: "before" | "after" | "into";
  targetPath: string;
  markEl: HTMLElement;
  groupEl?: HTMLElement;
}

function findTitleByPath(path: string): HTMLElement | null {
  return Array.from(document.querySelectorAll<HTMLElement>(NAV_TITLE_SEL)).find((el) => el.getAttribute("data-path") === path) || null;
}

export function resolveDropIntent(
  dragPath: string, dragIsFolder: boolean, rawTitle: HTMLElement | null,
  dragGroup: HTMLElement, navBox: HTMLElement, clientX: number, clientY: number
): DropIntent | null {
  const dragParent = getParentPath(dragPath);
  if (!rawTitle) {
    if (dragParent !== "") return { mode: "into", targetPath: "", markEl: navBox };
    const hit = pickSiblingDropTarget(dragGroup, dragPath, clientY);
    return hit ? { mode: hit.pos, targetPath: hit.targetPath, markEl: hit.itemEl, groupEl: dragGroup } : null;
  }
  const rawPath = rawTitle.getAttribute("data-path") || "";
  if (!rawPath || rawPath === "/" || rawPath === dragPath || rawPath.startsWith(`${dragPath}/`)) return null;
  const targetIsFolder = rawTitle.hasClass("nav-folder-title"), rawParent = getParentPath(rawPath);
  if (rawParent === dragParent) {
    const itemEl = rawTitle.parentElement, groupEl = itemEl?.parentElement || undefined;
    if (!itemEl || !groupEl) return null;
    const r = rawTitle.getBoundingClientRect();
    const xRatio = (clientX - r.left) / Math.max(r.width, 1);
    const yRatio = (clientY - r.top) / Math.max(r.height, 1);
    if (targetIsFolder && xRatio >= 0.55) return { mode: "into", targetPath: rawPath, markEl: rawTitle };
    return { mode: yRatio < 0.5 ? "before" : "after", targetPath: rawPath, markEl: itemEl, groupEl };
  }
  if (targetIsFolder) return { mode: "into", targetPath: rawPath, markEl: rawTitle };
  if (dragIsFolder) {
    const sib = resolveSiblingPath(rawPath, dragParent);
    const sibItem = sib && sib !== dragPath ? findTitleByPath(sib)?.parentElement : null;
    if (sib && sibItem?.parentElement) {
      const r = sibItem.getBoundingClientRect();
      return { mode: clientY < r.top + r.height / 2 ? "before" : "after", targetPath: sib, markEl: sibItem, groupEl: sibItem.parentElement };
    }
  }
  return { mode: "into", targetPath: rawParent, markEl: (rawParent ? findTitleByPath(rawParent) : null) || navBox };
}

export async function moveAbstractItemIntoFolder(plugin: ZhinanWorkbenchPlugin, srcPath: string, destFolder: string): Promise<void> {
  if (getParentPath(srcPath) === destFolder) return;
  const file = plugin.app.vault.getAbstractFileByPath(srcPath);
  if (!file) return;
  try {
    await plugin.app.fileManager.renameFile(file, normalizePath(destFolder ? `${destFolder}/${file.name}` : file.name));
    new Notice(destFolder ? `已移入「${destFolder.split("/").pop()}」` : "已移至仓库根目录", 2500);
  } catch (err) { new Notice(`移动失败：${err instanceof Error ? err.message : "目标已存在同名文件"}`, 4000); }
}
