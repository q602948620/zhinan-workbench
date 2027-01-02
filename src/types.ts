export type HomeThemeId =
  | "minimal-clean"
  | "ocean-breeze"
  | "cream-study"
  | "dark-glass"
  | "forest-zen"
  | "custom-wallpaper";

export type WechatThemeId =
  | "ink-minimal"
  | "sky-clean"
  | "warm-magazine"
  | "geek-emerald"
  | "violet-studio"
  | "tech-slate"
  | "rose-soft"
  | "gold-business";

export type CardThemeId =
  | "clean-white"
  | "soft-blue"
  | "cream-journal"
  | "black-gold"
  | "morandi-mist"
  | "minimal-editorial"
  | "cyber-glow"
  | "vintage-letter";

export type CardAspectRatio = "3:4" | "1:1" | "long";

export type OnboardingPersona = "general" | "work" | "student" | "creator";

export interface DashboardWidgetsConfig {
  quickCapture: boolean;
  tasks: boolean;
  calendar: boolean;
  recent: boolean;
  pinned: boolean;
  heatmap: boolean;
  gallery: boolean;
}

export interface FileItemStyle {
  icon?: string;
  textColor?: string;
  bgColor?: string;
  applyToChildren?: boolean;
}

export interface WizardArtifactsRecord {
  folders: string[];
  files: Array<{ path: string; contentHash: string }>;
}

export interface ZhinanSettings {
  // 首页与视觉
  openHomeOnStartup: boolean;
  activeScene: OnboardingPersona;
  homeTheme: HomeThemeId;
  customWallpaperUrl: string;
  userGreetingName: string;
  dailyNotesFolder: string;
  inboxFilePath: string;
  pinnedFiles: string[];
  galleryFolder: string;
  showWidgets: DashboardWidgetsConfig;

  // 侧边栏图标、颜色美化与自由拖动排序
  enableFileStyles: boolean;
  itemStyles: Record<string, FileItemStyle>;
  enableCustomSort: boolean;
  customSortOrder: Record<string, string[]>;

  // 编辑增强
  enableSlashMenu: boolean;
  enableFloatingToolbar: boolean;
  pinFloatingToolbar: boolean;
  enableImageViewer: boolean;

  // 导出工坊
  exportAuthorName: string;
  exportAuthorSubtitle: string;
  exportCardFolder: string;
  defaultWechatTheme: WechatThemeId;
  defaultCardTheme: CardThemeId;
  defaultCardRatio: CardAspectRatio;
  removeWatermark: boolean;
  wechatLiveStyle?: Partial<import("./services/wechatPresetTypes").WechatStyleConfig>;

  // Pro 授权与云端配置
  licenseServerUrl: string;
  purchaseUrl: string;
  licenseKey: string;
  deviceId: string;
  licensePlan: "free" | "pro";
  licenseVerifiedAt: number;
  licenseExpiry: string;
  licenseMaxDevices: number;
  licenseUsedDevices: number;

  // 引导与沙箱存储状态
  hasCompletedOnboarding: boolean;
  templateInstallRoot: string;
  wizardArtifacts: WizardArtifactsRecord;
}

export const DEFAULT_SETTINGS: ZhinanSettings = {
  openHomeOnStartup: true,
  activeScene: "general",
  homeTheme: "minimal-clean",
  customWallpaperUrl: "",
  userGreetingName: "探索者",
  dailyNotesFolder: "10-每日日记",
  inboxFilePath: "00-收件箱/闪念记录.md",
  pinnedFiles: [],
  galleryFolder: "",
  showWidgets: {
    quickCapture: true,
    tasks: true,
    calendar: true,
    recent: true,
    pinned: true,
    heatmap: true,
    gallery: true,
  },

  enableFileStyles: true,
  itemStyles: {},
  enableCustomSort: true,
  customSortOrder: {},

  enableSlashMenu: true,
  enableFloatingToolbar: true,
  pinFloatingToolbar: true,
  enableImageViewer: true,

  exportAuthorName: "obsidian指南",
  exportAuthorSubtitle: "用 Obsidian 打造个人知识库",
  exportCardFolder: "99-导出卡片",
  defaultWechatTheme: "ink-minimal",
  defaultCardTheme: "clean-white",
  defaultCardRatio: "3:4",
  removeWatermark: false,

  licenseServerUrl: "https://api.602948620.xyz",
  purchaseUrl: "https://602948620.xyz",
  licenseKey: "",
  deviceId: "",
  licensePlan: "free",
  licenseVerifiedAt: 0,
  licenseExpiry: "",
  licenseMaxDevices: 3,
  licenseUsedDevices: 0,

  hasCompletedOnboarding: false,
  templateInstallRoot: "指南工作台空间",
  wizardArtifacts: {
    folders: [],
    files: [],
  },
};

export interface ScannedTask {
  filePath: string;
  fileName: string;
  lineNumber: number;
  rawLine: string;
  text: string;
  completed: boolean;
  inCallout: boolean;
  calloutType?: string;
  priority: "high" | "normal";
  tags: string[];
  folder: string;
}

export interface CalendarDayNote {
  path: string;
  basename: string;
  dateKey: string; // YYYY-MM-DD
  dateSource: "frontmatter" | "filename" | "ctime";
}

export interface CloudTemplatePack {
  id: string;
  name: string;
  badge: string;
  description: string;
  proOnly: boolean;
  folders: string[];
  files: Array<{
    path: string;
    content: string;
  }>;
  recommendedTheme?: HomeThemeId;
}

export interface ThemeOption<T extends string> {
  id: T;
  name: string;
  description: string;
  proOnly: boolean;
  previewColor: string;
  accentColor: string;
}

export const HOME_THEMES: ThemeOption<HomeThemeId>[] = [
  {
    id: "minimal-clean",
    name: "极简纯净",
    description: "清爽百搭，适配亮色与暗色系统主题",
    proOnly: false,
    previewColor: "#f8fafc",
    accentColor: "#3b82f6",
  },
  {
    id: "ocean-breeze",
    name: "现代微蓝",
    description: "淡雅蓝白层次感，阅读专注不刺眼",
    proOnly: false,
    previewColor: "#eff6ff",
    accentColor: "#2563eb",
  },
  {
    id: "cream-study",
    name: "奶油书房",
    description: "柔和暖纸底色与焦糖棕点缀，温润护眼",
    proOnly: true,
    previewColor: "#fdf8f0",
    accentColor: "#b45309",
  },
  {
    id: "dark-glass",
    name: "暗黑毛玻璃",
    description: "深邃夜空渐变 + 磨砂卡片质感",
    proOnly: true,
    previewColor: "#0f172a",
    accentColor: "#818cf8",
  },
  {
    id: "forest-zen",
    name: "森林禅意",
    description: "低饱和鼠尾草绿，沉浸写作与复盘",
    proOnly: true,
    previewColor: "#f0fdf4",
    accentColor: "#15803d",
  },
  {
    id: "custom-wallpaper",
    name: "自定义壁纸毛玻璃",
    description: "使用自定义头图/壁纸，打造专属工作台",
    proOnly: true,
    previewColor: "#1e1b4b",
    accentColor: "#ec4899",
  },
];
