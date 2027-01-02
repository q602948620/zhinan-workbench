import { Editor, MarkdownView, Notice, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import { DEFAULT_SETTINGS, ZhinanSettings } from "./types";
import { ZhinanSettingTab } from "./settings";
import { ensureDeviceId, recheckLicenseSilently } from "./services/license";
import { VIEW_TYPE_ZHINAN_HOME, ZhinanHomeView } from "./views/HomeView";
import { VIEW_TYPE_ZHINAN_CALENDAR, ZhinanBigCalendarView } from "./views/BigCalendarView";
import { VIEW_TYPE_ZHINAN_KANBAN, ZhinanKanbanView } from "./views/KanbanView";
import { VIEW_TYPE_ZHINAN_AI_HUB, ZhinanAIHubView } from "./views/AIHubView";
import { VIEW_TYPE_ZHINAN_WECHAT_LIVE, ZhinanWechatLiveView } from "./views/WechatLiveView";
import { AIChangeGuardService } from "./services/aiGuard";
import { ZhinanSlashMenu } from "./editor/SlashMenu";
import { FloatingToolbarController } from "./editor/FloatingToolbar";
import { CalloutBuilderModal } from "./editor/CalloutModal";
import { OnboardingModal } from "./modals/OnboardingModal";
import { QuickCaptureModal } from "./modals/QuickCaptureModal";
import { ExportStudioModal } from "./modals/ExportStudioModal";
import { TemplateStoreModal } from "./modals/TemplateStoreModal";
import { ItemStyleModal } from "./modals/ItemStyleModal";
import { MakeoverModal } from "./modals/MakeoverModal";
import { ProUpgradeModal } from "./modals/ProUpgradeModal";
import { VaultCleanerModal } from "./modals/VaultCleanerModal";
import { VaultGalleryModal } from "./modals/VaultGalleryModal";
import {
  FileExplorerStyleController,
  migrateItemStylesOnRename,
} from "./services/fileExplorerStyle";
import { getParentPath, migrateCustomSortOnRename } from "./services/customSortLogic";
import { registerFileExplorerDragSort, runSortActionForPath } from "./services/fileExplorerDrag";
import { ImageViewerController } from "./services/imageViewerController";

export default class ZhinanWorkbenchPlugin extends Plugin {
  settings: ZhinanSettings = { ...DEFAULT_SETTINGS };
  aiGuard!: AIChangeGuardService;
  private floatingToolbar: FloatingToolbarController | null = null;
  private fileStyleController: FileExplorerStyleController | null = null;
  private imageViewerController: ImageViewerController | null = null;
  private refreshTimer: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();
    ensureDeviceId(this.settings);
    await this.saveSettings();

    this.aiGuard = new AIChangeGuardService(this.app);

    this.registerView(VIEW_TYPE_ZHINAN_HOME, (leaf) => new ZhinanHomeView(leaf, this));
    this.registerView(VIEW_TYPE_ZHINAN_CALENDAR, (leaf) => new ZhinanBigCalendarView(leaf, this));
    this.registerView(VIEW_TYPE_ZHINAN_KANBAN, (leaf) => new ZhinanKanbanView(leaf, this));
    this.registerView(VIEW_TYPE_ZHINAN_AI_HUB, (leaf) => new ZhinanAIHubView(leaf, this));
    this.registerView(VIEW_TYPE_ZHINAN_WECHAT_LIVE, (leaf) => new ZhinanWechatLiveView(leaf, this));
    this.registerEditorSuggest(new ZhinanSlashMenu(this.app, this));

    this.floatingToolbar = new FloatingToolbarController(this);
    this.floatingToolbar.mount();

    this.fileStyleController = new FileExplorerStyleController(this);
    this.fileStyleController.mount();
    registerFileExplorerDragSort(this);
    this.imageViewerController = new ImageViewerController(this);
    this.imageViewerController.mount();

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        menu.addItem((item) => {
          item
            .setTitle("设置图标与颜色（指南工作台）")
            .setIcon("palette")
            .onClick(() => new ItemStyleModal(this.app, this, file).open());
        });
        if (this.settings.itemStyles?.[file.path]) {
          menu.addItem((item) => {
            item
              .setTitle("清除自定义图标与颜色")
              .setIcon("eraser")
              .onClick(() => { void (async () => {
                delete this.settings.itemStyles[file.path];
                await this.saveSettings();
                this.refreshFileExplorerStyles();
              })(); });
          });
        }
        if (this.settings.enableCustomSort !== false) {
          menu.addItem((item) => item.setTitle("置顶到最前（自由排序）").setIcon("arrow-up-to-line").onClick(() => void runSortActionForPath(this, file.path, "top")));
          menu.addItem((item) => item.setTitle("上移一位").setIcon("arrow-up").onClick(() => void runSortActionForPath(this, file.path, "up")));
          menu.addItem((item) => item.setTitle("下移一位").setIcon("arrow-down").onClick(() => void runSortActionForPath(this, file.path, "down")));
          if (this.settings.customSortOrder?.[getParentPath(file.path)]?.length) {
            menu.addItem((item) => item.setTitle("恢复该目录默认排序").setIcon("rotate-ccw").onClick(() => void runSortActionForPath(this, file.path, "reset")));
          }
        }
      })
    );

    this.addRibbonIcon("home", "打开指南智能首页", () => {
      void this.activateHomeView();
    });
    this.addRibbonIcon("sparkles", "打开多端导出工坊（小红书卡片/Word/PDF）", () => {
      this.openExportStudio();
    });
    this.addRibbonIcon("send", "公众号实时排版（右侧栏弹出）", () => {
      void this.activateWechatLiveView(true);
    });
    this.addRibbonIcon("bot", "打开 AI 协作专栏（WorkBuddy 护栏中心）", () => {
      void this.activateAIHubView();
    });
    this.addRibbonIcon("eraser", "知识库一键清理体检中心", () => {
      this.openVaultCleaner();
    });

    this.registerCommands();
    this.addSettingTab(new ZhinanSettingTab(this.app, this));

    this.registerEvent(this.app.vault.on("create", () => this.scheduleHomeRefresh()));
    this.registerEvent(
      this.app.vault.on("modify", (file) => { void (async () => {
        if (file instanceof TFile && file.extension === "md") {
          await this.aiGuard.onFileModified(file);
        }
        this.scheduleHomeRefresh();
      })(); })
    );
    this.registerEvent(this.app.vault.on("delete", () => this.scheduleHomeRefresh()));
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => { void (async () => {
        const sChanged = migrateItemStylesOnRename(this.settings.itemStyles, oldPath, file.path);
        const oChanged = migrateCustomSortOnRename(this.settings.customSortOrder, oldPath, file.path);
        if (sChanged || oChanged) {
          await this.saveSettings();
        }
        this.refreshFileExplorerStyles();
        this.scheduleHomeRefresh();
      })(); })
    );

    this.app.workspace.onLayoutReady(() => {
      void this.aiGuard.takeVaultSnapshot();
      void this.runSilentLicenseCheck();
      this.refreshFileExplorerStyles();
      if (!this.settings.hasCompletedOnboarding) {
        this.openOnboardingWizard();
      } else if (this.settings.openHomeOnStartup) {
        void this.activateHomeView();
      }
    });
  }

  onunload(): void {
    this.floatingToolbar?.unmount();
    this.floatingToolbar = null;
    this.fileStyleController?.unmount();
    this.fileStyleController = null;
    this.imageViewerController?.unmount();
    this.imageViewerController = null;
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  private registerCommands(): void {
    this.addCommand({ id: "open-home", name: "打开指南智能首页", callback: () => void this.activateHomeView() });
    this.addCommand({ id: "open-big-calendar", name: "打开全屏大挂历视图", callback: () => void this.activateBigCalendarView() });
    this.addCommand({ id: "open-kanban", name: "打开无代码拖拽项目看板", callback: () => void this.activateKanbanView() });
    this.addCommand({ id: "open-makeover", name: "1 秒整库换装魔法（首页 + 彩虹文件夹）", callback: () => this.openMakeover() });
    this.addCommand({ id: "open-vault-cleaner", name: "知识库一键清理体检中心（孤立附件/空笔记/去重）", callback: () => this.openVaultCleaner() });
    this.addCommand({ id: "open-vault-gallery", name: "打开知识库图库中心（按笔记目录看图与缩放）", callback: () => this.openVaultImageGallery() });
    this.addCommand({ id: "open-ai-hub", name: "打开 AI 协作专栏（WorkBuddy 护栏中心）", callback: () => void this.activateAIHubView() });
    this.addCommand({ id: "open-pro-upgrade", name: "查看指南工作台 Pro 权益与激活", callback: () => this.openProUpgrade() });
    this.addCommand({ id: "quick-capture", name: "极速闪念记录（快速写入收件箱/日记）", callback: () => this.openQuickCapture() });
    this.addCommand({ id: "open-export-studio", name: "打开多端导出工坊（公众号富文本 / 小红书卡片）", callback: () => this.openExportStudio() });
    this.addCommand({ id: "open-wechat-live", name: "打开公众号排版右侧栏（不打断浏览笔记）", callback: () => void this.activateWechatLiveView() });
    this.addCommand({ id: "open-template-store", name: "打开云端场景模板商店", callback: () => this.openTemplateStore() });
    this.addCommand({ id: "open-onboarding", name: "打开新手开箱初始化向导", callback: () => this.openOnboardingWizard() });
    this.addCommand({
      id: "open-callout-builder",
      name: "可视化插入高颜值提示框（Callout）",
      editorCallback: (editor: Editor) => new CalloutBuilderModal(this.app, this, editor, editor.getSelection()).open(),
    });
  }

  async activateHomeView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_HOME);
    let leaf: WorkspaceLeaf | null = existing.length > 0 ? existing[0] : null;
    if (!leaf) {
      leaf = this.app.workspace.getLeaf(false);
      await leaf.setViewState({ type: VIEW_TYPE_ZHINAN_HOME, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof ZhinanHomeView) await leaf.view.refresh();
  }

  async activateBigCalendarView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_CALENDAR);
    const leaf = existing.length > 0 ? existing[0] : this.app.workspace.getLeaf(false);
    await leaf.setViewState({ type: VIEW_TYPE_ZHINAN_CALENDAR, active: true });
    await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof ZhinanBigCalendarView) leaf.view.refresh();
  }

  async activateKanbanView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_KANBAN);
    const leaf = existing.length > 0 ? existing[0] : this.app.workspace.getLeaf(false);
    await leaf.setViewState({ type: VIEW_TYPE_ZHINAN_KANBAN, active: true });
    await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof ZhinanKanbanView) leaf.view.refresh();
  }

  async activateAIHubView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_AI_HUB);
    const leaf = existing.length > 0 ? existing[0] : this.app.workspace.getLeaf(false);
    await leaf.setViewState({ type: VIEW_TYPE_ZHINAN_AI_HUB, active: true });
    await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof ZhinanAIHubView) leaf.view.refresh();
  }

  async activateWechatLiveView(toggle = false): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_WECHAT_LIVE);
    if (existing.length > 0) {
      const leaf = existing[0];
      const rightSplit = this.app.workspace.rightSplit;
      if (toggle && rightSplit && !rightSplit.collapsed) {
        rightSplit.collapse();
        return;
      }
      await this.app.workspace.revealLeaf(leaf);
      if (leaf.view instanceof ZhinanWechatLiveView) await leaf.view.syncActiveFile();
      return;
    }
    const leaf = this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE_ZHINAN_WECHAT_LIVE, active: true });
    await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof ZhinanWechatLiveView) await leaf.view.syncActiveFile();
  }

  openQuickCapture(onSaved?: () => void): void { new QuickCaptureModal(this.app, this, onSaved).open(); }
  openOnboardingWizard(): void { new OnboardingModal(this.app, this).open(); }
  openTemplateStore(): void { new TemplateStoreModal(this.app, this).open(); }
  openMakeover(): void { new MakeoverModal(this.app, this).open(); }
  openVaultCleaner(): void { new VaultCleanerModal(this.app, this).open(); }
  openVaultImageGallery(): void { new VaultGalleryModal(this.app).open(); }
  openProUpgrade(triggerFeature = "", onActivated?: () => void): void {
    new ProUpgradeModal(this.app, this, triggerFeature, onActivated).open();
  }

  openExportStudio(file?: TFile): void {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const target = file ?? view?.file ?? this.app.workspace.getActiveFile() ?? undefined;
    if (!target && this.app.vault.getMarkdownFiles().length === 0) {
      new Notice("请先创建至少一篇 Markdown 笔记再使用导出工坊。");
      return;
    }
    new ExportStudioModal(this.app, this, target).open();
  }

  refreshFileExplorerStyles(): void {
    this.fileStyleController?.scheduleApply();
    this.imageViewerController?.syncBodyClass();
    this.floatingToolbar?.refresh();
  }

  refreshHomeViews(): void {
    this.refreshFileExplorerStyles();
    this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_HOME).forEach((leaf) => {
      if (leaf.view instanceof ZhinanHomeView) void leaf.view.refresh();
    });
    this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_CALENDAR).forEach((leaf) => {
      if (leaf.view instanceof ZhinanBigCalendarView) leaf.view.refresh();
    });
    this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_KANBAN).forEach((leaf) => {
      if (leaf.view instanceof ZhinanKanbanView) leaf.view.refresh();
    });
    this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_AI_HUB).forEach((leaf) => {
      if (leaf.view instanceof ZhinanAIHubView) leaf.view.refresh();
    });
  }

  private scheduleHomeRefresh(): void {
    const hasOpenWorkbenchView =
      this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_HOME).length > 0 ||
      this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_CALENDAR).length > 0 ||
      this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_KANBAN).length > 0 ||
      this.app.workspace.getLeavesOfType(VIEW_TYPE_ZHINAN_AI_HUB).length > 0;
    if (!hasOpenWorkbenchView) return;
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => { this.refreshTimer = null; this.refreshHomeViews(); }, 1500);
  }

  private async runSilentLicenseCheck(): Promise<void> {
    const res = await recheckLicenseSilently(this.settings, this.manifest.version);
    if (res.action === "refresh") {
      this.settings.licenseVerifiedAt = Date.now();
      this.settings.licenseExpiry = res.expiresAt || "";
      this.settings.licenseMaxDevices = res.maxDevices ?? 3;
      this.settings.licenseUsedDevices = res.usedDevices ?? 1;
      await this.saveSettings();
    } else if (res.action === "downgrade") {
      this.settings.licensePlan = "free";
      this.settings.licenseVerifiedAt = 0;
      await this.saveSettings();
      if (res.message) new Notice(res.message, 6000);
      this.refreshHomeViews();
    }
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<ZhinanSettings> | null;
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...(saved || {}),
      showWidgets: { ...DEFAULT_SETTINGS.showWidgets, ...(saved?.showWidgets || {}) },
      itemStyles: saved?.itemStyles ?? {},
      customSortOrder: saved?.customSortOrder ?? {},
      wizardArtifacts: {
        folders: saved?.wizardArtifacts?.folders ?? [],
        files: saved?.wizardArtifacts?.files ?? [],
      },
    };
    if (!this.settings.licenseServerUrl) {
      this.settings.licenseServerUrl = DEFAULT_SETTINGS.licenseServerUrl;
    }
    if (
      !this.settings.purchaseUrl ||
      this.settings.purchaseUrl === "https://afdian.com/" ||
      this.settings.purchaseUrl === "https://afdian.com/a/obsidianzhinan"
    ) {
      this.settings.purchaseUrl = DEFAULT_SETTINGS.purchaseUrl;
    }
  }

  async saveSettings(): Promise<void> { await this.saveData(this.settings); }
}
