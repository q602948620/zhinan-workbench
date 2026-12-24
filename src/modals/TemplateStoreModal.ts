import { App, Modal, Notice } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { CloudTemplatePack } from "../types";
import { fetchCloudTemplates, isProActive } from "../services/license";
import { installTemplatePack } from "../services/onboarding";

export class TemplateStoreModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin) {
    super(app);
    this.plugin = plugin;
  }

  async onOpen(): Promise<void> {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("zn-modal", "zn-template-modal");

    const proActive = isProActive(this.plugin.settings);

    const header = contentEl.createDiv({ cls: "zn-modal-header" });
    header.createDiv( { cls: "zn-badge-pill", text: "指南工作台 · 云端场景模板商店" });
    header.createEl("h2", { text: "📦 一键安装精选知识库场景包" });
    header.createEl("p", {
      cls: "zn-muted",
      text: "所有场景包默认统一收纳在一个可折叠父目录下（绝不散落在根目录，也不覆盖已有笔记）。",
    });

    const targetRow = contentEl.createDiv({ cls: "zn-capture-row" });
    targetRow.createSpan({ text: "收纳父目录：" });
    const rootInput = targetRow.createEl("input", {
      cls: "zn-input",
      attr: { type: "text", placeholder: "指南工作台空间（留空则放根目录）" },
      value: this.plugin.settings.templateInstallRoot || "指南工作台空间",
    });
    rootInput.addEventListener("change", () => { void (async () => {
      this.plugin.settings.templateInstallRoot = rootInput.value.trim();
      await this.plugin.saveSettings();
    })(); });

    const listEl = contentEl.createDiv({ cls: "zn-template-grid" });
    const loading = listEl.createDiv({ cls: "zn-muted", text: "正在加载精选场景包..." });

    const { packs, source, error } = await fetchCloudTemplates(this.plugin.settings);
    loading.remove();

    if (error) {
      contentEl.createDiv({ cls: "zn-inline-note", text: `ℹ️ ${error}` });
    } else if (source === "cloud") {
      contentEl.createDiv({ cls: "zn-inline-note is-success", text: "☁️ 已实时同步最新云端 Pro 模板商店" });
    }

    packs.forEach((pack) => this.renderPackCard(listEl, pack, proActive));
  }

  private renderPackCard(container: HTMLElement, pack: CloudTemplatePack, proActive: boolean): void {
    const card = container.createDiv({ cls: "zn-template-card" });

    const top = card.createDiv({ cls: "zn-template-card-top" });
    top.createSpan({ cls: "zn-template-badge", text: pack.badge });
    if (pack.proOnly) {
      top.createSpan({ cls: `zn-pro-tag ${proActive ? "unlocked" : ""}`, text: proActive ? "PRO 已解锁" : "PRO 专属" });
    }

    card.createEl("h4", { text: pack.name });
    card.createEl("p", { cls: "zn-muted", text: pack.description });

    const chips = card.createDiv({ cls: "zn-folder-chips" });
    pack.folders.slice(0, 5).forEach((f) => chips.createSpan({ cls: "zn-folder-chip", text: `📁 ${f}` }));

    const actions = card.createDiv({ cls: "zn-template-actions" });
    const btn = actions.createEl("button", {
      cls: `zn-btn ${pack.proOnly && !proActive ? "zn-btn-pro" : "zn-btn-primary"}`,
      text: pack.proOnly && !proActive ? "💎 解锁 Pro 一键安装" : "一键安全安装到当前库",
    });

    btn.addEventListener("click", () => { void (async () => {
      if (pack.proOnly && !proActive) {
        new Notice("该场景包为 Pro 专属，请在设置中激活 Pro 激活码即可解锁！");
        window.open(this.plugin.settings.purchaseUrl || "https://afdian.com/a/obsidianzhinan", "_blank");
        return;
      }

      btn.disabled = true;
      btn.setText("正在安装...");
      try {
        const baseRoot = (this.plugin.settings.templateInstallRoot || "指南工作台空间").trim();
        const safePackDir = pack.name.replace(/[\\/:*?"<>|]/g, "-").trim();
        const targetRoot = baseRoot ? `${baseRoot}/${safePackDir}` : "";
        const res = await installTemplatePack(this.app, pack, {
          targetRoot,
          record: this.plugin.settings.wizardArtifacts,
        });
        if (pack.recommendedTheme) {
          this.plugin.settings.homeTheme = pack.recommendedTheme;
        }
        await this.plugin.saveSettings();
        new Notice(
          `「${pack.name}」已收纳安装至「${targetRoot || "根目录"}」（新建 ${res.createdFolders.length} 个目录、${res.createdFiles.length} 个模板）。`,
          5000
        );
        this.plugin.refreshHomeViews();
        this.close();
      } catch (err) {
        new Notice(`安装失败：${err instanceof Error ? err.message : String(err)}`);
        btn.disabled = false;
        btn.setText("一键安全安装到当前库");
      }
    })(); });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
