import { ItemView, Notice, TFile, WorkspaceLeaf, normalizePath } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";
import { extractDateKeyFromNote } from "../services/vaultScanner";
import { formatDateYYYYMMDD } from "../utils/pinyin";

export const VIEW_TYPE_ZHINAN_CALENDAR = "zhinan-big-calendar-view";

interface DayNotePill {
  file: TFile;
  title: string;
  folder: string;
}

export class ZhinanBigCalendarView extends ItemView {
  private plugin: ZhinanWorkbenchPlugin;
  private currentMonth: Date = new Date();
  private selectedFolder = "";

  constructor(leaf: WorkspaceLeaf, plugin: ZhinanWorkbenchPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string { return VIEW_TYPE_ZHINAN_CALENDAR; }
  getDisplayText(): string { return "指南全屏大挂历"; }
  getIcon(): string { return "calendar"; }

  async onOpen(): Promise<void> { this.render(); }
  async onClose(): Promise<void> { this.contentEl.empty(); }
  refresh(): void { this.render(); }

  private collectMonthData(): { dayMap: Map<string, DayNotePill[]>; folders: string[]; monthCount: number } {
    const files = this.app.vault.getMarkdownFiles();
    const dayMap = new Map<string, DayNotePill[]>();
    const folderSet = new Set<string>();
    const ymPrefix = `${this.currentMonth.getFullYear()}-${String(this.currentMonth.getMonth() + 1).padStart(2, "0")}`;
    let monthCount = 0;

    for (const file of files) {
      const folder = file.parent?.path && file.parent.path !== "/" ? file.parent.path : "根目录";
      folderSet.add(folder);
      if (this.selectedFolder && folder !== this.selectedFolder) continue;

      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache?.frontmatter as Record<string, unknown> | undefined;
      const fmDate: unknown = fm?.date ?? fm?.created ?? fm?.["创建日期"] ?? fm?.["日期"];
      const { dateKey } = extractDateKeyFromNote(file.basename, fmDate, file.stat.ctime);
      if (!dateKey.startsWith(ymPrefix)) continue;

      monthCount++;
      const list = dayMap.get(dateKey) || [];
      list.push({ file, title: typeof fm?.title === "string" && fm.title.trim() ? fm.title : file.basename, folder });
      dayMap.set(dateKey, list);
    }
    return { dayMap, folders: Array.from(folderSet).sort(), monthCount };
  }

  private render(): void {
    const container = this.contentEl;
    container.empty();
    container.addClass("zn-bigcal-root");

    const proActive = isProActive(this.plugin.settings);
    const { dayMap, folders, monthCount } = this.collectMonthData();
    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();

    const shell = container.createDiv({ cls: "zn-bigcal-shell" });
    const topbar = shell.createDiv({ cls: "zn-bigcal-topbar" });

    const left = topbar.createDiv({ cls: "zn-bigcal-title-group" });
    left.createEl("h2", { text: `📅 ${year}年 ${month + 1}月 · 笔记大挂历` });
    left.createSpan({ cls: "zn-stat-chip", text: `本月记录 ${monthCount} 篇` });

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

    const prevBtn = controls.createEl("button", { cls: "zn-btn zn-btn-secondary zn-btn-sm", text: "‹ 上月" });
    const todayBtn = controls.createEl("button", { cls: "zn-btn zn-btn-secondary zn-btn-sm", text: "本月" });
    const nextBtn = controls.createEl("button", { cls: "zn-btn zn-btn-secondary zn-btn-sm", text: "下月 ›" });

    prevBtn.addEventListener("click", () => { this.currentMonth = new Date(year, month - 1, 1); this.render(); });
    todayBtn.addEventListener("click", () => { const n = new Date(); this.currentMonth = new Date(n.getFullYear(), n.getMonth(), 1); this.render(); });
    nextBtn.addEventListener("click", () => { this.currentMonth = new Date(year, month + 1, 1); this.render(); });

    if (!proActive) {
      const banner = shell.createDiv({ cls: "zn-pro-inline-banner" });
      banner.createSpan({ text: "💎 当前为全屏大挂历预览模式（免费版展示前 7 天），解锁 Pro 畅享整月全景视图、点击直达与任意日期快速新建！" });
      const btn = banner.createEl("button", { cls: "zn-btn zn-btn-pro zn-btn-sm", text: "立即解锁 Pro" });
      btn.addEventListener("click", () => this.plugin.openProUpgrade("全屏大挂历视图", () => this.render()));
    }

    this.renderCalendarGrid(shell, year, month, dayMap, proActive);
  }

  private renderCalendarGrid(
    shell: HTMLElement,
    year: number,
    month: number,
    dayMap: Map<string, DayNotePill[]>,
    proActive: boolean
  ): void {
    const grid = shell.createDiv({ cls: "zn-bigcal-grid" });
    ["周一", "周二", "周三", "周四", "周五", "周六", "周日"].forEach((w) => {
      grid.createDiv({ cls: "zn-bigcal-weekday", text: w });
    });

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = formatDateYYYYMMDD(new Date());

    for (let i = 0; i < startOffset; i++) {
      grid.createDiv({ cls: "zn-bigcal-cell is-pad" });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const notes = dayMap.get(dateKey) || [];
      const isLockedCell = !proActive && d > 7;
      const cell = grid.createDiv({
        cls: `zn-bigcal-cell ${dateKey === todayKey ? "is-today" : ""} ${isLockedCell ? "is-locked-cell" : ""}`,
      });

      const head = cell.createDiv({ cls: "zn-bigcal-cell-head" });
      head.createSpan({ cls: "zn-bigcal-day-num", text: String(d) });
      const addBtn = head.createEl("button", {
        cls: "zn-bigcal-add-btn",
        attr: { title: `新建 ${dateKey} 笔记` },
        text: "+",
      });
      addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!proActive) {
          this.plugin.openProUpgrade("大挂历任意日期快速新建", () => this.render());
          return;
        }
        void this.createNoteForDate(dateKey);
      });

      const list = cell.createDiv({ cls: "zn-bigcal-pills" });
      notes.slice(0, 4).forEach((item) => {
        const pill = list.createDiv({ cls: "zn-bigcal-note-pill", text: `📝 ${item.title}` });
        pill.setAttribute("title", `${item.folder} / ${item.title}`);
        pill.addEventListener("click", () => {
          if (isLockedCell) {
            this.plugin.openProUpgrade("全屏大挂历视图", () => this.render());
            return;
          }
          void this.app.workspace.getLeaf(false).openFile(item.file);
        });
      });
      if (notes.length > 4) {
        list.createDiv({ cls: "zn-muted-small", text: `+ 还有 ${notes.length - 4} 篇` });
      }
    }
  }

  private async createNoteForDate(dateKey: string): Promise<void> {
    const folder = this.selectedFolder && this.selectedFolder !== "根目录"
      ? this.selectedFolder
      : this.plugin.settings.dailyNotesFolder || "10-每日日记";
    const filePath = normalizePath(`${folder}/${dateKey}.md`);

    const parts = normalizePath(folder).split("/").filter(Boolean);
    let cur = "";
    for (const p of parts) {
      cur = cur ? `${cur}/${p}` : p;
      if (!this.app.vault.getAbstractFileByPath(cur)) await this.app.vault.createFolder(cur);
    }

    let file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof TFile)) {
      file = await this.app.vault.create(filePath, `---\ndate: ${dateKey}\ntags:\n  - 日记\n---\n\n# ${dateKey}\n\n`);
      new Notice(`已创建当日笔记：${filePath}`);
    }
    if (file instanceof TFile) {
      await this.app.workspace.getLeaf(false).openFile(file);
      this.render();
    }
  }
}
