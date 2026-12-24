import { App, Modal, Notice } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { OnboardingPersona } from "../types";
import { applyPersonaSetup, PERSONA_BLUEPRINTS } from "../services/onboarding";
import { joinSandboxPath } from "../services/wizardSafety";

type FolderSetupMode = "none" | "sandbox" | "root";

export class OnboardingModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;
  private selectedPersona: OnboardingPersona;
  private folderMode: FolderSetupMode;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin) {
    super(app);
    this.plugin = plugin;
    this.selectedPersona = plugin.settings.activeScene || "general";
    // 老库（>=5篇笔记）默认零侵入模式，绝不乱建文件夹！
    const existingCount = app.vault.getMarkdownFiles().length;
    this.folderMode = existingCount >= 5 ? "none" : "sandbox";
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("zn-modal", "zn-onboarding-modal");

    const noteCount = this.app.vault.getMarkdownFiles().length;
    const header = contentEl.createDiv({ cls: "zn-modal-header" });
    header.createDiv( { cls: "zn-badge-pill", text: "指南工作台 · 3 分钟无痛开箱" });
    header.createEl("h2", { text: "选择你的工作台场景模式" });
    header.createEl("p", {
      cls: "zn-muted",
      text:
        noteCount >= 5
          ? `检测到你当前是已有 ${noteCount} 篇笔记的老仓库，已默认开启「零侵入模式」：只切换首页场景，不新建任何文件夹。`
          : "你可以只切换首页场景，或按需安全生成一套清爽目录（随时可在首页自由切换，绝不覆盖已有笔记）。",
    });

    const grid = contentEl.createDiv({ cls: "zn-persona-grid" });
    const modeBox = contentEl.createDiv({ cls: "zn-persona-preview" });
    const cardEls: Record<string, HTMLElement> = {};

    const renderModePanel = () => this.renderFolderModeSection(modeBox);

    (["general", "work", "student", "creator"] as OnboardingPersona[]).forEach((pid) => {
      const bp = PERSONA_BLUEPRINTS[pid];
      const card = grid.createDiv({
        cls: `zn-persona-card ${this.selectedPersona === pid ? "is-selected" : ""}`,
      });
      cardEls[pid] = card;
      card.createDiv( { cls: "zn-persona-title", text: bp.title });
      card.createDiv( { cls: "zn-persona-sub", text: bp.subtitle });
      card.addEventListener("click", () => {
        this.selectedPersona = pid;
        Object.entries(cardEls).forEach(([k, el]) => el.toggleClass("is-selected", k === pid));
        renderModePanel();
      });
    });

    renderModePanel();
    this.renderFooter(contentEl);
  }

  private renderFolderModeSection(box: HTMLElement): void {
    box.empty();
    const bp = PERSONA_BLUEPRINTS[this.selectedPersona];
    const rootName = this.plugin.settings.templateInstallRoot || "指南工作台空间";

    box.createDiv( { cls: "zn-preview-title", text: "目录处理方式（保护你的左侧目录树）：" });
    const sel = box.createEl("select", { cls: "zn-select zn-input" });
    sel.createEl("option", { value: "none", text: "🛡️ 零侵入模式（推荐老库）：只切换首页场景，不新建任何文件夹" });
    sel.createEl("option", { value: "sandbox", text: `📦 独立收纳模式（推荐试玩）：统一放进「${rootName}/${bp.folderSlug}」下，根目录不乱` });
    sel.createEl("option", { value: "root", text: "📁 根目录平铺模式（仅推荐纯空新库）：直接在根目录建 00~90 目录" });
    sel.value = this.folderMode;

    sel.addEventListener("change", () => {
      this.folderMode = sel.value as FolderSetupMode;
      this.renderFolderModeSection(box);
    });

    if (this.folderMode === "none") {
      box.createDiv( {
        cls: "zn-muted-small",
        text: "✨ 零新建文件：你可以随时在首页顶部自由切换不同场景视图，日记与闪念目录只会在你真正点击记录时才按需创建。",
      });
    } else {
      const targetRoot = this.folderMode === "sandbox" ? `${rootName}/${bp.folderSlug}` : "";
      const list = box.createDiv({ cls: "zn-folder-chips" });
      bp.folders.forEach((f) => {
        list.createSpan({ cls: "zn-folder-chip", text: `📁 ${targetRoot ? `${targetRoot}/${f}` : f}` });
      });
      box.createDiv( {
        cls: "zn-muted-small",
        text: "💡 插件会自动记录本次新建的示例目录，如试完不想要，可在「插件设置」里一键安全撤销清理。",
      });
    }
  }

  private renderFooter(contentEl: HTMLElement): void {
    const footer = contentEl.createDiv({ cls: "zn-modal-footer" });
    const cancelBtn = footer.createEl("button", { cls: "zn-btn zn-btn-ghost", text: "暂不设置，直接进首页" });
    cancelBtn.addEventListener("click", () => { void (async () => {
      this.plugin.settings.hasCompletedOnboarding = true;
      await this.plugin.saveSettings();
      this.close();
      await this.plugin.activateHomeView();
    })(); });

    const applyBtn = footer.createEl("button", { cls: "zn-btn zn-btn-primary", text: "应用配置并打开智能首页" });
    applyBtn.addEventListener("click", () => { void (async () => {
      applyBtn.disabled = true;
      try {
        const bp = PERSONA_BLUEPRINTS[this.selectedPersona];
        this.plugin.settings.activeScene = this.selectedPersona;
        this.plugin.settings.hasCompletedOnboarding = true;

        if (this.folderMode !== "none") {
          const rootName = this.plugin.settings.templateInstallRoot || "指南工作台空间";
          const targetRoot = this.folderMode === "sandbox" ? `${rootName}/${bp.folderSlug}` : "";
          const summary = await applyPersonaSetup(this.app, this.selectedPersona, {
            targetRoot,
            record: this.plugin.settings.wizardArtifacts,
          });
          this.plugin.settings.dailyNotesFolder = joinSandboxPath(targetRoot, bp.dailyFolder);
          this.plugin.settings.inboxFilePath = joinSandboxPath(targetRoot, bp.inboxFile);
          new Notice(`已安全创建 ${summary.createdFolders.length} 个目录、${summary.createdFiles.length} 个起步文件。`, 4500);
        } else {
          new Notice(`已切换至「${bp.title}」场景首页（零新建文件夹）。`);
        }
        await this.plugin.saveSettings();
        this.close();
        await this.plugin.activateHomeView();
      } catch (err) {
        new Notice(`应用失败：${err instanceof Error ? err.message : String(err)}`);
        applyBtn.disabled = false;
      }
    })(); });
  }

  onClose(): void { this.contentEl.empty(); }
}
