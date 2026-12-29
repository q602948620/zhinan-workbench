import { App, Modal } from "obsidian";
import { openImageLightbox } from "../services/imageViewerOverlay";
import { openFileByPath } from "../services/vaultCleanerActions";
import { formatBytes } from "../services/vaultCleanerLogic";
import {
  buildFolderBuckets, filterGalleryItems, GalleryGroupMode, GalleryImageEntry, scanVaultGalleryImages,
} from "../services/vaultGalleryScan";

export class VaultGalleryModal extends Modal {
  private items: GalleryImageEntry[] = [];
  private mode: GalleryGroupMode = "noteFolder";
  private activeFolder = "__ALL__";
  private query = "";
  private pageLimit = 80;
  private loading = true;

  constructor(app: App) { super(app); }

  onOpen(): void {
    this.modalEl.addClass("zn-gallery-modal");
    this.render();
    void (async () => {
      try { this.items = await scanVaultGalleryImages(this.app); }
      finally { this.loading = false; this.render(); }
    })();
  }

  onClose(): void { this.contentEl.empty(); }

  private render(): void {
    const el = this.contentEl; el.empty();
    const head = el.createDiv({ cls: "zn-gal-head" });
    head.createEl("h2", { text: `🖼️ 知识库图库中心（共 ${this.items.length} 张）` });
    const modes = head.createDiv({ cls: "zn-gal-modes" });
    const addMode = (id: GalleryGroupMode, label: string) => {
      const b = modes.createEl("button", { cls: `zn-cleaner-tab ${this.mode === id ? "is-active" : ""}`, text: label });
      b.addEventListener("click", () => { this.mode = id; this.activeFolder = "__ALL__"; this.pageLimit = 80; this.render(); });
    };
    addMode("noteFolder", "📝 按笔记目录");
    addMode("storageFolder", "📁 按附件目录");

    const search = el.createEl("input", { cls: "zn-gal-search", value: this.query, attr: { type: "text", placeholder: "🔍 搜索图片文件名、所属笔记或目录（点击任意图片即可全屏缩放查看）..." } });
    search.addEventListener("input", () => { this.query = search.value; this.pageLimit = 80; this.renderBody(bodyEl); });
    const bodyEl = el.createDiv({ cls: "zn-gal-body" });
    this.renderBody(bodyEl);
  }

  private renderBody(bodyEl: HTMLElement): void {
    bodyEl.empty();
    if (this.loading) { bodyEl.createDiv({ cls: "zn-cleaner-empty", text: "🔍 正在按笔记目录索引全库图片..." }); return; }
    if (this.items.length === 0) { bodyEl.createDiv({ cls: "zn-cleaner-empty", text: "当前知识库暂无图片；在任意笔记插入图片后即可在此按目录浏览并放大看图。" }); return; }
    const side = bodyEl.createDiv({ cls: "zn-gal-side" });
    const addFolder = (key: string, label: string, count: number) => {
      const btn = side.createEl("button", { cls: `zn-gal-folder ${this.activeFolder === key ? "is-active" : ""}` });
      btn.createSpan({ cls: "zn-gal-folder-name", text: label, attr: { title: label } });
      btn.createSpan({ cls: "zn-gal-folder-cnt", text: String(count) });
      btn.addEventListener("click", () => { this.activeFolder = key; this.pageLimit = 80; this.renderBody(bodyEl); });
    };
    addFolder("__ALL__", "🌐 全部图片", this.items.length);
    for (const b of buildFolderBuckets(this.items, this.mode)) addFolder(b.folder, b.folder, b.count);
    const main = bodyEl.createDiv({ cls: "zn-gal-main" });
    const filtered = filterGalleryItems(this.items, this.mode, this.activeFolder, this.query);
    if (filtered.length === 0) { main.createDiv({ cls: "zn-cleaner-empty", text: "当前目录或关键词下没有匹配的图片。" }); return; }
    const grid = main.createDiv({ cls: "zn-gal-grid" });
    const album = filtered.map((x) => ({ src: x.src, alt: x.linkedNotes[0] ? `${x.name} · 来自「${x.linkedNotes[0].name}」` : x.path }));
    filtered.slice(0, this.pageLimit).forEach((it, idx) => {
      const card = grid.createDiv({ cls: "zn-gal-card" });
      const thumb = card.createDiv({ cls: "zn-gal-thumb" });
      thumb.createEl("img", { attr: { src: it.src, alt: it.name, loading: "lazy" } });
      thumb.addEventListener("click", () => { openImageLightbox(album, idx); });
      const meta = card.createDiv({ cls: "zn-gal-meta" });
      meta.createDiv({ cls: "zn-gal-name", text: it.name, attr: { title: it.path } });
      const foot = meta.createDiv({ cls: "zn-gal-foot" });
      foot.createSpan({ cls: "zn-muted-small", text: formatBytes(it.size) });
      if (it.linkedNotes[0]) {
        const jump = foot.createEl("button", { cls: "zn-gal-jump", text: `↗ ${it.linkedNotes[0].name}`, attr: { title: `打开笔记：${it.linkedNotes[0].path}` } });
        jump.addEventListener("click", () => { void (async () => { this.close(); await openFileByPath(this.app, it.linkedNotes[0].path); })(); });
      }
    });
    if (filtered.length > this.pageLimit) {
      const more = main.createEl("button", { cls: "zn-btn zn-gal-more", text: `加载更多（剩余 ${filtered.length - this.pageLimit} 张）` });
      more.addEventListener("click", () => { this.pageLimit += 80; this.renderBody(bodyEl); });
    }
  }
}
