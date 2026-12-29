import { App, Notice } from "obsidian";
import { openFileByPath, trashPathsSafely } from "../services/vaultCleanerActions";
import { formatBytes } from "../services/vaultCleanerLogic";
import { VaultCleanerReport } from "../services/vaultCleanerTypes";

interface FreeTabItem { path: string; title: string; sub: string; badge: string; canOpen: boolean; }

function renderCheckableList(
  app: App, body: HTMLElement, items: FreeTabItem[], emptyText: string,
  btnLabel: string, onDone: () => void
): void {
  if (items.length === 0) {
    body.createDiv({ cls: "zn-cleaner-empty", text: emptyText });
    return;
  }
  const selected = new Set<string>(items.map((x) => x.path));
  const bar = body.createDiv({ cls: "zn-cleaner-bar" });
  const left = bar.createDiv({ cls: "zn-cleaner-bar-left" });
  const selAllBtn = left.createEl("button", { cls: "zn-btn zn-btn-sm", text: "取消全选" });
  const countEl = left.createSpan({ cls: "zn-muted-small", text: `已选 ${selected.size} / ${items.length} 项` });
  const runBtn = bar.createEl("button", { cls: "zn-btn zn-btn-danger zn-btn-sm", text: btnLabel });

  const listEl = body.createDiv({ cls: "zn-cleaner-list" });
  const boxes: HTMLInputElement[] = [];
  const syncCount = () => {
    countEl.setText(`已选 ${selected.size} / ${items.length} 项`);
    selAllBtn.setText(selected.size === items.length ? "取消全选" : "全选当前");
    runBtn.disabled = selected.size === 0;
  };
  for (const it of items) {
    const row = listEl.createDiv({ cls: "zn-cleaner-row" });
    const cb = row.createEl("input", { cls: "zn-cleaner-cb", attr: { type: "checkbox" } });
    cb.checked = true;
    cb.addEventListener("change", () => { if (cb.checked) selected.add(it.path); else selected.delete(it.path); syncCount(); });
    boxes.push(cb);
    const info = row.createDiv({ cls: "zn-cleaner-info" });
    const titleEl = info.createEl("div", { cls: it.canOpen ? "zn-cleaner-title is-link" : "zn-cleaner-title", text: it.title });
    if (it.canOpen) titleEl.addEventListener("click", () => { void openFileByPath(app, it.path); });
    info.createDiv({ cls: "zn-cleaner-sub", text: it.sub });
    row.createSpan({ cls: "zn-cleaner-pill", text: it.badge });
  }
  selAllBtn.addEventListener("click", () => {
    const check = selected.size < items.length;
    selected.clear();
    boxes.forEach((b, idx) => { b.checked = check; if (check) selected.add(items[idx].path); });
    syncCount();
  });
  runBtn.addEventListener("click", () => { void (async () => {
    runBtn.disabled = true; runBtn.setText("正在安全移入回收站...");
    const res = await trashPathsSafely(app, Array.from(selected));
    new Notice(`✅ 已将 ${res.count} 项移入回收站（释放 ${formatBytes(res.freedBytes)}，可随时还原）`);
    onDone();
  })(); });
}

export function renderFreeCleanerTab(
  app: App, body: HTMLElement, tab: "orphans" | "emptyNotes" | "emptyFolders", report: VaultCleanerReport, onDone: () => void
): void {
  if (tab === "orphans") {
    renderCheckableList(app, body, report.orphans.map((x) => ({ path: x.path, title: x.name, sub: x.path, badge: formatBytes(x.size), canOpen: true })), "🎉 太干净了！没有发现未被引用的孤立图片或附件。", "🗑️ 选中项移入回收站", onDone);
  } else if (tab === "emptyNotes") {
    renderCheckableList(app, body, report.emptyNotes.map((x) => ({ path: x.path, title: x.name, sub: x.path, badge: x.reason, canOpen: true })), "🎉 很整洁！没有发现纯空笔记或空白未命名草稿。", "🗑️ 选中空笔记移入回收站", onDone);
  } else {
    renderCheckableList(app, body, report.emptyFolders.map((x) => ({ path: x.path, title: x.path, sub: `目录深度 ${x.depth} 层 · 无任何文件`, badge: "空目录", canOpen: false })), "🎉 很整洁！库内没有多余的空文件夹。", "🗑️ 选中空目录移入回收站", onDone);
  }
}
