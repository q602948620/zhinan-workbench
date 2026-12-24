import { App, Notice, Platform, TFile, normalizePath } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { WechatThemeId } from "../types";
import {
  buildPrintablePdfHtml,
  buildWordCompatibleDoc,
  ChapterSlice,
  splitMarkdownByChapters,
  triggerPrintToPdf,
} from "../services/docExport";
import { WECHAT_THEMES } from "../services/markdownClean";

export interface DocExportTabContext {
  app: App;
  plugin: ZhinanWorkbenchPlugin;
  file: TFile | null;
  rawContent: string;
  proActive: boolean;
  onUnlockRefresh: () => void;
}

export function renderDocExportTab(body: HTMLElement, ctx: DocExportTabContext): void {
  const left = body.createDiv({ cls: "zn-export-controls" });
  const right = body.createDiv({ cls: "zn-export-preview-pane" });

  const chapters: ChapterSlice[] = splitMarkdownByChapters(ctx.rawContent);
  const selectedIds = new Set<string>(chapters.map((c) => c.id));
  let themeId: WechatThemeId = ctx.proActive ? ctx.plugin.settings.defaultWechatTheme : "ink-minimal";
  let includeCover = true;
  let includeToc = chapters.length > 1;

  if (!ctx.proActive) {
    const notice = left.createDiv({ cls: "zn-inline-note" });
    notice.setText("💎 Word (.doc) 与打印级精致 PDF（含局部章节勾选）为 Pro 专业版核心办公权益，右侧可先免费预览排版效果！");
  }

  left.createEl("h4", { text: "选择排版视觉风格" });
  const themeSel = left.createEl("select", { cls: "zn-select zn-input" });
  WECHAT_THEMES.forEach((t) => {
    const opt = themeSel.createEl("option", { value: t.id, text: `${t.name} - ${t.description}` });
    if (t.id === themeId) opt.selected = true;
  });

  left.createEl("h4", { text: "文档版式选项" });
  const coverRow = left.createEl("label", { cls: "zn-check-row" });
  const coverCb = coverRow.createEl("input", { attr: { type: "checkbox" } });
  coverCb.checked = includeCover;
  coverRow.createSpan({ text: "自动添加文档封面标题与作者栏" });

  const tocRow = left.createEl("label", { cls: "zn-check-row" });
  const tocCb = tocRow.createEl("input", { attr: { type: "checkbox" } });
  tocCb.checked = includeToc;
  tocRow.createSpan({ text: "自动生成文章目录（Contents）" });

  left.createEl("h4", { text: `勾选要导出的章节（已选 ${selectedIds.size}/${chapters.length}，支持局部导出）` });
  const chapBox = left.createDiv({ cls: "zn-chapter-list" });
  const previewFrame = right.createDiv({ cls: "zn-a4-preview-frame" });
  const previewInner = previewFrame.createDiv({ cls: "zn-wechat-preview-content" });

  const getExportOpts = () => ({
    title: ctx.file?.basename || "未命名文档",
    author: ctx.plugin.settings.exportAuthorName || "obsidian指南",
    subtitle: ctx.plugin.settings.exportAuthorSubtitle || "",
    themeId,
    includeCover,
    includeToc,
    selectedChapters: chapters.filter((c) => selectedIds.has(c.id)),
  });

  const updatePreview = () => {
    const opts = getExportOpts();
    previewInner.empty();
    if (opts.selectedChapters.length === 0) {
      previewInner.createDiv({ cls: "zn-empty-state", text: "请至少勾选 1 个章节进行预览和导出。" });
      return;
    }
    const html = buildPrintablePdfHtml(opts);
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    Array.from(doc.body.childNodes).forEach((n) => previewInner.appendChild(document.importNode(n, true)));
  };

  attachChapterAndActionHandlers({
    left, chapBox, chapters, selectedIds, themeSel, coverCb, tocCb, ctx,
    setTheme: (v) => { themeId = v; },
    setCover: (v) => { includeCover = v; },
    setToc: (v) => { includeToc = v; },
    getExportOpts,
    updatePreview,
  });
  updatePreview();
}

interface HandlerDeps {
  left: HTMLElement;
  chapBox: HTMLElement;
  chapters: ChapterSlice[];
  selectedIds: Set<string>;
  themeSel: HTMLSelectElement;
  coverCb: HTMLInputElement;
  tocCb: HTMLInputElement;
  ctx: DocExportTabContext;
  setTheme: (t: WechatThemeId) => void;
  setCover: (v: boolean) => void;
  setToc: (v: boolean) => void;
  getExportOpts: () => ReturnType<typeof Object> & {
    title: string; author: string; subtitle: string; themeId: WechatThemeId;
    includeCover: boolean; includeToc: boolean; selectedChapters: ChapterSlice[];
  };
  updatePreview: () => void;
}

function attachChapterAndActionHandlers(d: HandlerDeps): void {
  d.chapters.forEach((ch) => {
    const row = d.chapBox.createEl("label", { cls: "zn-check-row" });
    const cb = row.createEl("input", { attr: { type: "checkbox" } });
    cb.checked = true;
    row.createSpan({ text: ch.title });
    cb.addEventListener("change", () => {
      if (cb.checked) d.selectedIds.add(ch.id);
      else d.selectedIds.delete(ch.id);
      d.updatePreview();
    });
  });

  d.themeSel.addEventListener("change", () => { d.setTheme(d.themeSel.value as WechatThemeId); d.updatePreview(); });
  d.coverCb.addEventListener("change", () => { d.setCover(d.coverCb.checked); d.updatePreview(); });
  d.tocCb.addEventListener("change", () => { d.setToc(d.tocCb.checked); d.updatePreview(); });

  const wordBtn = d.left.createEl("button", {
    cls: `zn-btn zn-btn-block ${d.ctx.proActive ? "zn-btn-primary" : "zn-btn-pro"}`,
    text: d.ctx.proActive ? "📘 一键导出精致 Word 文档 (.doc)" : "💎 解锁 Pro 导出精致 Word 文档",
  });
  wordBtn.addEventListener("click", async () => {
    if (!d.ctx.proActive) return d.ctx.plugin.openProUpgrade("精致 Word 文档导出", d.ctx.onUnlockRefresh);
    const opts = d.getExportOpts();
    if (opts.selectedChapters.length === 0) return new Notice("请至少勾选 1 个章节！");

    const wordContent = buildWordCompatibleDoc(opts);
    const safeName = opts.title.replace(/[\\/:*?"<>|]/g, "_").slice(0, 50);
    const folder = d.ctx.plugin.settings.exportCardFolder || "99-导出卡片";
    if (!d.ctx.app.vault.getAbstractFileByPath(normalizePath(folder))) {
      await d.ctx.app.vault.createFolder(normalizePath(folder));
    }
    const outPath = normalizePath(`${folder}/${safeName}.doc`);
    const existing = d.ctx.app.vault.getAbstractFileByPath(outPath);
    if (existing instanceof TFile) await d.ctx.app.vault.modify(existing, wordContent);
    else await d.ctx.app.vault.create(outPath, wordContent);

    if (Platform.isMobile) {
      new Notice(`✅ 已保存 Word 文档到「${outPath}」（手机端可直接用 WPS/Word 打开）！`, 5500);
      return;
    }
    const blob = new Blob([wordContent], { type: "application/msword;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}.doc`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    new Notice(`✅ 已下载并保存到「${outPath}」（Word / WPS 直接双击可编辑）！`, 5000);
  });

  const pdfBtn = d.left.createEl("button", {
    cls: `zn-btn zn-btn-block ${d.ctx.proActive ? "zn-btn-secondary" : "zn-btn-pro"}`,
    text: d.ctx.proActive ? "🖨️ 导出精致排版 PDF（支持局部章节）" : "💎 解锁 Pro 导出精致排版 PDF",
  });
  pdfBtn.addEventListener("click", () => {
    if (!d.ctx.proActive) return d.ctx.plugin.openProUpgrade("精致排版 PDF 导出", d.ctx.onUnlockRefresh);
    if (Platform.isMobile) {
      return new Notice("📱 手机端暂不支持调起系统打印 PDF，请使用上方「导出 Word 文档」保存至知识库，或在电脑端导出 PDF。", 6000);
    }
    const opts = d.getExportOpts();
    if (opts.selectedChapters.length === 0) return new Notice("请至少勾选 1 个章节！");
    const ok = triggerPrintToPdf(buildPrintablePdfHtml(opts));
    if (ok) new Notice("🖨️ 已唤起打印预览，在目标打印机选择「另存为 PDF」即可获得高清矢量文档！", 5000);
    else new Notice("当前移动端环境暂不支持系统打印，建议使用上方「导出 Word 文档」保存至知识库。");
  });
}
