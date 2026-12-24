import { ItemView, Notice, TFile, WorkspaceLeaf, normalizePath } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";
import { formatDateYYYYMMDD } from "../utils/pinyin";

export const VIEW_TYPE_ZHINAN_KANBAN = "zhinan-kanban-view";

export type KanbanStatus = "待办" | "进行中" | "已完成";

export const KANBAN_COLUMNS: Array<{ id: KanbanStatus; icon: string; color: string; hint: string }> = [
  { id: "待办", icon: "📋", color: "#64748b", hint: "待开始 / 选题构思" },
  { id: "进行中", icon: "🚧", color: "#2563eb", hint: "正在推进 / 草稿撰写" },
  { id: "已完成", icon: "✅", color: "#16a34a", hint: "已完工 / 已发布归档" },
];

export function mapStatusToColumn(rawStatus: unknown): KanbanStatus {
  const s = typeof rawStatus === "string" ? rawStatus.trim().toLowerCase() : "";
  if (["进行中", "doing", "in-progress", "in progress", "在读", "写作中", "草稿", "处理中"].includes(s)) {
    return "进行中";
  }
  if (["已完成", "done", "completed", "finished", "已发布", "已读", "已掌握", "完成"].includes(s)) {
    return "已完成";
  }
  return "待办";
}

/**
 * 纯文本无损更新 Markdown 笔记的 YAML status 属性（零私有锁死，卸载插件笔记依然完好）
 */
export function updateFrontmatterStatus(content: string, newStatus: KanbanStatus): string {
  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!fmMatch) {
    return `---\nstatus: ${newStatus}\n---\n\n${content}`;
  }

  const fmBody = fmMatch[1];
  const rest = content.slice(fmMatch[0].length);
  if (/^status\s*:/m.test(fmBody)) {
    const updatedBody = fmBody.replace(/^status\s*:.*$/m, `status: ${newStatus}`);
    return `---\n${updatedBody}\n---\n${rest}`;
  }
  return `---\n${fmBody}\nstatus: ${newStatus}\n---\n${rest}`;
}

export class ZhinanKanbanView extends ItemView {
  private plugin: ZhinanWorkbenchPlugin;
  private selectedFolder = "";
  private draggingPath: string | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: ZhinanWorkbenchPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string { return VIEW_TYPE_ZHINAN_KANBAN; }
  getDisplayText(): string { return "指南无代码看板"; }
  getIcon(): string { return "kanban"; }

  async onOpen(): Promise<void> { this.render(); }
  async onClose(): Promise<void> { this.contentEl.empty(); }
  refresh(): void { this.render(); }

  private render(): void {
    const container = this.contentEl;
    container.empty();
    container.addClass("zn-kanban-root");

    const proActive = isProActive(this.plugin.settings);
    const allFiles = this.app.vault.getMarkdownFiles().sort((a, b) => b.stat.mtime - a.stat.mtime);
    const folders = Array.from(
      new Set(allFiles.map((f) => (f.parent?.path && f.parent.path !== "/" ? f.parent.path : "根目录")))
    ).sort();

    const filtered = allFiles.filter((f) => {
      const folder = f.parent?.path && f.parent.path !== "/" ? f.parent.path : "根目录";
      return !this.selectedFolder || folder === this.selectedFolder;
    });

    const grouped: Record<KanbanStatus, TFile[]> = { 待办: [], 进行中: [], 已完成: [] };
    filtered.forEach((f) => {
      const fm = this.app.metadataCache.getFileCache(f)?.frontmatter;
      grouped[mapStatusToColumn(fm?.status)].push(f);
    });

    const shell = container.createDiv({ cls: "zn-kanban-shell" });
    const topbar = shell.createDiv({ cls: "zn-bigcal-topbar" });
    const left = topbar.createDiv({ cls: "zn-bigcal-title-group" });
    left.createEl("h2", { text: "🗂️ 无代码拖拽项目看板" });
    left.createSpan({ cls: "zn-stat-chip", text: `共 ${filtered.length} 张卡片` });

    const controls = topbar.createDiv({ cls: "zn-bigcal-controls" });
    const folderSel = controls.createEl("select", { cls: "zn-select" });
    folderSel.createEl("option", { value: "", text: "📁 全部目录" });
    folders.forEach((f) => {
      const opt = folderSel.createEl("option", { value: f, text: f });
      if (f === this.selectedFolder) opt.selected = true;
    });
    folderSel.addEventListener("change", () => {
      this.selectedFolder = folderSel.value;
      this.render();
    });

    const refreshBtn = controls.createEl("button", { cls: "zn-btn zn-btn-secondary zn-btn-sm", text: "🔄 刷新" });
    refreshBtn.addEventListener("click", () => this.render());

    if (!proActive) {
      const banner = shell.createDiv({ cls: "zn-pro-inline-banner" });
      banner.createSpan({ text: "💎 免费版可预览看板结构；解锁 Pro 即可鼠标拖拽卡片、移动端快捷流转并自动回写 YAML 状态与新建项目卡！" });
      const btn = banner.createEl("button", { cls: "zn-btn zn-btn-pro zn-btn-sm", text: "立即解锁 Pro" });
      btn.addEventListener("click", () => this.plugin.openProUpgrade("无代码拖拽项目看板", () => this.render()));
    }

    const board = shell.createDiv({ cls: "zn-kanban-board" });
    KANBAN_COLUMNS.forEach((col, colIdx) => {
      this.renderColumn(board, col, colIdx, grouped[col.id], proActive);
    });
  }

  private renderColumn(
    board: HTMLElement,
    col: { id: KanbanStatus; icon: string; color: string; hint: string },
    colIdx: number,
    files: TFile[],
    proActive: boolean
  ): void {
    const colEl = board.createDiv({ cls: "zn-kanban-col" });
    colEl.addEventListener("dragover", (e) => {
      e.preventDefault();
      colEl.addClass("is-drag-over");
    });
    colEl.addEventListener("dragleave", () => colEl.removeClass("is-drag-over"));
    colEl.addEventListener("drop", (e) => { void (async () => {
      e.preventDefault();
      colEl.removeClass("is-drag-over");
      if (!proActive) {
        this.plugin.openProUpgrade("拖拽流转看板卡片", () => this.render());
        return;
      }
      const droppedPath = this.draggingPath || e.dataTransfer?.getData("text/plain");
      this.draggingPath = null;
      if (droppedPath) await this.moveFileToStatus(droppedPath, col.id);
    })(); });

    const head = colEl.createDiv({ cls: "zn-kanban-col-head" });
    head.style.borderTopColor = col.color;
    head.createSpan({ cls: "zn-kanban-col-title", text: `${col.icon} ${col.id}` });
    head.createSpan({ cls: "zn-kanban-col-count", text: String(files.length) });

    const list = colEl.createDiv({ cls: "zn-kanban-cards" });
    files.slice(0, 30).forEach((file) => {
      const card = list.createDiv({ cls: "zn-kanban-card", attr: { draggable: "true" } });
      card.addEventListener("dragstart", (e) => {
        this.draggingPath = file.path;
        e.dataTransfer?.setData("text/plain", file.path);
        card.addClass("is-dragging");
      });
      card.addEventListener("dragend", () => card.removeClass("is-dragging"));

      const title = card.createDiv({ cls: "zn-kanban-card-title", text: file.basename });
      title.addEventListener("click", () => void this.app.workspace.getLeaf(false).openFile(file));

      const meta = card.createDiv({ cls: "zn-kanban-card-meta" });
      meta.createSpan({ text: formatDateYYYYMMDD(new Date(file.stat.mtime)) });
      const moveBtns = meta.createDiv({ cls: "zn-row-actions" });
      if (colIdx > 0) {
        const leftBtn = moveBtns.createEl("button", { cls: "zn-mini-icon-btn", attr: { title: `移至「${KANBAN_COLUMNS[colIdx - 1].id}」` }, text: "←" });
        leftBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!proActive) return this.plugin.openProUpgrade("看板卡片流转", () => this.render());
          void this.moveFileToStatus(file.path, KANBAN_COLUMNS[colIdx - 1].id);
        });
      }
      if (colIdx < KANBAN_COLUMNS.length - 1) {
        const rightBtn = moveBtns.createEl("button", { cls: "zn-mini-icon-btn", attr: { title: `移至「${KANBAN_COLUMNS[colIdx + 1].id}」` }, text: "→" });
        rightBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!proActive) return this.plugin.openProUpgrade("看板卡片流转", () => this.render());
          void this.moveFileToStatus(file.path, KANBAN_COLUMNS[colIdx + 1].id);
        });
      }
    });

    const addBtn = colEl.createEl("button", { cls: "zn-btn zn-btn-ghost zn-btn-sm zn-btn-block", text: `+ 新建「${col.id}」卡片` });
    addBtn.addEventListener("click", () => {
      if (!proActive) return this.plugin.openProUpgrade("看板快速新建卡片", () => this.render());
      void this.createKanbanCard(col.id);
    });
  }

  private async moveFileToStatus(path: string, status: KanbanStatus): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return;
    const oldContent = await this.app.vault.read(file);
    const updated = updateFrontmatterStatus(oldContent, status);
    if (updated !== oldContent) {
      await this.app.vault.modify(file, updated);
      new Notice(`✅ 已将「${file.basename}」流转至「${status}」`);
    }
    window.setTimeout(() => this.render(), 120);
  }

  private async createKanbanCard(status: KanbanStatus): Promise<void> {
    const folder = this.selectedFolder && this.selectedFolder !== "根目录" ? this.selectedFolder : "";
    const stamp = `${formatDateYYYYMMDD(new Date())}-${String(Date.now()).slice(-4)}`;
    const filePath = normalizePath(folder ? `${folder}/新任务-${stamp}.md` : `新任务-${stamp}.md`);
    const file = await this.app.vault.create(
      filePath,
      `---\nstatus: ${status}\ndate: ${formatDateYYYYMMDD(new Date())}\n---\n\n# 新建任务\n\n- [ ] 在这里补充具体行动项\n`
    );
    await this.app.workspace.getLeaf(false).openFile(file);
    this.render();
  }
}
