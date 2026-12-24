import { Notice, Platform } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { getParentPath, moveSiblingByAction, reorderSiblings } from "./customSortLogic";
import { applyCustomSortToDom, getGroupVisiblePaths, NAV_TITLE_SEL } from "./fileExplorerSort";
import { DropIntent, moveAbstractItemIntoFolder, resolveDropIntent } from "./fileExplorerDropIntent";

function asEl(target: EventTarget | null): HTMLElement | null {
  return target instanceof HTMLElement ? target : (target as Node | null)?.parentElement || null;
}
function isInsideNav(nav: HTMLElement | null, e: DragEvent): boolean {
  if (!nav) return false;
  if (asEl(e.target)?.closest(".nav-files-container") === nav) return true;
  const r = nav.getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
}

export function registerFileExplorerDragSort(plugin: ZhinanWorkbenchPlugin): void {
  if (Platform.isMobile) return;
  let dragPath = "", dragIsFolder = false, dragGroup: HTMLElement | null = null, navBox: HTMLElement | null = null;
  let activeEl: HTMLElement | null = null, pending: DropIntent | null = null;
  const clearMark = () => { activeEl?.removeClass("zn-drop-before", "zn-drop-after", "zn-drop-into"); activeEl = null; pending = null; };
  const resetAll = () => { clearMark(); dragPath = ""; dragIsFolder = false; dragGroup = null; navBox = null; };

  plugin.registerDomEvent(window, "dragstart", (e: DragEvent) => {
    if (plugin.settings.enableCustomSort === false) return;
    const t = asEl(e.target)?.closest<HTMLElement>(NAV_TITLE_SEL), p = t?.getAttribute("data-path") || "";
    if (!t || !p || p === "/") return;
    dragPath = p; dragIsFolder = t.hasClass("nav-folder-title");
    dragGroup = t.parentElement?.parentElement || null; navBox = t.closest<HTMLElement>(".nav-files-container");
  }, true);

  const onDrag = (e: DragEvent) => {
    if (!dragPath || !dragGroup || !navBox || plugin.settings.enableCustomSort === false || !isInsideNav(navBox, e)) { clearMark(); return; }
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    navBox.querySelectorAll(".is-being-dragged-over").forEach((n) => n.removeClass("is-being-dragged-over"));
    const rawTitle = asEl(e.target)?.closest<HTMLElement>(NAV_TITLE_SEL) || null;
    const intent = resolveDropIntent(dragPath, dragIsFolder, rawTitle, dragGroup, navBox, e.clientX, e.clientY);
    if (!intent) { clearMark(); return; }
    if (activeEl !== intent.markEl) clearMark();
    intent.markEl.toggleClass("zn-drop-before", intent.mode === "before");
    intent.markEl.toggleClass("zn-drop-after", intent.mode === "after");
    intent.markEl.toggleClass("zn-drop-into", intent.mode === "into");
    activeEl = intent.markEl; pending = intent;
  };

  plugin.registerDomEvent(window, "dragenter", onDrag, true);
  plugin.registerDomEvent(window, "dragover", onDrag, true);
  plugin.registerDomEvent(window, "dragleave", (e: DragEvent) => {
    if (dragPath && isInsideNav(navBox, e)) { e.stopPropagation(); e.stopImmediatePropagation(); }
  }, true);
  plugin.registerDomEvent(window, "drop", (e: DragEvent) => {
    if (!dragPath || !dragGroup || !isInsideNav(navBox, e)) { resetAll(); return; }
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    const src = dragPath, act = pending; resetAll();
    if (!act) return;
    if (act.mode === "into") { void moveAbstractItemIntoFolder(plugin, src, act.targetPath); return; }
    const grp = act.groupEl || dragGroup, parent = getParentPath(src);
    if (!grp) return;
    plugin.settings.customSortOrder[parent] = reorderSiblings(getGroupVisiblePaths(grp), plugin.settings.customSortOrder[parent], src, act.targetPath, act.mode);
    void plugin.saveSettings().then(() => applyCustomSortToDom(plugin));
  }, true);
  plugin.registerDomEvent(window, "dragend", resetAll, true);
}

export async function runSortActionForPath(plugin: ZhinanWorkbenchPlugin, itemPath: string, action: "top" | "up" | "down" | "reset"): Promise<void> {
  const parent = getParentPath(itemPath);
  if (action === "reset") { delete plugin.settings.customSortOrder[parent]; new Notice("已恢复当前目录默认排序"); }
  else {
    const g = Array.from(document.querySelectorAll<HTMLElement>(NAV_TITLE_SEL)).find((el) => el.getAttribute("data-path") === itemPath)?.parentElement?.parentElement;
    if (!g) return;
    plugin.settings.customSortOrder[parent] = moveSiblingByAction(getGroupVisiblePaths(g), plugin.settings.customSortOrder[parent], itemPath, action);
  }
  await plugin.saveSettings(); applyCustomSortToDom(plugin);
}
