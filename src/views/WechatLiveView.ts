import { ItemView, MarkdownView, Notice, Platform, TFile, WorkspaceLeaf } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { copyImageElementToClipboard } from "../services/imageViewerOverlay";
import { renderDoocsWechatHtml } from "../services/wechatPresetRender";
import { DEFAULT_WECHAT_STYLE, WechatStyleConfig } from "../services/wechatPresetTypes";
import { renderWechatLiveControls } from "./WechatLiveControls";

export const VIEW_TYPE_ZHINAN_WECHAT_LIVE = "zhinan-wechat-live-view";

export class ZhinanWechatLiveView extends ItemView {
  private plugin: ZhinanWorkbenchPlugin;
  private activeFile: TFile | null = null;
  private liveContent = "";
  private drawerOpen = false;
  private timer: number | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: ZhinanWorkbenchPlugin) { super(leaf); this.plugin = plugin; }
  getViewType(): string { return VIEW_TYPE_ZHINAN_WECHAT_LIVE; }
  getDisplayText(): string { return "公众号排版"; }
  getIcon(): string { return "send"; }

  async onOpen(): Promise<void> {
    this.registerEvent(this.app.workspace.on("file-open", (file) => {
      if (file instanceof TFile && file.extension === "md") { void this.syncFile(file); }
    }));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => { void this.syncActiveFile(); }));
    this.registerEvent(this.app.workspace.on("editor-change", (editor, info) => {
      if (info.file instanceof TFile && info.file.extension === "md") {
        this.activeFile = info.file; this.liveContent = editor.getValue(); this.scheduleRender();
      }
    }));
    this.registerEvent(this.app.vault.on("modify", (f) => {
      if (f instanceof TFile && this.activeFile && f.path === this.activeFile.path) { void this.syncFile(f); }
    }));
    await this.syncActiveFile();
  }

  onClose(): Promise<void> {
    if (this.timer !== null) { window.clearTimeout(this.timer); this.timer = null; }
    this.contentEl.empty(); return Promise.resolve();
  }

  private getStyle(): WechatStyleConfig { return { ...DEFAULT_WECHAT_STYLE, ...(this.plugin.settings.wechatLiveStyle || {}) }; }
  private scheduleRender(): void { if (this.timer !== null) window.clearTimeout(this.timer); this.timer = window.setTimeout(() => { this.timer = null; this.render(); }, 180); }

  async syncFile(file: TFile): Promise<void> {
    this.activeFile = file;
    const mdView = this.app.workspace.getActiveViewOfType(MarkdownView);
    this.liveContent = mdView?.file?.path === file.path ? mdView.editor.getValue() : await this.app.vault.read(file);
    this.render();
  }

  async syncActiveFile(): Promise<void> {
    const active = this.app.workspace.getActiveFile();
    const f = (active && active.extension === "md" ? active : null) ?? this.activeFile ?? this.app.vault.getMarkdownFiles().sort((a, b) => b.stat.mtime - a.stat.mtime)[0] ?? null;
    if (!f) { this.render(); return; }
    await this.syncFile(f);
  }

  private resolveImg = (target: string): string | null => {
    let clean = target.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
    try { clean = decodeURIComponent(clean); } catch { /* keep raw */ }
    const dest = this.app.metadataCache.getFirstLinkpathDest(clean, this.activeFile?.path || "");
    if (dest instanceof TFile) return this.app.vault.getResourcePath(dest);
    const direct = this.app.vault.getAbstractFileByPath(clean);
    if (direct instanceof TFile) return this.app.vault.getResourcePath(direct);
    const base = (clean.split("/").pop() || clean).toLowerCase();
    const hit = this.app.vault.getFiles().find((f) => f.name.toLowerCase() === base);
    return hit ? this.app.vault.getResourcePath(hit) : null;
  };

  private render(): void {
    const root = this.contentEl; root.empty(); root.addClass("zn-wl-root");
    const cfg = this.getStyle();
    renderWechatLiveControls(root, {
      cfg, drawerOpen: this.drawerOpen,
      onToggleDrawer: () => { this.drawerOpen = !this.drawerOpen; this.render(); },
      onChange: () => { this.plugin.settings.wechatLiveStyle = { ...cfg }; void this.plugin.saveSettings(); this.render(); },
      onCopyTitle: () => { void this.copyTitleForWechat(); },
      onCopyBody: () => { void this.copyBodyForWechat(cfg); },
      onOpenStudio: () => this.plugin.openExportStudio(this.activeFile || undefined),
    });
    root.createDiv({ cls: "zn-wl-meta", text: this.activeFile ? `📄 当前排版：${this.activeFile.basename}` : "点击左侧任意笔记即可实时预览" });
    const stage = root.createDiv({ cls: "zn-wl-stage" });
    const frame = stage.createDiv({ cls: "zn-wl-frame" });
    if (!this.activeFile) { frame.createDiv({ cls: "zn-cleaner-empty", text: "正常浏览或编辑任意 Markdown 笔记，右侧栏会自动实时排版。" }); return; }
    const { html } = renderDoocsWechatHtml(this.liveContent, cfg, { forClipboard: false, fallbackTitle: this.activeFile.basename, resolveImageUrl: this.resolveImg });
    const doc = new DOMParser().parseFromString(html, "text/html");
    Array.from(doc.body.childNodes).forEach((n) => frame.appendChild(document.importNode(n, true)));
    frame.querySelectorAll("figure").forEach((fig, idx) => {
      const img = fig.querySelector("img");
      if (!img) return;
      const name = img.alt || `图 ${idx + 1}`;
      const btn = fig.createEl("button", { cls: "zn-wl-img-copy", text: `📋 复制图 ${idx + 1} 原图（去微信粘贴）` });
      btn.addEventListener("click", (e) => {
        e.preventDefault(); e.stopPropagation();
        void (async () => {
          const ok = await copyImageElementToClipboard(img, name);
          if (ok) { btn.setText(`✅ 已复制图 ${idx + 1} 原图`); btn.addClass("is-copied"); }
        })();
      });
    });
  }

  private extractTitle(): string {
    const m = this.liveContent.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "").match(/^#\s+(.+)$/m);
    const raw = m ? m[1].trim() : (this.activeFile?.basename || "");
    return raw.replace(/\*\*|==|`/g, "").replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1").trim();
  }

  private async copyTitleForWechat(): Promise<void> {
    if (!this.activeFile) { new Notice("请先打开一篇笔记再复制。"); return; }
    const title = this.extractTitle();
    try {
      await navigator.clipboard.writeText(title);
      new Notice(`✅ 已复制标题：${title}`, 3500);
    } catch { new Notice("复制标题受限，请重试。"); }
  }

  private async copyBodyForWechat(cfg: WechatStyleConfig): Promise<void> {
    if (!this.activeFile) { new Notice("请先打开一篇笔记再复制。"); return; }
    const { html, localImageCount } = renderDoocsWechatHtml(this.liveContent, { ...cfg, hideFirstH1: true }, { forClipboard: true });
    const plain = new DOMParser().parseFromString(html, "text/html").body.textContent || "";
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([plain], { type: "text/plain" }) })]);
      } else { await navigator.clipboard.writeText(plain); }
      new Notice(`✅ 已复制公众号正文${localImageCount > 0 ? `（含 ${localImageCount} 处本地图片占位提醒）` : ""}！去正文区按 ${Platform.isMacOS ? "⌘+V" : "Ctrl+V"} 粘贴即可。`, 4500);
    } catch { new Notice("复制受限，请重试。"); }
  }
}
