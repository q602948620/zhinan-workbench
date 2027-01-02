import { MarkdownView, Notice } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";
import { TOOLBAR_ACTIONS } from "./toolbarActions";
import { computePinnedRect, computeSelectionRect } from "./toolbarPosition";

export class FloatingToolbarController {
  private plugin: ZhinanWorkbenchPlugin;
  private toolbarEl: HTMLElement | null = null;
  private pinBtn: HTMLButtonElement | null = null;
  private hideTimer: number | null = null;

  constructor(plugin: ZhinanWorkbenchPlugin) { this.plugin = plugin; }
  private isPinned(): boolean { return this.plugin.settings.pinFloatingToolbar !== false; }

  mount(): void {
    this.plugin.registerDomEvent(document, "mouseup", () => { if (!this.isPinned()) this.scheduleUpdate(); }, true);
    this.plugin.registerDomEvent(document, "keyup", (e) => {
      if (this.isPinned()) return;
      if (e.shiftKey || e.key.startsWith("Arrow")) this.scheduleUpdate();
      else if (e.key === "Escape") this.hide();
    }, true);
    this.plugin.registerDomEvent(document, "mousedown", (e) => {
      if (!this.isPinned() && this.toolbarEl && !this.toolbarEl.contains(e.target as Node)) this.hide();
    }, true);
    this.plugin.registerDomEvent(document, "scroll", () => { if (!this.isPinned()) this.hide(); }, true);
    this.plugin.registerDomEvent(window, "resize", () => this.scheduleUpdate());
    this.plugin.registerEvent(this.plugin.app.workspace.on("active-leaf-change", () => this.scheduleUpdate()));
    this.plugin.registerEvent(this.plugin.app.workspace.on("layout-change", () => this.scheduleUpdate()));
    this.plugin.app.workspace.onLayoutReady(() => this.scheduleUpdate());
  }

  unmount(): void {
    if (this.hideTimer !== null) window.clearTimeout(this.hideTimer);
    document.body.removeClass("zn-ft-pinned");
    this.toolbarEl?.remove(); this.toolbarEl = null; this.pinBtn = null;
  }

  refresh(): void { this.scheduleUpdate(); }

  private scheduleUpdate(): void {
    if (this.hideTimer !== null) window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.updatePosition(), 45);
  }

  private updatePosition(): void {
    const pinned = this.isPinned();
    const enabled = this.plugin.settings.enableFloatingToolbar !== false;
    const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
    const editable = Boolean(enabled && view && view.getMode() === "source");
    document.body.toggleClass("zn-ft-pinned", Boolean(editable && pinned));
    if (!editable || !view) { this.hide(); return; }
    this.ensureToolbar();
    if (!this.toolbarEl) return;
    this.toolbarEl.toggleClass("is-pinned", pinned);
    if (this.pinBtn) { this.pinBtn.setText(pinned ? "📌" : "🎈"); this.pinBtn.setAttr("title", pinned ? "已固定在顶部（点击切换为划词浮动）" : "划词浮动模式（点击固定到顶部）"); this.pinBtn.toggleClass("is-active", pinned); }
    this.toolbarEl.addClass("is-visible");
    const rect = pinned
      ? computePinnedRect(view, this.toolbarEl.offsetWidth)
      : computeSelectionRect(view, this.toolbarEl.offsetWidth, this.toolbarEl.offsetHeight);
    if (!rect) { this.hide(); return; }
    this.toolbarEl.style.setProperty("--zn-ft-left", `${rect.left}px`);
    this.toolbarEl.style.setProperty("--zn-ft-top", `${rect.top}px`);
    this.toolbarEl.style.setProperty("--zn-ft-maxw", `${rect.maxWidth}px`);
  }

  private ensureToolbar(): void {
    if (this.toolbarEl) return;
    const bar = document.body.createDiv({ cls: "zn-floating-toolbar" });
    bar.addEventListener("mousedown", (e) => e.preventDefault());
    for (const act of TOOLBAR_ACTIONS) {
      const btn = bar.createEl("button", { cls: `zn-ft-btn zn-ft-${act.id}`, attr: { title: act.title } });
      if (act.colorDot) btn.createSpan({ cls: "zn-ft-dot" }).style.setProperty("--zn-ft-dot", act.colorDot);
      btn.createSpan({ text: act.label });
      btn.addEventListener("click", (e) => {
        e.preventDefault(); e.stopPropagation();
        const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view) return;
        if (act.proOnly && !isProActive(this.plugin.settings)) { new Notice("快捷彩色重点文字为 Pro 专业版功能，激活 Pro 即可解锁！"); return; }
        act.run(this.plugin, view, e);
        if (!this.isPinned()) this.hide();
      });
      if (act.dividerAfter) bar.createSpan({ cls: "zn-ft-sep" });
    }
    bar.createSpan({ cls: "zn-ft-sep" });
    this.pinBtn = bar.createEl("button", { cls: "zn-ft-btn zn-ft-pin", text: "📌" });
    this.pinBtn.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      void (async () => {
        this.plugin.settings.pinFloatingToolbar = !this.isPinned();
        await this.plugin.saveSettings();
        new Notice(this.isPinned() ? "📌 格式工具栏已固定在编辑区顶部" : "🎈 格式工具栏已切换为划词浮动模式");
        this.updatePosition();
      })();
    });
    this.toolbarEl = bar;
  }

  hide(): void { this.toolbarEl?.removeClass("is-visible"); }
}
