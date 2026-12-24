import { ItemView, WorkspaceLeaf } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";
import { renderAIGuardTab } from "./aiHubGuardTab";
import { renderAIWikiTab } from "./aiHubWikiTab";
import { renderAIReviewTab } from "./aiHubReviewTab";
import { renderAIContextTab } from "./aiHubContextTab";

export const VIEW_TYPE_ZHINAN_AI_HUB = "zhinan-ai-hub-view";

type AIHubTab = "guard" | "wiki" | "review" | "context";

export class ZhinanAIHubView extends ItemView {
  private plugin: ZhinanWorkbenchPlugin;
  private activeTab: AIHubTab = "guard";
  private selectedChangePath: string | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: ZhinanWorkbenchPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string { return VIEW_TYPE_ZHINAN_AI_HUB; }
  getDisplayText(): string { return "AI 协作专栏（WorkBuddy 护栏）"; }
  getIcon(): string { return "bot"; }

  async onOpen(): Promise<void> { await this.render(); }
  async onClose(): Promise<void> { this.contentEl.empty(); }
  refresh(): void { void this.render(); }

  private async render(): Promise<void> {
    const container = this.contentEl;
    container.empty();
    container.addClass("zn-bigcal-root");

    const proActive = isProActive(this.plugin.settings);
    const changeCount = this.plugin.aiGuard.getChanges().length;

    const shell = container.createDiv({ cls: "zn-bigcal-shell" });
    const hero = shell.createDiv({ cls: "zn-ai-hub-hero" });
    const left = hero.createDiv();
    left.createEl("div", { cls: "zn-badge-pill", text: "🤖 适配 WorkBuddy / Claude Code / Antigravity" });
    left.createEl("h2", { text: "AI 协作专栏 · 你的知识库安全护栏与增效台" });
    left.createEl("p", {
      cls: "zn-muted",
      text: "纯本地零 API 费用：集齐 AI 改动红绿审计与一键回滚、Karpathy 三层 Wiki、待审阅队列与省 Token 上下文打包。",
    });

    const tabs = shell.createDiv({ cls: "zn-ai-tabs" });
    const tabDefs: Array<{ id: AIHubTab; label: string }> = [
      { id: "guard", label: `🛡️ 改动审计与回滚${changeCount > 0 ? ` (${changeCount})` : ""}` },
      { id: "wiki", label: "🧠 三层 Wiki & 指令" },
      { id: "review", label: "👀 AI 产出待审阅" },
      { id: "context", label: "⚡ 省 Token 打包器" },
    ];

    tabDefs.forEach((t) => {
      const btn = tabs.createEl("button", {
        cls: `zn-tab-btn ${this.activeTab === t.id ? "is-active" : ""}`,
        text: t.label,
      });
      btn.addEventListener("click", () => {
        this.activeTab = t.id;
        void this.render();
      });
    });

    const body = shell.createDiv({ cls: "zn-ai-tab-body" });
    if (this.activeTab === "guard") {
      renderAIGuardTab(body, this.plugin, proActive, this.selectedChangePath, (p) => { this.selectedChangePath = p; }, () => this.refresh());
    } else if (this.activeTab === "wiki") {
      renderAIWikiTab(body, this.plugin, proActive, () => this.refresh());
    } else if (this.activeTab === "review") {
      await renderAIReviewTab(body, this.plugin, proActive, () => this.refresh());
    } else {
      renderAIContextTab(body, this.plugin, proActive, () => this.refresh());
    }
  }
}
