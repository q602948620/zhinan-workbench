import { Notice, TFile } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { AIChangeRecord, computeLineDiff } from "../services/aiGuard";
import { formatTimeHHMM } from "../utils/pinyin";

export function renderAIGuardTab(
  container: HTMLElement,
  plugin: ZhinanWorkbenchPlugin,
  proActive: boolean,
  selectedPath: string | null,
  onSelectPath: (p: string | null) => void,
  onRefresh: () => void
): void {
  const guard = plugin.aiGuard;
  const changes = guard.getChanges();

  const bar = container.createDiv({ cls: "zn-ai-action-bar" });
  const snapTime = guard.getSnapshotTime();
  bar.createDiv({
    cls: "zn-muted",
    text: snapTime
      ? `📸 基线快照已覆盖 ${guard.getSnapshotCount()} 篇笔记（最近拍于 ${formatTimeHHMM(new Date(snapTime))}）· 建议在让 WorkBuddy 批量改库前点右侧先拍一次快照`
      : "📸 正在建立基线快照，点击右侧按钮可立即给全库拍安全快照。",
  });

  const snapBtn = bar.createEl("button", { cls: "zn-btn zn-btn-primary zn-btn-sm", text: "📸 给全库拍安全快照" });
  snapBtn.addEventListener("click", () => { void (async () => {
    const count = await guard.takeVaultSnapshot();
    new Notice(`📸 已为全库 ${count} 篇笔记建立安全基线快照！现在可以放心让 WorkBuddy 干活了。`, 4500);
    onRefresh();
  })(); });

  if (changes.length === 0) {
    const empty = container.createDiv({ cls: "zn-card zn-empty-state" });
    empty.setText("🛡️ 当前没有待审计的外部/AI 笔记变动。当你使用 WorkBuddy / Claude Code 修改任意笔记后，这里会自动捕获变动并提供红绿对比和一键回滚！");
    return;
  }

  const split = container.createDiv({ cls: "zn-ai-split" });
  const listPane = split.createDiv({ cls: "zn-card zn-ai-list-pane" });
  const diffPane = split.createDiv({ cls: "zn-card zn-ai-diff-pane" });

  listPane.createEl("h4", { text: `待审计变动（${changes.length} 篇）` });
  const activeRec = changes.find((c) => c.path === selectedPath) || changes[0];

  changes.forEach((rec) => {
    const row = listPane.createDiv({ cls: `zn-ai-change-row ${rec.path === activeRec.path ? "is-active" : ""}` });
    const top = row.createDiv({ cls: "zn-ai-change-top" });
    top.createSpan({ cls: "zn-note-title", text: `📝 ${rec.basename}` });
    top.createSpan({ cls: "zn-diff-counts", text: `+${rec.addedCount} / -${rec.removedCount}` });
    if (rec.yamlIssue) {
      row.createDiv({ cls: "zn-yaml-warn", text: `⚠️ ${rec.yamlIssue}` });
    }
    row.addEventListener("click", () => { onSelectPath(rec.path); onRefresh(); });
  });

  renderDiffPanel(diffPane, plugin, activeRec, proActive, onRefresh);
}

function renderDiffPanel(
  pane: HTMLElement,
  plugin: ZhinanWorkbenchPlugin,
  rec: AIChangeRecord,
  proActive: boolean,
  onRefresh: () => void
): void {
  const head = pane.createDiv({ cls: "zn-card-header" });
  head.createEl("h4", { text: `📄 ${rec.path}` });
  const btns = head.createDiv({ cls: "zn-row-actions" });

  const openBtn = btns.createEl("button", { cls: "zn-btn zn-btn-ghost zn-btn-sm", text: "打开笔记" });
  openBtn.addEventListener("click", () => {
    const f = plugin.app.vault.getAbstractFileByPath(rec.path);
    if (f instanceof TFile) void plugin.app.workspace.getLeaf(false).openFile(f);
  });

  const acceptBtn = btns.createEl("button", { cls: "zn-btn zn-btn-secondary zn-btn-sm", text: "✅ 接受改动" });
  acceptBtn.addEventListener("click", () => {
    plugin.aiGuard.acceptChange(rec.path);
    new Notice(`已确认接受「${rec.basename}」的改动`);
    onRefresh();
  });

  const rollbackBtn = btns.createEl("button", {
    cls: `zn-btn zn-btn-sm ${proActive ? "zn-btn-primary" : "zn-btn-pro"}`,
    text: proActive ? "↩️ 一键回滚原样" : "💎 一键回滚 [Pro]",
  });
  rollbackBtn.addEventListener("click", () => { void (async () => {
    if (!proActive) return plugin.openProUpgrade("AI 改动一键回滚保险箱", onRefresh);
    const ok = await plugin.aiGuard.rollbackChange(rec.path);
    if (ok) new Notice(`↩️ 已将「${rec.basename}」安全恢复到 AI 改动前的快照！`, 4000);
    onRefresh();
  })(); });

  if (rec.yamlIssue) {
    pane.createDiv({ cls: "zn-yaml-warn-box", text: `🚨 检测到 YAML 元数据异常：${rec.yamlIssue}。建议点击上方「一键回滚」或打开笔记修正 --- 分隔线。` });
  }

  const diffBox = pane.createDiv({ cls: "zn-diff-viewer" });
  const { lines } = computeLineDiff(rec.before, rec.after);
  const changedOnly = lines.filter((l) => l.kind !== "same");
  const display = proActive ? lines.slice(0, 160) : changedOnly.slice(0, 12);

  display.forEach((line) => {
    const row = diffBox.createDiv({ cls: `zn-diff-line is-${line.kind}` });
    row.setText(`${line.kind === "add" ? "+ " : line.kind === "del" ? "- " : "  "}${line.text}`);
  });

  if (!proActive && changedOnly.length > 12) {
    diffBox.createDiv({ cls: "zn-muted-small", text: `免费版预览前 12 行变动 · 解锁 Pro 查看完整上下文逐行对比与一键回滚` });
  }
}
