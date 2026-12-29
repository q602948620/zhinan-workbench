import { App, Notice } from "obsidian";
import { openFileByPath, trashPathsSafely } from "../services/vaultCleanerActions";
import { deduplicateGroupsSafely } from "../services/vaultCleanerDupes";
import { formatBytes } from "../services/vaultCleanerLogic";
import { VaultCleanerReport } from "../services/vaultCleanerTypes";

function renderProGate(body: HTMLElement, title: string, desc: string, onUpgrade: (feat: string) => void): void {
  const box = body.createDiv({ cls: "zn-cleaner-pro-gate" });
  box.createDiv({ cls: "zn-cleaner-pro-title", text: `💎 ${title}` });
  box.createDiv({ cls: "zn-cleaner-pro-desc", text: desc });
  const btn = box.createEl("button", { cls: "zn-btn zn-btn-pro", text: "立即开通 Pro 解锁全部深度体检" });
  btn.addEventListener("click", () => onUpgrade(title));
}

export function renderProCleanerTab(
  app: App, body: HTMLElement, tab: "duplicates" | "health", report: VaultCleanerReport,
  proActive: boolean, onDone: () => void, onUpgrade: (feat: string) => void
): void {
  if (tab === "duplicates") {
    const dupBytes = report.duplicates.reduce((s, g) => s + g.savableBytes, 0);
    if (!proActive) {
      renderProGate(body, "SHA-256 重复附件一键去重", `本次扫描已发现 ${report.duplicates.length} 组字节完全一致的重复附件（可释放 ${formatBytes(dupBytes)}）。升级 Pro 后可一键合并保留主文件，并自动重写所有笔记与白板中的引用双链，绝不破图！`, onUpgrade);
      return;
    }
    if (report.duplicates.length === 0) { body.createDiv({ cls: "zn-cleaner-empty", text: "🎉 太棒了！库内没有发现内容完全重复的附件。" }); return; }
    const bar = body.createDiv({ cls: "zn-cleaner-bar" });
    bar.createSpan({ cls: "zn-muted-small", text: `共 ${report.duplicates.length} 组重复附件，预计释放 ${formatBytes(dupBytes)}` });
    const dedupBtn = bar.createEl("button", { cls: "zn-btn zn-btn-primary zn-btn-sm", text: "⚡ 一键合并去重并重写双链" });
    dedupBtn.addEventListener("click", () => { void (async () => {
      dedupBtn.disabled = true; dedupBtn.setText("正在重写引用并清理副本...");
      const res = await deduplicateGroupsSafely(app, report.duplicates);
      new Notice(`✅ 已合并 ${res.trashed} 个重复副本、自动更新 ${res.updatedNotes} 篇笔记，释放 ${formatBytes(res.savedBytes)}！`);
      onDone();
    })(); });
    const list = body.createDiv({ cls: "zn-cleaner-list" });
    for (const g of report.duplicates) {
      const card = list.createDiv({ cls: "zn-cleaner-dup" });
      const head = card.createDiv({ cls: "zn-cleaner-dup-head" });
      head.createSpan({ cls: "zn-cleaner-title", text: `保留主文件：${g.keepName}` });
      head.createSpan({ cls: "zn-cleaner-pill", text: `可省 ${formatBytes(g.savableBytes)}` });
      card.createDiv({ cls: "zn-cleaner-sub", text: `主路径：${g.keepPath}` });
      card.createDiv({ cls: "zn-cleaner-sub is-warn", text: `待合并副本（${g.redundantPaths.length} 个）：${g.redundantPaths.join(" ｜ ")}` });
    }
    return;
  }
  if (!proActive) {
    renderProGate(body, "失效断链与 Top 20 大文件体检", `已检测到 ${report.brokenLinks.length} 篇含断链的笔记，并已排序库内体积最大的 20 个文件（全库总重 ${formatBytes(report.totalSize)}）。升级 Pro 即可逐项定位、一键跳转修复与瘦身！`, onUpgrade);
    return;
  }
  const sec1 = body.createDiv({ cls: "zn-cleaner-sec" });
  sec1.createDiv({ cls: "zn-cleaner-sec-h", text: `🔗 失效断链（${report.brokenLinks.length} 篇笔记）` });
  if (report.brokenLinks.length === 0) sec1.createDiv({ cls: "zn-muted-small", text: "🎉 恭喜！全库所有双链均正常有效。" });
  for (const b of report.brokenLinks.slice(0, 30)) {
    const r = sec1.createDiv({ cls: "zn-cleaner-row" });
    const info = r.createDiv({ cls: "zn-cleaner-info" });
    const t = info.createDiv({ cls: "zn-cleaner-title is-link", text: b.sourceName });
    t.addEventListener("click", () => { void openFileByPath(app, b.sourcePath); });
    info.createDiv({ cls: "zn-cleaner-sub", text: `缺失目标：${b.targets.slice(0, 5).join("、")}${b.targets.length > 5 ? " 等" : ""}` });
    r.createSpan({ cls: "zn-cleaner-pill", text: `${b.targets.length} 处` });
  }
  const sec2 = body.createDiv({ cls: "zn-cleaner-sec" });
  sec2.createDiv({ cls: "zn-cleaner-sec-h", text: `📦 体积 Top 20 大文件（全库共 ${formatBytes(report.totalSize)}）` });
  for (const lf of report.largeFiles) {
    const r = sec2.createDiv({ cls: "zn-cleaner-row" });
    const info = r.createDiv({ cls: "zn-cleaner-info" });
    const t = info.createDiv({ cls: "zn-cleaner-title is-link", text: lf.name });
    t.addEventListener("click", () => { void openFileByPath(app, lf.path); });
    info.createDiv({ cls: "zn-cleaner-sub", text: lf.path });
    r.createSpan({ cls: "zn-cleaner-pill", text: formatBytes(lf.size) });
    const del = r.createEl("button", { cls: "zn-btn zn-btn-sm", text: "回收站" });
    del.addEventListener("click", () => { void (async () => { await trashPathsSafely(app, [lf.path]); new Notice(`已移入回收站：${lf.name}`); onDone(); })(); });
  }
}
