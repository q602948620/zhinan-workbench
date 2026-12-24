import { App, Modal, Notice, TFolder } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";
import { buildMakeoverFolderStyles, MAKEOVER_PRESETS, MakeoverPreset } from "../services/makeover";

export class MakeoverModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("zn-modal", "zn-makeover-modal");

    const proActive = isProActive(this.plugin.settings);
    const topFolders = this.app.vault
      .getRoot()
      .children.filter((c): c is TFolder => c instanceof TFolder)
      .map((f) => f.path);

    const header = contentEl.createDiv({ cls: "zn-modal-header" });
    header.createDiv( { cls: "zn-badge-pill", text: "✨ 指南工作台 · 1 秒整库换装魔法" });
    header.createEl("h2", { text: "一键将毛坯房升级为高颜值精装库" });
    header.createEl("p", {
      cls: "zn-muted",
      text: `检测到根目录共 ${topFolders.length} 个文件夹：点击任意套装即可同步美化「首页皮肤 + 左侧彩虹文件夹与智能图标」，零新建文件、可随时一键恢复默认！`,
    });

    const grid = contentEl.createDiv({ cls: "zn-template-grid" });
    MAKEOVER_PRESETS.forEach((preset) => this.renderPresetCard(grid, preset, topFolders, proActive));

    const footer = contentEl.createDiv({ cls: "zn-modal-footer" });
    const resetBtn = footer.createEl("button", { cls: "zn-btn zn-btn-ghost", text: "🧹 恢复原始简约默认" });
    resetBtn.addEventListener("click", () => { void (async () => {
      this.plugin.settings.homeTheme = "minimal-clean";
      this.plugin.settings.itemStyles = {};
      await this.plugin.saveSettings();
      this.plugin.refreshHomeViews();
      new Notice("已恢复默认首页皮肤与清爽原始文件夹。");
      this.close();
    })(); });

    const closeBtn = footer.createEl("button", { cls: "zn-btn zn-btn-secondary", text: "关闭" });
    closeBtn.addEventListener("click", () => this.close());
  }

  private renderPresetCard(
    grid: HTMLElement,
    preset: MakeoverPreset,
    topFolders: string[],
    proActive: boolean
  ): void {
    const card = grid.createDiv({ cls: "zn-template-card" });
    const top = card.createDiv({ cls: "zn-template-card-top" });
    top.createSpan({ cls: "zn-template-badge", text: preset.badge });
    const swatches = top.createDiv({ cls: "zn-makeover-swatches" });
    preset.previewSwatches.forEach((c) => {
      const dot = swatches.createSpan({ cls: "zn-swatch-dot" });
      dot.style.background = c;
    });

    card.createEl("h4", { text: preset.name });
    card.createEl("p", { cls: "zn-muted", text: preset.description });

    const btn = card.createEl("button", {
      cls: `zn-btn zn-btn-block ${preset.proOnly && !proActive ? "zn-btn-pro" : "zn-btn-primary"}`,
      text: preset.proOnly && !proActive ? "💎 解锁 Pro 一键换装" : "✨ 1 秒应用整套精装",
    });

    btn.addEventListener("click", () => { void (async () => {
      if (preset.proOnly && !proActive) {
        this.plugin.openProUpgrade(`1 秒整库换装 · ${preset.name}`, () => this.onOpen());
        return;
      }
      const nextFolderStyles = buildMakeoverFolderStyles(topFolders, preset);
      this.plugin.settings.homeTheme = preset.homeTheme;
      this.plugin.settings.enableFileStyles = true;
      this.plugin.settings.itemStyles = { ...this.plugin.settings.itemStyles, ...nextFolderStyles };
      await this.plugin.saveSettings();
      this.plugin.refreshHomeViews();
      new Notice(`✨ 「${preset.name}」换装完成！已美化首页皮肤与 ${topFolders.length} 个顶级目录。`, 4500);
      this.close();
    })(); });
  }

  onClose(): void { this.contentEl.empty(); }
}
