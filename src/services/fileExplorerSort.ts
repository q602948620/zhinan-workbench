import type ZhinanWorkbenchPlugin from "../main";
import { getParentPath } from "./customSortLogic";

export const NAV_TITLE_SEL =
  ".nav-files-container .nav-folder-title[data-path], .nav-files-container .nav-file-title[data-path]";

export function getGroupVisiblePaths(groupEl: HTMLElement): string[] {
  const rows: Array<{ path: string; order: number; domIdx: number }> = [];
  Array.from(groupEl.children).forEach((child, domIdx) => {
    const el = child as HTMLElement;
    const title = el.querySelector<HTMLElement>(":scope > [data-path]");
    const p = title?.getAttribute("data-path");
    if (!p || p === "/") return;
    const ord = el.style.order !== "" ? Number(el.style.order) : 100000 + domIdx;
    rows.push({ path: p, order: Number.isFinite(ord) ? ord : 100000 + domIdx, domIdx });
  });
  rows.sort((a, b) => a.order - b.order || a.domIdx - b.domIdx);
  return rows.map((r) => r.path);
}

export function clearCustomSortDom(): void {
  document.querySelectorAll<HTMLElement>(".zn-sorted-group").forEach((g) => {
    g.removeClass("zn-sorted-group");
    Array.from(g.children).forEach((c) => (c as HTMLElement).style.removeProperty("order"));
  });
}

export function applyCustomSortToDom(plugin: ZhinanWorkbenchPlugin): void {
  if (plugin.settings.enableCustomSort === false) {
    clearCustomSortDom();
    return;
  }
  const orderMap = plugin.settings.customSortOrder || {};
  const groups = new Map<HTMLElement, { parentPath: string; items: Array<{ el: HTMLElement; path: string }> }>();
  document.querySelectorAll<HTMLElement>(NAV_TITLE_SEL).forEach((titleEl) => {
    const path = titleEl.getAttribute("data-path");
    if (!path || path === "/") return;
    const itemEl = titleEl.parentElement;
    const groupEl = itemEl?.parentElement;
    if (!itemEl || !groupEl) return;
    const entry = groups.get(groupEl) || { parentPath: getParentPath(path), items: [] };
    entry.items.push({ el: itemEl, path });
    groups.set(groupEl, entry);
  });

  groups.forEach(({ parentPath, items }, groupEl) => {
    const saved = orderMap[parentPath];
    if (!saved || saved.length === 0) {
      groupEl.removeClass("zn-sorted-group");
      items.forEach(({ el }) => el.style.removeProperty("order"));
      return;
    }
    groupEl.addClass("zn-sorted-group");
    const rankMap = new Map(saved.map((p, idx) => [p, idx]));
    items.forEach(({ el, path }, domIdx) => {
      el.style.order = String(rankMap.has(path) ? rankMap.get(path)! : 100000 + domIdx);
    });
  });
}

export function pickSiblingDropTarget(
  groupEl: HTMLElement, dragPath: string, clientY: number
): { targetPath: string; pos: "before" | "after"; itemEl: HTMLElement } | null {
  const list: Array<{ path: string; itemEl: HTMLElement; rect: DOMRect }> = [];
  Array.from(groupEl.children).forEach((child) => {
    const itemEl = child as HTMLElement;
    const p = itemEl.querySelector<HTMLElement>(":scope > [data-path]")?.getAttribute("data-path");
    if (!p || p === "/" || p === dragPath) return;
    const rect = itemEl.getBoundingClientRect();
    if (rect.height > 0) list.push({ path: p, itemEl, rect });
  });
  if (list.length === 0) return null;
  list.sort((a, b) => a.rect.top - b.rect.top);
  for (const c of list) {
    if (clientY < c.rect.top + c.rect.height / 2) return { targetPath: c.path, pos: "before", itemEl: c.itemEl };
    if (clientY <= c.rect.bottom) return { targetPath: c.path, pos: "after", itemEl: c.itemEl };
  }
  const last = list[list.length - 1];
  return { targetPath: last.path, pos: "after", itemEl: last.itemEl };
}
