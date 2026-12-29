import { ItemView, Notice, TFile, WorkspaceLeaf, normalizePath } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { HOME_THEMES, HomeThemeId, OnboardingPersona, ScannedTask } from "../types";

const SCENE_LABELS: Record<OnboardingPersona, { name: string; focusTip: string }> = {
  general: { name: "🧭 通用工作台", focusTip: "聚焦今日灵感、全库待办与日历沉淀" },
  work: { name: "💼 职场项目", focusTip: "优先跟进高优项目任务与会议待办" },
  student: { name: "📚 学习复习", focusTip: "按挂历追踪每日学习打卡与复盘笔记" },
  creator: { name: "✍️ 自媒体创作", focusTip: "写完一键进导出工坊，直出公众号与小红书卡片" },
};
import { isProActive } from "../services/license";
import {
  scanVaultSnapshot,
  toggleTaskInVault,
  VaultScanResult,
} from "../services/vaultScanner";
import {
  formatDateYYYYMMDD,
  getChineseWeekday,
  getGreetingByHour,
} from "../utils/pinyin";

export const VIEW_TYPE_ZHINAN_HOME = "zhinan-home-view";

type TaskFilterTab = "open" | "high" | "callout" | "done";

export class ZhinanHomeView extends ItemView {
  private plugin: ZhinanWorkbenchPlugin;
  private snapshot: VaultScanResult | null = null;
  private currentMonthDate: Date = new Date();
  private selectedDateKey: string = formatDateYYYYMMDD(new Date());
  private activeTaskTab: TaskFilterTab = "open";
  private selectedTaskFolder = "";
  private searchQuery = "";
  private isRendering = false;

  constructor(leaf: WorkspaceLeaf, plugin: ZhinanWorkbenchPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_ZHINAN_HOME;
  }

  getDisplayText(): string {
    return "指南智能首页";
  }

  getIcon(): string {
    return "home";
  }

  async onOpen(): Promise<void> {
    await this.refresh();
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }

  async refresh(): Promise<void> {
    if (this.isRendering) return;
    this.isRendering = true;
    try {
      this.snapshot = await scanVaultSnapshot(this.app, this.plugin.settings.galleryFolder);
      this.render();
    } finally {
      this.isRendering = false;
    }
  }

  private render(): void {
    const container = this.contentEl;
    container.empty();
    container.addClass("zn-home-root");

    const proActive = isProActive(this.plugin.settings);
    let themeId: HomeThemeId = this.plugin.settings.homeTheme;
    const themeMeta = HOME_THEMES.find((t) => t.id === themeId);
    if (themeMeta?.proOnly && !proActive) {
      themeId = "minimal-clean";
    }

    const wrapper = container.createDiv({
      cls: `zn-home-shell zn-theme-${themeId}`,
    });

    if (themeId === "custom-wallpaper" && this.plugin.settings.customWallpaperUrl) {
      wrapper.style.setProperty(
        "--zn-custom-wallpaper",
        `url("${this.plugin.settings.customWallpaperUrl.replace(/"/g, '\\"')}")`
      );
    }

    const snap = this.snapshot;
    if (!snap) {
      wrapper.createDiv({ cls: "zn-loading", text: "正在扫描你的知识库..." });
      return;
    }

    this.renderHero(wrapper, snap, proActive, themeId);
    this.renderSearchSection(wrapper);

    const grid = wrapper.createDiv({ cls: "zn-home-grid" });
    const widgets = this.plugin.settings.showWidgets;

    if (widgets.tasks) {
      this.renderTasksCard(grid, snap, proActive);
    }
    if (widgets.calendar) {
      this.renderCalendarCard(grid, snap);
    }
    if (widgets.pinned) {
      this.renderPinnedCard(grid);
    }
    if (widgets.recent) {
      this.renderRecentCard(grid, snap);
    }

    if (widgets.heatmap) {
      this.renderHeatmapCard(wrapper, snap, proActive);
    }
    if (widgets.gallery) {
      this.renderGalleryCard(wrapper, snap, proActive);
    }

    const footer = wrapper.createDiv({ cls: "zn-home-footer" });
    footer.createSpan({
      text: `🚀 指南工作台 v${this.plugin.manifest.version} · 本插件将持续更新优化，不断新增实用功能与云端内容`,
    });
    if (!proActive) {
      const link = footer.createEl("a", {
        cls: "zn-home-footer-link",
        text: "查看 Pro 权益 →",
        href: "#",
      });
      link.addEventListener("click", (e) => {
        e.preventDefault();
        this.plugin.openProUpgrade("持续更新与 Pro 全功能");
      });
    }
  }

  private renderHero(
    parent: HTMLElement,
    snap: VaultScanResult,
    proActive: boolean,
    activeTheme: HomeThemeId
  ): void {
    const hero = parent.createDiv({ cls: "zn-hero" });
    const now = new Date();
    const openTasksCount = snap.tasks.filter((t) => !t.completed).length;

    const topRow = hero.createDiv({ cls: "zn-hero-top" });
    const left = topRow.createDiv({ cls: "zn-hero-greeting" });
    left.createDiv( {
      cls: "zn-hero-date",
      text: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 · ${getChineseWeekday(now)}`,
    });
    const activeScene = this.plugin.settings.activeScene || "general";
    const sceneMeta = SCENE_LABELS[activeScene] || SCENE_LABELS.general;
    left.createEl("h1", {
      text: `${getGreetingByHour(now.getHours())}，${this.plugin.settings.userGreetingName || "探索者"}`,
    });
    left.createDiv( {
      cls: "zn-muted-small",
      text: `${sceneMeta.name} · ${sceneMeta.focusTip}`,
    });

    const rightControls = topRow.createDiv({ cls: "zn-hero-controls" });

    // 场景模式快捷切换（零新建文件夹）
    const sceneSelect = rightControls.createEl("select", { cls: "zn-theme-switcher" });
    (Object.keys(SCENE_LABELS) as OnboardingPersona[]).forEach((sid) => {
      const opt = sceneSelect.createEl("option", { value: sid, text: SCENE_LABELS[sid].name });
      if (sid === activeScene) opt.selected = true;
    });
    sceneSelect.addEventListener("change", () => { void (async () => {
      this.plugin.settings.activeScene = sceneSelect.value as OnboardingPersona;
      await this.plugin.saveSettings();
      new Notice(`已切换首页场景：${SCENE_LABELS[this.plugin.settings.activeScene].name}（不新建文件夹）`);
      this.render();
    })(); });

    // 皮肤快捷切换
    const themeSelect = rightControls.createEl("select", { cls: "zn-theme-switcher" });
    HOME_THEMES.forEach((t) => {
      const label = t.proOnly && !proActive ? `🎨 ${t.name} [Pro]` : `🎨 ${t.name}`;
      const opt = themeSelect.createEl("option", { value: t.id, text: label });
      if (t.id === activeTheme) opt.selected = true;
    });
    themeSelect.addEventListener("change", () => { void (async () => {
      const chosen = HOME_THEMES.find((t) => t.id === themeSelect.value);
      if (chosen?.proOnly && !proActive) {
        new Notice("该首页皮肤为 Pro 专业版专属，激活 Pro 即可解锁全部高颜值主题！");
        themeSelect.value = activeTheme;
        return;
      }
      this.plugin.settings.homeTheme = themeSelect.value as HomeThemeId;
      await this.plugin.saveSettings();
      this.render();
    })(); });

    const wizardTopBtn = rightControls.createEl("button", {
      cls: "zn-icon-btn",
      attr: { title: "打开开箱向导" },
      text: "🧭 向导",
    });
    wizardTopBtn.addEventListener("click", () => this.plugin.openOnboardingWizard());

    if (!proActive) {
      const proTopBtn = rightControls.createEl("button", {
        cls: "zn-btn zn-btn-pro zn-btn-sm",
        text: "💎 升级 Pro",
      });
      proTopBtn.addEventListener("click", () => this.plugin.openProUpgrade());
    }

    const refreshBtn = rightControls.createEl("button", {
      cls: "zn-icon-btn",
      attr: { title: "刷新首页数据" },
      text: "🔄",
    });
    refreshBtn.addEventListener("click", () => void this.refresh());

    // 指标摘要胶囊
    const statsRow = hero.createDiv({ cls: "zn-hero-stats" });
    this.createStatChip(statsRow, "📚 知识库总笔记", `${snap.totalNotes} 篇`);
    this.createStatChip(statsRow, "☑️ 未完成待办", `${openTasksCount} 项`);
    this.createStatChip(statsRow, "🔥 近 7 天活跃", `${snap.recent7DaysCount} 篇`);
    if (proActive) {
      this.createStatChip(statsRow, "💎 当前版本", "Pro 专业版", true);
    }

    // 全功能快捷启动磁贴矩阵（紧凑 5 列 × 2 行，后续新功能统一汇总于此）
    const dock = hero.createDiv({ cls: "zn-nav-dock" });
    const aiChanges = this.plugin.aiGuard?.getChanges().length || 0;
    const dockItems: Array<{
      icon: string; title: string; desc: string; tint: string;
      primary?: boolean; badge?: string; badgeAlert?: boolean; onClick: () => void;
    }> = [
      { icon: "⚡", title: "极速闪念", desc: "灵感与待办", tint: "#6366f1", primary: true, onClick: () => this.plugin.openQuickCapture(() => void this.refresh()) },
      { icon: "📅", title: "今日日记", desc: "当天复盘", tint: "#0ea5e9", onClick: () => void this.openOrCreateDailyNote(formatDateYYYYMMDD(new Date())) },
      { icon: "🎨", title: "导出工坊", desc: "公众号/小红书/PDF", tint: "#ec4899", onClick: () => this.plugin.openExportStudio(snap.recentFiles[0]) },
      { icon: "🗓️", title: "全屏挂历", desc: "按月全景笔记", tint: "#f59e0b", badge: proActive ? undefined : "PRO", onClick: () => void this.plugin.activateBigCalendarView() },
      { icon: "🗂️", title: "项目看板", desc: "无代码拖拽", tint: "#10b981", badge: proActive ? undefined : "PRO", onClick: () => void this.plugin.activateKanbanView() },
      { icon: "🤖", title: "AI 协作", desc: "护栏与省流", tint: "#8b5cf6", badge: aiChanges > 0 ? String(aiChanges) : undefined, badgeAlert: aiChanges > 0, onClick: () => void this.plugin.activateAIHubView() },
      { icon: "✨", title: "整库换装", desc: "皮肤与彩虹目录", tint: "#f97316", onClick: () => this.plugin.openMakeover() },
      { icon: "📦", title: "模板商店", desc: "精选场景包", tint: "#06b6d4", badge: proActive ? undefined : "PRO", onClick: () => this.plugin.openTemplateStore() },
      { icon: "🧹", title: "一键清理", desc: "瘦身与去重", tint: "#14b8a6", onClick: () => this.plugin.openVaultCleaner() },
      { icon: "🖼️", title: "知识图库", desc: "按笔记目录看图", tint: "#3b82f6", onClick: () => this.plugin.openVaultImageGallery() },
    ];

    dockItems.forEach((item) => {
      const tile = dock.createDiv({ cls: `zn-nav-tile ${item.primary ? "is-primary" : ""}` });
      const iconBox = tile.createDiv({ cls: "zn-nav-tile-icon", text: item.icon });
      iconBox.style.setProperty("--zn-tile-tint", item.tint);
      const info = tile.createDiv({ cls: "zn-nav-tile-info" });
      const titleRow = info.createDiv({ cls: "zn-nav-tile-title-row" });
      titleRow.createSpan({ cls: "zn-nav-tile-title", text: item.title });
      if (item.badge) {
        titleRow.createSpan({ cls: `zn-nav-tile-badge ${item.badgeAlert ? "is-alert" : ""}`, text: item.badge });
      }
      info.createDiv({ cls: "zn-nav-tile-desc", text: item.desc });
      tile.addEventListener("click", item.onClick);
    });
  }

  private createStatChip(parent: HTMLElement, label: string, value: string, accent = false): void {
    const chip = parent.createDiv({ cls: `zn-stat-chip ${accent ? "is-accent" : ""}` });
    chip.createSpan({ cls: "zn-stat-label", text: label });
    chip.createSpan({ cls: "zn-stat-value", text: value });
  }

  private renderSearchSection(parent: HTMLElement): void {
    const box = parent.createDiv({ cls: "zn-search-wrap" });
    const input = box.createEl("input", {
      cls: "zn-search-input",
      attr: {
        type: "text",
        placeholder: "🔍 快速检索库内笔记标题或路径，按回车直接打开……",
      },
      value: this.searchQuery,
    });
    const resultsEl = box.createDiv({ cls: "zn-search-results" });

    const renderMatches = () => {
      resultsEl.empty();
      const q = this.searchQuery.trim().toLowerCase();
      if (!q) {
        resultsEl.hide();
        return;
      }
      const files = this.app.vault
        .getMarkdownFiles()
        .filter((f) => f.basename.toLowerCase().includes(q) || f.path.toLowerCase().includes(q))
        .slice(0, 8);

      resultsEl.show();
      if (files.length === 0) {
        resultsEl.createDiv({ cls: "zn-search-empty", text: `未找到包含「${this.searchQuery}」的笔记` });
        return;
      }
      files.forEach((f) => {
        const row = resultsEl.createDiv({ cls: "zn-search-row" });
        row.createSpan({ cls: "zn-search-title", text: `📄 ${f.basename}` });
        row.createSpan({ cls: "zn-search-path", text: f.parent?.path && f.parent.path !== "/" ? f.parent.path : "根目录" });
        row.addEventListener("click", () => {
          void this.openFile(f);
        });
      });
    };

    input.addEventListener("input", () => {
      this.searchQuery = input.value;
      renderMatches();
    });

    input.addEventListener("keydown", (e: KeyboardEvent) => {
      if (e.key === "Enter" && this.searchQuery.trim()) {
        const q = this.searchQuery.trim().toLowerCase();
        const first = this.app.vault
          .getMarkdownFiles()
          .find((f) => f.basename.toLowerCase().includes(q) || f.path.toLowerCase().includes(q));
        if (first) {
          void this.openFile(first);
        }
      }
    });

    renderMatches();
  }

  private renderTasksCard(grid: HTMLElement, snap: VaultScanResult, proActive: boolean): void {
    const card = grid.createDiv({ cls: "zn-card zn-tasks-card" });
    const header = card.createDiv({ cls: "zn-card-header" });
    header.createEl("h3", { text: "☑️ 全库待办中心" });

    const openTotal = snap.tasks.filter((t) => !t.completed).length;
    const calloutCount = snap.tasks.filter((t) => !t.completed && t.inCallout).length;
    header.createSpan({
      cls: "zn-card-meta",
      text: calloutCount > 0 ? `未完 ${openTotal}（含提示框 ${calloutCount}）` : `未完 ${openTotal}`,
    });

    // 过滤条
    const filterBar = card.createDiv({ cls: "zn-filter-bar" });
    const tabs: Array<{ id: TaskFilterTab; label: string; pro?: boolean }> = [
      { id: "open", label: "未完成" },
      { id: "high", label: "🔥 重要" },
      { id: "callout", label: proActive ? "💬 提示框内" : "💬 提示框 [Pro]", pro: true },
      { id: "done", label: "已完成" },
    ];

    tabs.forEach((tab) => {
      const btn = filterBar.createEl("button", {
        cls: `zn-chip-btn ${this.activeTaskTab === tab.id ? "is-active" : ""}`,
        text: tab.label,
      });
      btn.addEventListener("click", () => {
        if (tab.pro && !proActive) {
          new Notice("提示框专项筛选与按文件夹过滤为 Pro 专业版功能，免费版在「未完成」中同样已为你自动展示提示框任务！");
          return;
        }
        this.activeTaskTab = tab.id;
        this.render();
      });
    });

    // Pro 文件夹筛选
    if (proActive && snap.folders.length > 1) {
      const folderSel = filterBar.createEl("select", { cls: "zn-mini-select" });
      folderSel.createEl("option", { value: "", text: "全部目录" });
      snap.folders.forEach((f) => {
        const opt = folderSel.createEl("option", { value: f, text: f });
        if (f === this.selectedTaskFolder) opt.selected = true;
      });
      folderSel.addEventListener("change", () => {
        this.selectedTaskFolder = folderSel.value;
        this.render();
      });
    }

    let filtered = snap.tasks.filter((t) => {
      if (this.selectedTaskFolder && t.folder !== this.selectedTaskFolder) return false;
      if (this.activeTaskTab === "open") return !t.completed;
      if (this.activeTaskTab === "high") return !t.completed && t.priority === "high";
      if (this.activeTaskTab === "callout") return !t.completed && t.inCallout;
      return t.completed;
    });

    // 重要待办排前面
    filtered = filtered.sort((a, b) => (a.priority === "high" ? -1 : 1) - (b.priority === "high" ? -1 : 1));

    const list = card.createDiv({ cls: "zn-task-list" });
    if (filtered.length === 0) {
      list.createDiv({
        cls: "zn-empty-state",
        text: this.activeTaskTab === "done" ? "暂无已完成待办" : "🎉 太棒了，当前筛选下没有待办事项！",
      });
      return;
    }

    filtered.slice(0, 15).forEach((task) => this.renderTaskItem(list, task));
    if (filtered.length > 15) {
      list.createDiv({
        cls: "zn-list-more",
        text: `还有 ${filtered.length - 15} 项待办，可在上方筛选目录或重要标签查看`,
      });
    }
  }

  private renderTaskItem(list: HTMLElement, task: ScannedTask): void {
    const row = list.createDiv({ cls: `zn-task-item ${task.completed ? "is-done" : ""}` });

    const cb = row.createEl("input", {
      cls: "zn-task-checkbox",
      attr: { type: "checkbox" },
    });
    cb.checked = task.completed;
    cb.addEventListener("change", () => { void (async () => {
      const ok = await toggleTaskInVault(this.app, task);
      if (ok) {
        new Notice(task.completed ? "已恢复为未完成" : "✅ 已同步勾选原笔记待办");
        await this.refresh();
      }
    })(); });

    const body = row.createDiv({ cls: "zn-task-body" });
    const titleLine = body.createDiv({ cls: "zn-task-text", text: task.text });
    titleLine.addEventListener("click", () => {
      void this.openFileAtLine(task.filePath, task.lineNumber);
    });

    const meta = body.createDiv({ cls: "zn-task-meta" });
    meta.createSpan({ cls: "zn-task-source", text: `📄 ${task.fileName}` });
    if (task.inCallout) {
      meta.createSpan({ cls: "zn-tag-pill is-callout", text: `提示框:${task.calloutType || "callout"}` });
    }
    if (task.priority === "high") {
      meta.createSpan({ cls: "zn-tag-pill is-high", text: "🔥 重要" });
    }
  }

  private renderCalendarCard(grid: HTMLElement, snap: VaultScanResult): void {
    const card = grid.createDiv({ cls: "zn-card zn-calendar-card" });
    const year = this.currentMonthDate.getFullYear();
    const month = this.currentMonthDate.getMonth();

    const header = card.createDiv({ cls: "zn-card-header" });
    header.createEl("h3", { text: `📅 笔记挂历 · ${year}年${month + 1}月` });

    const nav = header.createDiv({ cls: "zn-cal-nav" });
    const prevBtn = nav.createEl("button", { cls: "zn-mini-btn", text: "‹" });
    const todayBtn = nav.createEl("button", { cls: "zn-mini-btn", text: "今" });
    const nextBtn = nav.createEl("button", { cls: "zn-mini-btn", text: "›" });

    prevBtn.addEventListener("click", () => {
      this.currentMonthDate = new Date(year, month - 1, 1);
      this.render();
    });
    todayBtn.addEventListener("click", () => {
      const now = new Date();
      this.currentMonthDate = new Date(now.getFullYear(), now.getMonth(), 1);
      this.selectedDateKey = formatDateYYYYMMDD(now);
      this.render();
    });
    nextBtn.addEventListener("click", () => {
      this.currentMonthDate = new Date(year, month + 1, 1);
      this.render();
    });

    const weekdays = ["一", "二", "三", "四", "五", "六", "日"];
    const calGrid = card.createDiv({ cls: "zn-cal-grid" });
    weekdays.forEach((w) => calGrid.createDiv({ cls: "zn-cal-weekday", text: w }));

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // 周一为首列
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = formatDateYYYYMMDD(new Date());

    for (let i = 0; i < startOffset; i++) {
      calGrid.createDiv({ cls: "zn-cal-cell is-empty" });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const notes = snap.calendarMap.get(key) || [];
      const cell = calGrid.createDiv({
        cls: `zn-cal-cell ${key === todayKey ? "is-today" : ""} ${key === this.selectedDateKey ? "is-selected" : ""} ${
          notes.length > 0 ? "has-notes" : ""
        }`,
      });
      cell.createSpan({ cls: "zn-cal-day-num", text: String(d) });

      if (notes.length > 0) {
        const dots = cell.createDiv({ cls: "zn-cal-dots" });
        const dotCount = Math.min(notes.length, 3);
        for (let k = 0; k < dotCount; k++) {
          dots.createSpan({ cls: "zn-cal-dot" });
        }
      }

      cell.addEventListener("click", () => {
        this.selectedDateKey = key;
        this.render();
      });
    }

    // 选中日期下的笔记清单
    const daySection = card.createDiv({ cls: "zn-cal-day-notes" });
    const dayHead = daySection.createDiv({ cls: "zn-cal-day-head" });
    const dayNotes = snap.calendarMap.get(this.selectedDateKey) || [];
    dayHead.createSpan({ text: `${this.selectedDateKey}（共 ${dayNotes.length} 篇）` });

    const newDayBtn = dayHead.createEl("button", { cls: "zn-link-btn", text: "+ 新建当日日记" });
    newDayBtn.addEventListener("click", () => {
      void this.openOrCreateDailyNote(this.selectedDateKey);
    });

    if (dayNotes.length === 0) {
      daySection.createDiv({ cls: "zn-muted-small", text: "这一天还没有关联笔记（支持按日期属性/文件名/创建时间自动识别）" });
    } else {
      dayNotes.slice(0, 6).forEach((item) => {
        const row = daySection.createDiv({ cls: "zn-cal-note-row" });
        row.createSpan({ text: `📝 ${item.basename}` });
        const badgeText = item.dateSource === "frontmatter" ? "属性日期" : item.dateSource === "filename" ? "日记" : "创建时间";
        row.createSpan({ cls: "zn-mini-badge", text: badgeText });
        row.addEventListener("click", () => {
          const f = this.app.vault.getAbstractFileByPath(item.path);
          if (f instanceof TFile) void this.openFile(f);
        });
      });
    }
  }

  private renderPinnedCard(grid: HTMLElement): void {
    const card = grid.createDiv({ cls: "zn-card" });
    const header = card.createDiv({ cls: "zn-card-header" });
    header.createEl("h3", { text: "📌 置顶常用入口" });
    header.createSpan({ cls: "zn-card-meta", text: `${this.plugin.settings.pinnedFiles.length} 篇` });

    const list = card.createDiv({ cls: "zn-note-list" });
    const validPinned = this.plugin.settings.pinnedFiles
      .map((p) => this.app.vault.getAbstractFileByPath(p))
      .filter((f): f is TFile => f instanceof TFile);

    if (validPinned.length === 0) {
      list.createDiv({
        cls: "zn-empty-state",
        text: "暂无置顶笔记。在右侧「最近编辑」中点击 📌 即可把常用目录、项目总览固定到这里。",
      });
      return;
    }

    validPinned.forEach((file) => {
      const row = list.createDiv({ cls: "zn-note-row" });
      const left = row.createDiv({ cls: "zn-note-row-main" });
      left.createSpan({ cls: "zn-note-title", text: `⭐ ${file.basename}` });
      left.createSpan({ cls: "zn-note-sub", text: file.parent?.path && file.parent.path !== "/" ? file.parent.path : "根目录" });
      left.addEventListener("click", () => void this.openFile(file));

      const actions = row.createDiv({ cls: "zn-row-actions" });
      const exportBtn = actions.createEl("button", {
        cls: "zn-mini-icon-btn",
        attr: { title: "导出为公众号/小红书卡片" },
        text: "🎨",
      });
      exportBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.plugin.openExportStudio(file);
      });

      const unpinBtn = actions.createEl("button", {
        cls: "zn-mini-icon-btn",
        attr: { title: "取消置顶" },
        text: "✕",
      });
      unpinBtn.addEventListener("click", (e) => { void (async () => {
        e.stopPropagation();
        this.plugin.settings.pinnedFiles = this.plugin.settings.pinnedFiles.filter((p) => p !== file.path);
        await this.plugin.saveSettings();
        this.render();
      })(); });
    });
  }

  private renderRecentCard(grid: HTMLElement, snap: VaultScanResult): void {
    const card = grid.createDiv({ cls: "zn-card" });
    const header = card.createDiv({ cls: "zn-card-header" });
    header.createEl("h3", { text: "🕒 最近编辑" });
    header.createSpan({ cls: "zn-card-meta", text: "快速续写" });

    const list = card.createDiv({ cls: "zn-note-list" });
    if (snap.recentFiles.length === 0) {
      list.createDiv({ cls: "zn-empty-state", text: "仓库还是空的，点击上方「开箱向导」或「今日日记」开始记录吧！" });
      return;
    }

    snap.recentFiles.slice(0, 8).forEach((file) => {
      const isPinned = this.plugin.settings.pinnedFiles.includes(file.path);
      const row = list.createDiv({ cls: "zn-note-row" });
      const left = row.createDiv({ cls: "zn-note-row-main" });
      left.createSpan({ cls: "zn-note-title", text: `📄 ${file.basename}` });
      left.createSpan({
        cls: "zn-note-sub",
        text: formatDateYYYYMMDD(new Date(file.stat.mtime)),
      });
      left.addEventListener("click", () => void this.openFile(file));

      const actions = row.createDiv({ cls: "zn-row-actions" });
      const exportBtn = actions.createEl("button", {
        cls: "zn-mini-icon-btn",
        attr: { title: "一键导出公众号/小红书卡片" },
        text: "🎨",
      });
      exportBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.plugin.openExportStudio(file);
      });

      const pinBtn = actions.createEl("button", {
        cls: `zn-mini-icon-btn ${isPinned ? "is-pinned" : ""}`,
        attr: { title: isPinned ? "取消置顶" : "置顶到首页" },
        text: "📌",
      });
      pinBtn.addEventListener("click", (e) => { void (async () => {
        e.stopPropagation();
        if (isPinned) {
          this.plugin.settings.pinnedFiles = this.plugin.settings.pinnedFiles.filter((p) => p !== file.path);
        } else {
          this.plugin.settings.pinnedFiles.unshift(file.path);
        }
        await this.plugin.saveSettings();
        this.render();
      })(); });
    });
  }

  private renderHeatmapCard(parent: HTMLElement, snap: VaultScanResult, proActive: boolean): void {
    const card = parent.createDiv({ cls: "zn-card zn-wide-card zn-heatmap-card" });
    const header = card.createDiv({ cls: "zn-card-header" });
    header.createEl("h3", { text: "🔥 创作活跃热力图（近 16 周）" });
    header.createSpan({ cls: "zn-pro-tag " + (proActive ? "unlocked" : ""), text: proActive ? "PRO" : "PRO 专属" });

    const body = card.createDiv({ cls: `zn-heatmap-wrap ${proActive ? "" : "is-locked-blur"}` });
    const gridEl = body.createDiv({ cls: "zn-heatmap-grid" });

    const today = new Date();
    const totalDays = 16 * 7;
    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const key = formatDateYYYYMMDD(d);
      const count = snap.heatmapCounts.get(key) || 0;
      const level = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
      gridEl.createDiv({
        cls: `zn-heat-cell lvl-${level}`,
        attr: { title: `${key}：活跃 ${count} 篇` },
      });
    }

    if (!proActive) {
      this.renderProLockOverlay(card, "解锁 Pro 查看完整年度热力图、自定义首页皮肤与无水印小红书卡片导出");
    }
  }

  private renderGalleryCard(parent: HTMLElement, snap: VaultScanResult, proActive: boolean): void {
    const card = parent.createDiv({ cls: "zn-card zn-wide-card zn-gallery-card" });
    const header = card.createDiv({ cls: "zn-card-header" });
    header.createEl("h3", { text: "🖼️ 笔记视觉卡片墙（类 Apple Notes / 画廊视图）" });

    const controls = header.createDiv({ cls: "zn-gallery-controls" });
    const folderSel = controls.createEl("select", { cls: "zn-mini-select" });
    folderSel.createEl("option", { value: "", text: "全部目录" });
    snap.folders.forEach((f) => {
      const opt = folderSel.createEl("option", { value: f, text: f });
      if (f === this.plugin.settings.galleryFolder) opt.selected = true;
    });
    folderSel.addEventListener("change", () => { void (async () => {
      if (!proActive) {
        new Notice("按目录筛选卡片墙为 Pro 专业版功能");
        folderSel.value = "";
        return;
      }
      this.plugin.settings.galleryFolder = folderSel.value;
      await this.plugin.saveSettings();
      await this.refresh();
    })(); });

    controls.createSpan({
      cls: `zn-pro-tag ${proActive ? "unlocked" : ""}`,
      text: proActive ? "PRO" : "预览前 3 篇 · PRO 解锁全库",
    });

    const gridEl = card.createDiv({ cls: "zn-gallery-grid" });
    const displayItems = proActive ? snap.galleryItems.slice(0, 12) : snap.galleryItems.slice(0, 3);

    if (displayItems.length === 0) {
      gridEl.createDiv({ cls: "zn-empty-state", text: "当前目录下暂无笔记。" });
      return;
    }

    const accentPalette = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4"];
    displayItems.forEach((item, idx) => {
      const gCard = gridEl.createDiv({ cls: "zn-gallery-item" });
      const accent = gCard.createDiv({ cls: "zn-gallery-accent" });
      accent.style.background = accentPalette[idx % accentPalette.length];

      const inner = gCard.createDiv({ cls: "zn-gallery-body" });
      inner.createDiv({ cls: "zn-gallery-folder", text: `📁 ${item.folder}` });
      inner.createEl("h4", { cls: "zn-gallery-title", text: item.title });
      inner.createEl("p", { cls: "zn-gallery-excerpt", text: item.excerpt });

      const bottom = inner.createDiv({ cls: "zn-gallery-foot" });
      bottom.createSpan({ cls: "zn-muted-small", text: item.dateKey });
      const expBtn = bottom.createEl("button", { cls: "zn-link-btn", text: "导出卡片 →" });
      expBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.plugin.openExportStudio(item.file);
      });

      gCard.addEventListener("click", () => void this.openFile(item.file));
    });

    if (!proActive && snap.galleryItems.length > 3) {
      const upsell = card.createDiv({ cls: "zn-gallery-upsell" });
      upsell.createSpan({ text: `还有 ${snap.galleryItems.length - 3}+ 篇卡片笔记 · 激活 Pro 专业版解锁完整卡片墙与目录切换` });
      const unlockBtn = upsell.createEl("button", { cls: "zn-btn zn-btn-pro zn-btn-sm", text: "💎 立即解锁 Pro" });
      unlockBtn.addEventListener("click", () => {
        this.plugin.openProUpgrade("全库视觉卡片墙", () => void this.refresh());
      });
    }
  }

  private renderProLockOverlay(parent: HTMLElement, message: string): void {
    const overlay = parent.createDiv({ cls: "zn-pro-overlay" });
    overlay.createDiv({ cls: "zn-pro-overlay-text", text: `💎 ${message}` });
    const btn = overlay.createEl("button", { cls: "zn-btn zn-btn-pro zn-btn-sm", text: "💎 查看 Pro 权益 / 立即激活" });
    btn.addEventListener("click", () => {
      this.plugin.openProUpgrade("年度创作活跃热力图", () => void this.refresh());
    });
  }

  private async openFile(file: TFile): Promise<void> {
    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file);
  }

  private async openFileAtLine(filePath: string, lineNumber: number): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof TFile)) return;
    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file, { eState: { line: lineNumber } });
  }

  private async openOrCreateDailyNote(dateKey: string): Promise<void> {
    const folder = this.plugin.settings.dailyNotesFolder || "10-每日日记";
    const filePath = normalizePath(`${folder}/${dateKey}.md`);

    const parts = normalizePath(folder).split("/");
    let cur = "";
    for (const part of parts) {
      if (!part) continue;
      cur = cur ? `${cur}/${part}` : part;
      if (!this.app.vault.getAbstractFileByPath(cur)) {
        await this.app.vault.createFolder(cur);
      }
    }

    let file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof TFile)) {
      file = await this.app.vault.create(
        filePath,
        `---\ndate: ${dateKey}\ntags:\n  - 日记\n---\n\n# ${dateKey} 今日笔记\n\n> [!tip] 今日最重要的 3 件事\n> - [ ] \n\n## 随手记录\n- \n`
      );
      new Notice(`已创建日记：${filePath}`);
    }

    if (file instanceof TFile) {
      await this.openFile(file);
    }
  }
}
