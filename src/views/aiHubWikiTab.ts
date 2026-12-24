import { Notice } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { LLM_WIKI_PACK, WORKBUDDY_PROMPTS } from "../services/aiWorkflow";
import { installTemplatePack } from "../services/onboarding";
import { renderTargetNotePicker } from "./aiNotePicker";

export function renderAIWikiTab(
  container: HTMLElement,
  plugin: ZhinanWorkbenchPlugin,
  proActive: boolean,
  onRefresh: () => void
): void {
  const baseRoot = (plugin.settings.templateInstallRoot || "指南工作台空间").trim();
  const wikiRoot = baseRoot ? `${baseRoot}/${LLM_WIKI_PACK.name}` : LLM_WIKI_PACK.name;
  const rulesPath = `${wikiRoot}/03-Schema规则与日志/AI-RULES.md`;
  const hasRules = Boolean(plugin.app.vault.getAbstractFileByPath(rulesPath));

  // 1. Karpathy 三层架构一键开箱卡
  const setupCard = container.createDiv({ cls: "zn-card zn-wide-card" });
  const head = setupCard.createDiv({ cls: "zn-card-header" });
  head.createEl("h3", { text: "🧠 Karpathy 三层 AI 知识库（Raw → Wiki → Schema）" });
  head.createSpan({
    cls: `zn-pro-tag ${hasRules ? "unlocked" : ""}`,
    text: hasRules ? "✅ 已就绪" : "1 分钟开箱",
  });

  setupCard.createEl("p", {
    cls: "zn-muted",
    text: `一键在「${wikiRoot}/」下生成 Raw 原始资料、Wiki 知识沉淀、Schema 防踩坑规则（AI-RULES.md）与变更日志，绝不污染根目录。`,
  });

  const actionRow = setupCard.createDiv({ cls: "zn-hero-actions" });
  const initBtn = actionRow.createEl("button", {
    cls: "zn-btn zn-btn-primary zn-btn-sm",
    text: hasRules ? "🔄 补全缺失目录/规范文件" : "🚀 一键搭建三层 AI 知识库",
  });
  initBtn.addEventListener("click", () => { void (async () => {
    const res = await installTemplatePack(plugin.app, LLM_WIKI_PACK, {
      targetRoot: wikiRoot,
      record: plugin.settings.wizardArtifacts,
    });
    await plugin.saveSettings();
    new Notice(
      `✅ 三层 AI 知识库就绪（新建 ${res.createdFolders.length} 个目录、${res.createdFiles.length} 个规则文件）！`,
      4500
    );
    onRefresh();
  })(); });

  if (hasRules) {
    const openRuleBtn = actionRow.createEl("button", { cls: "zn-btn zn-btn-secondary zn-btn-sm", text: "📜 打开 AI-RULES.md" });
    openRuleBtn.addEventListener("click", () => {
      void plugin.app.workspace.openLinkText(rulesPath, "", false);
    });
  }

  renderPromptLauncher(container, plugin, proActive, wikiRoot, onRefresh);
}

function renderPromptLauncher(
  container: HTMLElement,
  plugin: ZhinanWorkbenchPlugin,
  proActive: boolean,
  wikiRoot: string,
  onRefresh: () => void
): void {
  const card = container.createDiv({ cls: "zn-card zn-wide-card" });
  const head = card.createDiv({ cls: "zn-card-header" });
  head.createEl("h3", { text: "🚀 WorkBuddy / AI Agent 精准指令发射器" });
  head.createSpan({ cls: "zn-card-meta", text: "复制即发，内置防踩坑约束" });

  const allFiles = plugin.app.vault.getMarkdownFiles().sort((a, b) => b.stat.mtime - a.stat.mtime);
  const rawFolderPrefix = `${wikiRoot}/01-Raw原始资料/`;
  const rawFiles = allFiles.filter((f) => f.path.startsWith(rawFolderPrefix));
  const selectedPaths = new Set<string>(rawFiles.slice(0, 3).map((f) => f.path));

  renderTargetNotePicker(card, {
    allFiles,
    selectedPaths,
    defaultHint: "未指定单篇笔记（复制指令时将默认作用于 Raw 原始资料目录或全库；也可在上方搜索任选历史老笔记）",
  });

  const grid = card.createDiv({ cls: "zn-pro-feature-grid" });
  WORKBUDDY_PROMPTS.forEach((preset) => {
    const pCard = grid.createDiv({ cls: "zn-pro-feature-card" });
    const top = pCard.createDiv({ cls: "zn-template-card-top" });
    top.createSpan({ cls: "zn-template-badge", text: preset.badge });
    pCard.createDiv({ cls: "zn-pro-feature-title", text: preset.title });

    const btn = pCard.createEl("button", {
      cls: `zn-btn zn-btn-sm zn-btn-block ${preset.proOnly && !proActive ? "zn-btn-pro" : "zn-btn-secondary"}`,
      text: preset.proOnly && !proActive ? "💎 解锁 Pro 高级指令" : "📋 一键复制指令给 WorkBuddy",
    });
    btn.addEventListener("click", () => { void (async () => {
      if (preset.proOnly && !proActive) {
        plugin.openProUpgrade(`AI 协作指令 · ${preset.title}`, onRefresh);
        return;
      }
      const promptText = preset.build(Array.from(selectedPaths), wikiRoot);
      await navigator.clipboard.writeText(promptText);
      new Notice("✅ 已复制精准指令！直接粘贴发给 WorkBuddy / Claude Code 即可执行。", 4500);
    })(); });
  });
}
