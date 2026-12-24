import { Notice, TFile, normalizePath } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import {
  compressMarkdownForContext,
  estimateTokens,
  findLinkedNeighborFiles,
} from "../services/aiWorkflow";

export function renderAIContextTab(
  container: HTMLElement,
  plugin: ZhinanWorkbenchPlugin,
  proActive: boolean,
  onRefresh: () => void
): void {
  const allFiles = plugin.app.vault.getMarkdownFiles().sort((a, b) => b.stat.mtime - a.stat.mtime);
  const card = container.createDiv({ cls: "zn-card zn-wide-card" });

  const head = card.createDiv({ cls: "zn-card-header" });
  head.createEl("h3", { text: "⚡ 省 Token 精准上下文打包器（投喂 WorkBuddy 神器）" });
  head.createSpan({ cls: "zn-card-meta", text: "只喂核心笔记 + 1 跳双链，省 60%+ Token" });

  if (allFiles.length === 0) {
    card.createDiv({ cls: "zn-empty-state", text: "仓库暂无可打包的 Markdown 笔记。" });
    return;
  }

  let centerFile = plugin.app.workspace.getActiveFile() || allFiles[0];
  let stripImages = true;
  let stripCode = false;
  const checkedPaths = new Set<string>();

  const topRow = card.createDiv({ cls: "zn-capture-row" });
  topRow.createSpan({ text: "选择核心主题笔记：" });
  const fileSel = topRow.createEl("select", { cls: "zn-select" });
  allFiles.slice(0, 50).forEach((f) => {
    const opt = fileSel.createEl("option", { value: f.path, text: `📄 ${f.basename}` });
    if (f.path === centerFile.path) opt.selected = true;
  });

  const optRow = card.createDiv({ cls: "zn-hero-actions" });
  const imgLabel = optRow.createEl("label", { cls: "zn-check-row" });
  const imgCb = imgLabel.createEl("input", { attr: { type: "checkbox" } });
  imgCb.checked = stripImages;
  imgLabel.createSpan({ text: "剥离图片/附件语法（大幅省 Token）" });

  const codeLabel = optRow.createEl("label", { cls: "zn-check-row" });
  const codeCb = codeLabel.createEl("input", { attr: { type: "checkbox" } });
  codeCb.checked = stripCode;
  codeLabel.createSpan({ text: "省略长代码块" });

  const listWrap = card.createDiv({ cls: "zn-context-list-wrap" });
  const statBar = card.createDiv({ cls: "zn-context-stat-bar" });
  const actionWrap = card.createDiv({ cls: "zn-hero-actions" });

  bindContextBundlerLogic({
    plugin, proActive, allFiles, fileSel, imgCb, codeCb, listWrap, statBar, actionWrap, checkedPaths,
    getState: () => ({ centerFile, stripImages, stripCode }),
    setCenter: (f) => { centerFile = f; },
    setStripImages: (v) => { stripImages = v; },
    setStripCode: (v) => { stripCode = v; },
    onRefresh,
  });
}

interface BundlerDeps {
  plugin: ZhinanWorkbenchPlugin;
  proActive: boolean;
  allFiles: TFile[];
  fileSel: HTMLSelectElement;
  imgCb: HTMLInputElement;
  codeCb: HTMLInputElement;
  listWrap: HTMLElement;
  statBar: HTMLElement;
  actionWrap: HTMLElement;
  checkedPaths: Set<string>;
  getState: () => { centerFile: TFile; stripImages: boolean; stripCode: boolean };
  setCenter: (f: TFile) => void;
  setStripImages: (v: boolean) => void;
  setStripCode: (v: boolean) => void;
  onRefresh: () => void;
}

function bindContextBundlerLogic(d: BundlerDeps): void {
  const buildBundleText = async (): Promise<{ text: string; fileCount: number; tokens: number }> => {
    const { stripImages, stripCode } = d.getState();
    const parts: string[] = [];
    for (const p of d.checkedPaths) {
      const f = d.plugin.app.vault.getAbstractFileByPath(p);
      if (!(f instanceof TFile)) continue;
      const raw = await d.plugin.app.vault.cachedRead(f);
      const clean = compressMarkdownForContext(raw, stripImages, stripCode);
      parts.push(`=== 笔记：${f.path} ===\n${clean}`);
    }
    const text = parts.join("\n\n---\n\n");
    return { text, fileCount: parts.length, tokens: estimateTokens(text) };
  };

  const updateStats = async () => {
    const res = await buildBundleText();
    d.statBar.setText(`📊 已勾选 ${res.fileCount} 篇笔记 · 精简后约 ${res.tokens.toLocaleString()} Tokens（相比让 AI 扫描全库大幅省流提速）`);
  };

  const renderCandidates = () => {
    const { centerFile } = d.getState();
    d.listWrap.empty();
    d.checkedPaths.clear();
    const neighbors = findLinkedNeighborFiles(d.plugin.app, centerFile);
    const sameFolder = d.allFiles.filter((f) => f.path !== centerFile.path && f.parent?.path === centerFile.parent?.path).slice(0, 6);
    const extras = [...neighbors, ...sameFolder.filter((f) => !neighbors.some((n) => n.path === f.path))];
    const candidates = [centerFile, ...extras.slice(0, d.proActive ? 15 : 3)];

    candidates.forEach((f, idx) => {
      if (idx === 0 || neighbors.some((n) => n.path === f.path)) d.checkedPaths.add(f.path);
      const chip = d.listWrap.createEl("label", { cls: "zn-folder-chip zn-check-chip" });
      const cb = chip.createEl("input", { attr: { type: "checkbox" } });
      cb.checked = d.checkedPaths.has(f.path);
      const badge = idx === 0 ? "★核心" : neighbors.some((n) => n.path === f.path) ? "🔗双链" : "📁同目录";
      chip.createSpan({ text: `[${badge}] ${f.basename}` });
      cb.addEventListener("change", () => {
        if (cb.checked) d.checkedPaths.add(f.path);
        else d.checkedPaths.delete(f.path);
        void updateStats();
      });
    });
    void updateStats();
  };

  d.fileSel.addEventListener("change", () => {
    const f = d.plugin.app.vault.getAbstractFileByPath(d.fileSel.value);
    if (f instanceof TFile) { d.setCenter(f); renderCandidates(); }
  });
  d.imgCb.addEventListener("change", () => { d.setStripImages(d.imgCb.checked); void updateStats(); });
  d.codeCb.addEventListener("change", () => { d.setStripCode(d.codeCb.checked); void updateStats(); });

  const copyBtn = d.actionWrap.createEl("button", { cls: "zn-btn zn-btn-primary", text: "📋 复制精简上下文发给 WorkBuddy" });
  copyBtn.addEventListener("click", () => { void (async () => {
    const res = await buildBundleText();
    if (!res.text) return new Notice("请至少勾选 1 篇笔记");
    await navigator.clipboard.writeText(res.text);
    new Notice(`✅ 已复制 ${res.fileCount} 篇精简上下文（约 ${res.tokens} Tokens），直接粘贴给 WorkBuddy 即可！`, 4500);
  })(); });

  const exportFileBtn = d.actionWrap.createEl("button", {
    cls: `zn-btn ${d.proActive ? "zn-btn-secondary" : "zn-btn-pro"}`,
    text: d.proActive ? "💾 生成 _ai_context.md 精准投喂文件" : "💎 生成 _ai_context.md [Pro]",
  });
  exportFileBtn.addEventListener("click", () => { void (async () => {
    if (!d.proActive) return d.plugin.openProUpgrade("生成 _ai_context.md 精准投喂文件", d.onRefresh);
    const res = await buildBundleText();
    if (!res.text) return new Notice("请至少勾选 1 篇笔记");
    const root = (d.plugin.settings.templateInstallRoot || "指南工作台空间").trim();
    const outPath = normalizePath(root ? `${root}/_ai_context.md` : "_ai_context.md");
    if (root && !d.plugin.app.vault.getAbstractFileByPath(normalizePath(root))) {
      await d.plugin.app.vault.createFolder(normalizePath(root));
    }
    const exist = d.plugin.app.vault.getAbstractFileByPath(outPath);
    if (exist instanceof TFile) await d.plugin.app.vault.modify(exist, res.text);
    else await d.plugin.app.vault.create(outPath, res.text);
    new Notice(`✅ 已输出至「${outPath}」（约 ${res.tokens} Tokens），让 WorkBuddy 只读此文件即可！`, 5000);
  })(); });

  renderCandidates();
}
