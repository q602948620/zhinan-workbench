import { App, Modal, Notice, Platform, TFile, normalizePath } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { CardAspectRatio, CardThemeId, WechatThemeId } from "../types";
import { isProActive } from "../services/license";
import {
  CleanOptions,
  DEFAULT_CLEAN_OPTIONS,
  renderWechatHtml,
  WECHAT_THEMES,
} from "../services/markdownClean";
import {
  CARD_THEMES,
  dataUrlToUint8Array,
  RenderedCardSlide,
  renderMarkdownToCards,
} from "../services/cardRenderer";
import { renderDocExportTab } from "./DocExportTab";

type StudioTab = "wechat" | "cards" | "doc";

export class ExportStudioModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;
  private targetFile: TFile | null;
  private rawContent = "";
  private activeTab: StudioTab = "wechat";

  // 公众号排版状态
  private wechatTheme: WechatThemeId;
  private cleanOpts: CleanOptions = { ...DEFAULT_CLEAN_OPTIONS };

  // 小红书卡片状态
  private cardTheme: CardThemeId;
  private cardRatio: CardAspectRatio;
  private cardTitle = "";
  private cardTag = "Obsidian 干货分享";
  private slides: RenderedCardSlide[] = [];
  private currentSlideIdx = 0;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin, file?: TFile) {
    super(app);
    this.plugin = plugin;
    this.targetFile = file ?? this.app.workspace.getActiveFile();
    this.wechatTheme = this.plugin.settings.defaultWechatTheme;
    this.cardTheme = this.plugin.settings.defaultCardTheme;
    this.cardRatio = this.plugin.settings.defaultCardRatio;
  }

  async onOpen(): Promise<void> {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("zn-export-modal-shell");
    contentEl.addClass("zn-modal", "zn-export-modal");

    if (!this.targetFile) {
      const files = this.app.vault.getMarkdownFiles();
      if (files.length > 0) {
        this.targetFile = files.sort((a, b) => b.stat.mtime - a.stat.mtime)[0];
      }
    }

    if (!this.targetFile) {
      contentEl.createEl("h3", { text: "🎨 导出工坊" });
      contentEl.createEl("p", { cls: "zn-muted", text: "仓库里还没有可导出的 Markdown 笔记，请先新建一篇笔记。" });
      return;
    }

    await this.loadTargetFile(this.targetFile);
    this.renderStudio();
  }

  private async loadTargetFile(file: TFile): Promise<void> {
    this.targetFile = file;
    this.rawContent = await this.app.vault.read(file);
    this.cardTitle = file.basename;
    this.currentSlideIdx = 0;
  }

  private renderStudio(): void {
    const { contentEl } = this;
    contentEl.empty();

    const proActive = isProActive(this.plugin.settings);

    // 防止免费用户停留在 Pro 主题
    if (!proActive) {
      if (WECHAT_THEMES.find((t) => t.id === this.wechatTheme)?.proOnly) {
        this.wechatTheme = "ink-minimal";
      }
      if (CARD_THEMES.find((t) => t.id === this.cardTheme)?.proOnly) {
        this.cardTheme = "clean-white";
      }
    }

    // 顶部栏
    const topBar = contentEl.createDiv({ cls: "zn-export-topbar" });
    const titleBox = topBar.createDiv({ cls: "zn-export-title-box" });
    titleBox.createEl("h2", { text: "🎨 指南多端导出工坊" });

    // 切换笔记下拉框
    const fileSelect = titleBox.createEl("select", { cls: "zn-select zn-file-select" });
    const mdFiles = this.app.vault.getMarkdownFiles().sort((a, b) => b.stat.mtime - a.stat.mtime).slice(0, 40);
    mdFiles.forEach((f) => {
      const opt = fileSelect.createEl("option", { value: f.path, text: `📄 ${f.basename}` });
      if (this.targetFile && f.path === this.targetFile.path) opt.selected = true;
    });
    fileSelect.addEventListener("change", () => { void (async () => {
      const chosen = this.app.vault.getAbstractFileByPath(fileSelect.value);
      if (chosen instanceof TFile) {
        await this.loadTargetFile(chosen);
        this.renderStudio();
      }
    })(); });

    // Tab 切换
    const tabs = topBar.createDiv({ cls: "zn-export-tabs" });
    const wechatTabBtn = tabs.createEl("button", {
      cls: `zn-tab-btn ${this.activeTab === "wechat" ? "is-active" : ""}`,
      text: "📱 公众号 / 飞书 / 知乎富文本",
    });
    const cardTabBtn = tabs.createEl("button", {
      cls: `zn-tab-btn ${this.activeTab === "cards" ? "is-active" : ""}`,
      text: "🖼️ 小红书 3:4 卡片",
    });
    const docTabBtn = tabs.createEl("button", {
      cls: `zn-tab-btn ${this.activeTab === "doc" ? "is-active" : ""}`,
      text: proActive ? "📄 Word / 精致 PDF" : "📄 Word / PDF [Pro]",
    });

    wechatTabBtn.addEventListener("click", () => {
      this.activeTab = "wechat";
      this.renderStudio();
    });
    cardTabBtn.addEventListener("click", () => {
      this.activeTab = "cards";
      this.renderStudio();
    });
    docTabBtn.addEventListener("click", () => {
      this.activeTab = "doc";
      this.renderStudio();
    });

    const body = contentEl.createDiv({ cls: "zn-export-body" });
    if (this.activeTab === "wechat") {
      this.renderWechatWorkspace(body, proActive);
    } else if (this.activeTab === "cards") {
      this.renderCardsWorkspace(body, proActive);
    } else {
      renderDocExportTab(body, {
        app: this.app,
        plugin: this.plugin,
        file: this.targetFile,
        rawContent: this.rawContent,
        proActive,
        onUnlockRefresh: () => this.renderStudio(),
      });
    }
  }

  private renderWechatWorkspace(body: HTMLElement, proActive: boolean): void {
    const left = body.createDiv({ cls: "zn-export-controls" });
    const right = body.createDiv({ cls: "zn-export-preview-pane" });

    const liveJump = left.createEl("button", {
      cls: "zn-btn zn-btn-block zn-wl-jump-btn",
      text: "📱 打开右侧双屏实时排版（左写右看 · 经典/优雅/简洁）",
    });
    liveJump.addEventListener("click", () => {
      this.close();
      void this.plugin.activateWechatLiveView();
    });

    left.createEl("h4", { text: "选择排版主题（免微信 API，直接粘贴）" });
    const themeGrid = left.createDiv({ cls: "zn-swatch-grid" });

    const previewContainer = right.createDiv({ cls: "zn-wechat-phone-frame" });
    const previewHeader = previewContainer.createDiv({ cls: "zn-phone-bar", text: "公众号 / 飞书 实时预览" });
    void previewHeader;
    const previewInner = previewContainer.createDiv({ cls: "zn-wechat-preview-content" });

    let latestHtml = "";
    const updatePreview = () => {
      latestHtml = renderWechatHtml(this.rawContent, this.wechatTheme, this.cleanOpts);
      previewInner.empty();
      const parser = new DOMParser();
      const doc = parser.parseFromString(latestHtml, "text/html");
      Array.from(doc.body.childNodes).forEach((node) => {
        previewInner.appendChild(document.importNode(node, true));
      });
    };

    WECHAT_THEMES.forEach((t) => {
      const btn = themeGrid.createDiv({
        cls: `zn-swatch-card ${this.wechatTheme === t.id ? "is-active" : ""}`,
      });
      const dot = btn.createSpan({ cls: "zn-swatch-dot" });
      dot.style.background = t.accentColor;
      btn.createSpan({ cls: "zn-swatch-name", text: t.name });
      if (t.proOnly && !proActive) {
        btn.createSpan({ cls: "zn-lock-icon", text: "🔒" });
      }
      btn.addEventListener("click", () => { void (async () => {
        if (t.proOnly && !proActive) {
          new Notice(`「${t.name}」为 Pro 专业版排版主题，激活 Pro 解锁全部 8 套高颜值主题！`);
          return;
        }
        this.wechatTheme = t.id;
        this.plugin.settings.defaultWechatTheme = t.id;
        await this.plugin.saveSettings();
        this.renderStudio();
      })(); });
    });

    left.createEl("h4", { text: "智能清洗选项" });
    const optList = left.createDiv({ cls: "zn-opt-list" });
    const checkboxes: Array<[keyof CleanOptions, string]> = [
      ["stripFrontmatter", "自动剔除顶部 YAML 属性头"],
      ["convertWikiLinks", "自动将 [[双链]] 转为纯净文字"],
      ["externalLinksAsFootnotes", "外部网址自动生成文末参考脚注"],
      ["macCodeDots", "代码块添加 Mac 红黄绿圆点装饰"],
    ];

    checkboxes.forEach(([key, label]) => {
      const row = optList.createEl("label", { cls: "zn-check-row" });
      const cb = row.createEl("input", { attr: { type: "checkbox" } });
      cb.checked = this.cleanOpts[key];
      row.createSpan({ text: label });
      cb.addEventListener("change", () => {
        this.cleanOpts[key] = cb.checked;
        updatePreview();
      });
    });

    const copyBtn = left.createEl("button", {
      cls: "zn-btn zn-btn-primary zn-btn-block",
      text: "📋 一键复制富文本（粘贴到公众号 / 飞书）",
    });
    copyBtn.addEventListener("click", () => { void (async () => {
      await this.copyRichHtmlToClipboard(latestHtml, previewInner);
    })(); });

    left.createEl("p", {
      cls: "zn-muted-small",
      text: "💡 个人未认证订阅号同样 100% 可用：点击复制后，打开公众号后台编辑器直接按 Ctrl+V（Mac 按 Cmd+V）即可完整保留所有颜色、提示框与代码样式。",
    });

    updatePreview();
  }

  private async copyRichHtmlToClipboard(html: string, fallbackContainer: HTMLElement): Promise<void> {
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const htmlBlob = new Blob([html], { type: "text/html" });
        const textBlob = new Blob([fallbackContainer.innerText || ""], { type: "text/plain" });
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": htmlBlob,
            "text/plain": textBlob,
          }),
        ]);
        new Notice(
          Platform.isMacOS
            ? "✅ 已复制精美富文本！直接到公众号/飞书/知乎编辑器按 ⌘+V 粘贴即可。"
            : "✅ 已复制精美富文本！直接到公众号/飞书/知乎编辑器按 Ctrl+V 粘贴即可。",
          4500
        );
        return;
      }
    } catch {
      // Fallback below
    }

    // 通用兼容降级（兼容旧 Electron / 移动端 WebView）
    try {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(fallbackContainer);
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.execCommand("copy");
      selection?.removeAllRanges();
      new Notice("✅ 已复制富文本排版！可直接粘贴到公众号或飞书编辑器。", 4500);
    } catch (err) {
      new Notice(`复制失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private renderCardsWorkspace(body: HTMLElement, proActive: boolean): void {
    const left = body.createDiv({ cls: "zn-export-controls" });
    const right = body.createDiv({ cls: "zn-export-preview-pane" });

    // 比例选择
    left.createEl("h4", { text: "卡片比例（自动智能分页）" });
    const ratioRow = left.createDiv({ cls: "zn-ratio-row" });
    const ratios: Array<{ id: CardAspectRatio; label: string }> = [
      { id: "3:4", label: "3:4 小红书竖版" },
      { id: "1:1", label: "1:1 方形卡片" },
      { id: "long", label: "流畅长图" },
    ];
    ratios.forEach((r) => {
      const btn = ratioRow.createEl("button", {
        cls: `zn-chip-btn ${this.cardRatio === r.id ? "is-active" : ""}`,
        text: r.label,
      });
      btn.addEventListener("click", () => { void (async () => {
        this.cardRatio = r.id;
        this.plugin.settings.defaultCardRatio = r.id;
        await this.plugin.saveSettings();
        this.currentSlideIdx = 0;
        this.renderStudio();
      })(); });
    });

    // 视觉皮肤
    left.createEl("h4", { text: "卡片视觉风格" });
    const swatchGrid = left.createDiv({ cls: "zn-swatch-grid" });
    CARD_THEMES.forEach((t) => {
      const btn = swatchGrid.createDiv({
        cls: `zn-swatch-card ${this.cardTheme === t.id ? "is-active" : ""}`,
      });
      const dot = btn.createSpan({ cls: "zn-swatch-dot" });
      dot.style.background = t.accentColor;
      btn.createSpan({ cls: "zn-swatch-name", text: t.name });
      if (t.proOnly && !proActive) {
        btn.createSpan({ cls: "zn-lock-icon", text: "🔒" });
      }
      btn.addEventListener("click", () => { void (async () => {
        if (t.proOnly && !proActive) {
          new Notice(`「${t.name}」为 Pro 专业版卡片皮肤，激活 Pro 解锁全部 8 套爆款视觉与去水印！`);
          return;
        }
        this.cardTheme = t.id;
        this.plugin.settings.defaultCardTheme = t.id;
        await this.plugin.saveSettings();
        this.renderStudio();
      })(); });
    });

    // 封面主标题与分类标签
    left.createEl("h4", { text: "封面文案微调" });
    const titleInput = left.createEl("input", {
      cls: "zn-input",
      attr: { type: "text", placeholder: "第一页大标题" },
      value: this.cardTitle,
    });
    const tagInput = left.createEl("input", {
      cls: "zn-input",
      attr: { type: "text", placeholder: "顶部小标签（例如：Obsidian 干货）" },
      value: this.cardTag,
    });

    // 去水印开关
    const wmRow = left.createEl("label", { cls: "zn-check-row" });
    const wmCb = wmRow.createEl("input", { attr: { type: "checkbox" } });
    wmCb.checked = proActive && this.plugin.settings.removeWatermark;
    wmRow.createSpan({
      text: proActive ? "去除底部「指南工作台」小角标" : "去除底部角标水印 [Pro 专属]",
    });

    // 预览区域搭建
    const navBar = right.createDiv({ cls: "zn-slide-nav" });
    const prevBtn = navBar.createEl("button", { cls: "zn-mini-btn", text: "‹ 上一页" });
    const pageInfo = navBar.createSpan({ cls: "zn-slide-counter", text: "1 / 1" });
    const nextBtn = navBar.createEl("button", { cls: "zn-mini-btn", text: "下一页 ›" });

    const imgWrap = right.createDiv({ cls: "zn-card-preview-wrap" });
    const imgEl = imgWrap.createEl("img", { cls: "zn-card-preview-img" });

    const renderCardsNow = () => {
      const showWatermark = !(proActive && this.plugin.settings.removeWatermark);
      this.slides = renderMarkdownToCards(this.rawContent, {
        title: this.cardTitle,
        tagLabel: this.cardTag,
        themeId: this.cardTheme,
        ratio: this.cardRatio,
        authorName: proActive ? this.plugin.settings.exportAuthorName : "obsidian指南",
        authorSubtitle: proActive ? this.plugin.settings.exportAuthorSubtitle : "用 Obsidian 打造个人知识库",
        showWatermark,
      });

      if (this.currentSlideIdx >= this.slides.length) {
        this.currentSlideIdx = Math.max(0, this.slides.length - 1);
      }
      updateCurrentSlideImg();
    };

    const updateCurrentSlideImg = () => {
      const slide = this.slides[this.currentSlideIdx];
      if (!slide) return;
      imgEl.src = slide.dataUrl;
      pageInfo.setText(`第 ${slide.pageNumber} / ${slide.totalPages} 页 (${slide.width}×${slide.height}px)`);
      prevBtn.disabled = this.currentSlideIdx <= 0;
      nextBtn.disabled = this.currentSlideIdx >= this.slides.length - 1;
    };

    prevBtn.addEventListener("click", () => {
      if (this.currentSlideIdx > 0) {
        this.currentSlideIdx--;
        updateCurrentSlideImg();
      }
    });
    nextBtn.addEventListener("click", () => {
      if (this.currentSlideIdx < this.slides.length - 1) {
        this.currentSlideIdx++;
        updateCurrentSlideImg();
      }
    });

    titleInput.addEventListener("input", () => {
      this.cardTitle = titleInput.value;
      renderCardsNow();
    });
    tagInput.addEventListener("input", () => {
      this.cardTag = tagInput.value;
      renderCardsNow();
    });
    wmCb.addEventListener("change", () => { void (async () => {
      if (wmCb.checked && !proActive) {
        wmCb.checked = false;
        new Notice("去水印与自定义底部名片为 Pro 专业版功能！");
        return;
      }
      this.plugin.settings.removeWatermark = wmCb.checked;
      await this.plugin.saveSettings();
      renderCardsNow();
    })(); });

    // 导出按钮组
    const saveVaultBtn = left.createEl("button", {
      cls: "zn-btn zn-btn-primary zn-btn-block",
      text: "💾 保存全部卡片到知识库（电脑/手机通用）",
    });
    saveVaultBtn.addEventListener("click", () => { void (async () => {
      if (this.slides.length === 0) return;
      await this.saveSlidesToVault();
    })(); });

    const dlBtn = left.createEl("button", {
      cls: "zn-btn zn-btn-secondary zn-btn-block",
      text: "⬇️ 下载当前预览页 PNG",
    });
    dlBtn.addEventListener("click", () => {
      const slide = this.slides[this.currentSlideIdx];
      if (!slide) return;
      if (Platform.isMobile) {
        void this.saveSlidesToVault();
        return;
      }
      const a = createEl("a");
      a.href = slide.dataUrl;
      a.download = `${(this.cardTitle || "card").replace(/[\\/:*?"<>|]/g, "_")}_${String(slide.pageNumber).padStart(2, "0")}.png`;
      a.click();
      new Notice(`已下载第 ${slide.pageNumber} 页高清卡片 PNG`);
    });

    renderCardsNow();
  }

  private async saveSlidesToVault(): Promise<void> {
    const safeTitle = (this.cardTitle || "未命名卡片").replace(/[\\/:*?"<>|]/g, "_").slice(0, 40);
    const rootFolder = this.plugin.settings.exportCardFolder || "99-导出卡片";
    const targetDir = normalizePath(`${rootFolder}/${safeTitle}`);

    const parts = targetDir.split("/");
    let cur = "";
    for (const p of parts) {
      if (!p) continue;
      cur = cur ? `${cur}/${p}` : p;
      if (!this.app.vault.getAbstractFileByPath(cur)) {
        await this.app.vault.createFolder(cur);
      }
    }

    for (const slide of this.slides) {
      const filePath = normalizePath(`${targetDir}/card_${String(slide.pageNumber).padStart(2, "0")}.png`);
      const bytes = dataUrlToUint8Array(slide.dataUrl);
      const existing = this.app.vault.getAbstractFileByPath(filePath);
      if (existing instanceof TFile) {
        await this.app.vault.modifyBinary(existing, bytes.buffer as ArrayBuffer);
      } else {
        await this.app.vault.createBinary(filePath, bytes.buffer as ArrayBuffer);
      }
    }

    new Notice(`🎉 已将全部 ${this.slides.length} 张高清卡片保存到「${targetDir}」文件夹！`, 5000);
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
