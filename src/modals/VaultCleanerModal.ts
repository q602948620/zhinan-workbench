import { App, Modal } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";
import { formatBytes } from "../services/vaultCleanerLogic";
import { scanVaultCleanerReport } from "../services/vaultCleanerScan";
import { CleanerTabId, VaultCleanerReport } from "../services/vaultCleanerTypes";
import { renderProCleanerTab } from "./VaultCleanerProTabs";
import { renderFreeCleanerTab } from "./VaultCleanerTabs";

export class VaultCleanerModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;
  private activeTab: CleanerTabId = "orphans";
  private report: VaultCleanerReport | null = null;
  private scanning = false;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen(): void {
    this.modalEl.addClass("zn-cleaner-modal");
    void this.runScan();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private async runScan(): Promise<void> {
    if (this.scanning) return;
    this.scanning = true;
    this.render();
    try {
      this.report = await scanVaultCleanerReport(this.app, this.plugin.settings.customWallpaperUrl);
    } finally {
      this.scanning = false;
      this.render();
    }
  }

  private render(): void {
    const el = this.contentEl;
    el.empty();
    const head = el.createDiv({ cls: "zn-cleaner-head" });
    head.createEl("h2", { text: "🧹 知识库一键清理体检中心" });
    const reBtn = head.createEl("button", { cls: "zn-btn zn-btn-sm", text: this.scanning ? "扫描中..." : "🔄 重新体检" });
    reBtn.disabled = this.scanning;
    reBtn.addEventListener("click", () => { void this.runScan(); });

    el.createDiv({ cls: "zn-cleaner-shield", text: "🛡️ 防误删安全护栏：已深度扫描双链、YAML 封面、Canvas 白板与 HTML 引用；所有清理仅移入回收站，随时可一键还原。" });
    if (this.scanning || !this.report) {
      el.createDiv({ cls: "zn-cleaner-empty", text: "🔍 正在全库扫描附件引用、空笔记、空目录与重复文件，请稍候..." });
      return;
    }
    const r = this.report, proActive = isProActive(this.plugin.settings);
    const kpis = el.createDiv({ cls: "zn-cleaner-kpis" });
    const scoreCls = r.healthScore >= 85 ? "is-good" : r.healthScore >= 65 ? "is-mid" : "is-low";
    const k1 = kpis.createDiv({ cls: `zn-cleaner-kpi ${scoreCls}` });
    k1.createDiv({ cls: "zn-cleaner-kpi-val", text: `${r.healthScore} 分` });
    k1.createDiv({ cls: "zn-cleaner-kpi-lbl", text: "知识库健康评分" });
    const k2 = kpis.createDiv({ cls: "zn-cleaner-kpi" });
    k2.createDiv({ cls: "zn-cleaner-kpi-val", text: formatBytes(r.savableBytes) });
    k2.createDiv({ cls: "zn-cleaner-kpi-lbl", text: "预计可释放空间" });
    const k3 = kpis.createDiv({ cls: "zn-cleaner-kpi" });
    k3.createDiv({ cls: "zn-cleaner-kpi-val", text: `${r.totalFiles} 项` });
    k3.createDiv({ cls: "zn-cleaner-kpi-lbl", text: `全库总重 ${formatBytes(r.totalSize)}` });

    const tabs = el.createDiv({ cls: "zn-cleaner-tabs" });
    const defs: Array<{ id: CleanerTabId; label: string; count: number; pro?: boolean }> = [
      { id: "orphans", label: "🖼️ 孤立附件", count: r.orphans.length },
      { id: "emptyNotes", label: "📄 空笔记", count: r.emptyNotes.length },
      { id: "emptyFolders", label: "📁 空目录", count: r.emptyFolders.length },
      { id: "duplicates", label: "♻️ 重复去重", count: r.duplicates.length, pro: true },
      { id: "health", label: "🩺 断链/大文件", count: r.brokenLinks.length, pro: true },
    ];
    for (const d of defs) {
      const btn = tabs.createEl("button", { cls: `zn-cleaner-tab ${this.activeTab === d.id ? "is-active" : ""}` });
      btn.createSpan({ text: `${d.label} (${d.count})` });
      if (d.pro && !proActive) btn.createSpan({ cls: "zn-cleaner-pro-tag", text: "PRO" });
      btn.addEventListener("click", () => { this.activeTab = d.id; this.render(); });
    }
    const body = el.createDiv({ cls: "zn-cleaner-body" });
    const onDone = () => { this.plugin.refreshHomeViews(); void this.runScan(); };
    if (this.activeTab === "orphans" || this.activeTab === "emptyNotes" || this.activeTab === "emptyFolders") {
      renderFreeCleanerTab(this.app, body, this.activeTab, r, onDone);
    } else {
      renderProCleanerTab(this.app, body, this.activeTab, r, proActive, onDone, (feat) => {
        this.close(); this.plugin.openProUpgrade(feat, () => this.open());
      });
    }
  }
}
