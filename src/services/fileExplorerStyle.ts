import type ZhinanWorkbenchPlugin from "../main";
import { FileItemStyle } from "../types";
import { isProActive } from "./license";
import { applyCustomSortToDom, clearCustomSortDom } from "./fileExplorerSort";

/**
 * 解析某个路径最终生效的样式：优先自身样式；若未设置且 Pro 开启，则向上查找启用了 applyToChildren 的父目录颜色
 */
export function resolveEffectiveItemStyle(
  path: string,
  allStyles: Record<string, FileItemStyle>,
  proActive: boolean
): FileItemStyle | null {
  const direct = allStyles[path];
  if (direct && (direct.icon || direct.textColor || direct.bgColor)) {
    return direct;
  }
  if (!proActive || !path.includes("/")) return null;

  const parts = path.split("/");
  for (let i = parts.length - 1; i >= 1; i--) {
    const parentPath = parts.slice(0, i).join("/");
    const parentStyle = allStyles[parentPath];
    if (parentStyle?.applyToChildren && (parentStyle.textColor || parentStyle.bgColor)) {
      return {
        textColor: parentStyle.textColor,
        bgColor: parentStyle.bgColor,
      };
    }
  }
  return null;
}

/**
 * 当用户重命名或移动笔记/文件夹时，自动将对应路径及子路径的样式配置迁移到新路径
 */
export function migrateItemStylesOnRename(
  allStyles: Record<string, FileItemStyle>,
  oldPath: string,
  newPath: string
): boolean {
  let changed = false;
  const oldPrefix = `${oldPath}/`;
  const nextEntries: Array<[string, FileItemStyle]> = [];

  for (const key of Object.keys(allStyles)) {
    if (key === oldPath) {
      nextEntries.push([newPath, allStyles[key]]);
      delete allStyles[key];
      changed = true;
    } else if (key.startsWith(oldPrefix)) {
      nextEntries.push([`${newPath}/${key.slice(oldPrefix.length)}`, allStyles[key]]);
      delete allStyles[key];
      changed = true;
    }
  }
  for (const [k, v] of nextEntries) {
    allStyles[k] = v;
  }
  return changed;
}

export class FileExplorerStyleController {
  private plugin: ZhinanWorkbenchPlugin;
  private observer: MutationObserver | null = null;
  private timer: number | null = null;
  private applying = false;

  constructor(plugin: ZhinanWorkbenchPlugin) {
    this.plugin = plugin;
  }

  mount(): void {
    this.scheduleApply();
    this.observer = new MutationObserver(() => {
      if (!this.applying) this.scheduleApply();
    });
    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  unmount(): void {
    this.observer?.disconnect();
    this.observer = null;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    this.clearAllDomStyles();
  }

  scheduleApply(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.applyStyles();
    }, 50);
  }

  applyStyles(): void {
    this.applying = true;
    try {
      const enabled = this.plugin.settings.enableFileStyles !== false;
      const styles = this.plugin.settings.itemStyles || {};
      const proActive = isProActive(this.plugin.settings);
      const nodes = document.querySelectorAll<HTMLElement>(
        ".nav-file-title[data-path], .nav-folder-title[data-path]"
      );

      nodes.forEach((el) => {
        const path = el.getAttribute("data-path");
        const style = enabled && path ? resolveEffectiveItemStyle(path, styles, proActive) : null;
        this.applySingleElement(el, style, proActive);
      });
      applyCustomSortToDom(this.plugin);
    } finally {
      this.applying = false;
    }
  }

  private applySingleElement(el: HTMLElement, style: FileItemStyle | null, proActive: boolean): void {
    const contentEl = el.querySelector<HTMLElement>(".nav-file-title-content, .nav-folder-title-content");
    const existingIcon = el.querySelector<HTMLElement>(":scope > .zn-nav-icon");

    if (!style) {
      existingIcon?.remove();
      el.removeClass("zn-styled-nav-item");
      el.style.removeProperty("--zn-item-color");
      el.style.removeProperty("--zn-item-bg");
      return;
    }

    if (style.icon && contentEl) {
      if (existingIcon) {
        if (existingIcon.textContent !== style.icon) existingIcon.textContent = style.icon;
      } else {
        const iconSpan = document.createElement("span");
        iconSpan.className = "zn-nav-icon";
        iconSpan.textContent = style.icon;
        contentEl.parentElement?.insertBefore(iconSpan, contentEl);
      }
    } else {
      existingIcon?.remove();
    }

    el.addClass("zn-styled-nav-item");
    if (style.textColor) el.style.setProperty("--zn-item-color", style.textColor);
    else el.style.removeProperty("--zn-item-color");

    if (style.bgColor && proActive) el.style.setProperty("--zn-item-bg", style.bgColor);
    else el.style.removeProperty("--zn-item-bg");
  }

  private clearAllDomStyles(): void {
    document.querySelectorAll<HTMLElement>(".zn-nav-icon").forEach((n) => n.remove());
    document.querySelectorAll<HTMLElement>(".zn-styled-nav-item").forEach((el) => {
      el.removeClass("zn-styled-nav-item");
      el.style.removeProperty("--zn-item-color");
      el.style.removeProperty("--zn-item-bg");
    });
    clearCustomSortDom();
  }
}
