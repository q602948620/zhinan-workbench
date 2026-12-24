import { FileItemStyle, HomeThemeId } from "../types";

export interface MakeoverPreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  homeTheme: HomeThemeId;
  proOnly: boolean;
  previewSwatches: string[];
  palette: Array<{ text: string; bg: string }>;
}

export const MAKEOVER_PRESETS: MakeoverPreset[] = [
  {
    id: "ocean-morandi",
    name: "清爽微蓝极简（体验套装）",
    badge: "免费体验",
    description: "现代微蓝首页 + 左侧目录智能配图标与柔和蓝色系文字",
    homeTheme: "ocean-breeze",
    proOnly: false,
    previewSwatches: ["#eff6ff", "#2563eb", "#0891b2", "#4f46e5"],
    palette: [
      { text: "#2563eb", bg: "" },
      { text: "#0284c7", bg: "" },
      { text: "#059669", bg: "" },
      { text: "#d97706", bg: "" },
    ],
  },
  {
    id: "cream-study",
    name: "奶油书房网红精装",
    badge: "PRO 爆款",
    description: "温润奶油纸首页 + 焦糖/暖棕/橄榄绿彩虹文件夹底纹，小红书高赞风",
    homeTheme: "cream-study",
    proOnly: true,
    previewSwatches: ["#fdf8f0", "#b45309", "#92400e", "#65a30d"],
    palette: [
      { text: "#b45309", bg: "rgba(180, 83, 9, 0.11)" },
      { text: "#92400e", bg: "rgba(146, 64, 14, 0.10)" },
      { text: "#65a30d", bg: "rgba(101, 163, 13, 0.11)" },
      { text: "#c2410c", bg: "rgba(194, 65, 12, 0.10)" },
      { text: "#0f766e", bg: "rgba(15, 118, 110, 0.10)" },
    ],
  },
  {
    id: "dark-glass",
    name: "暗黑毛玻璃极客",
    badge: "PRO 极客",
    description: "夜空毛玻璃首页 + 靛紫/电光青/霓虹粉彩虹文件夹条，沉浸感拉满",
    homeTheme: "dark-glass",
    proOnly: true,
    previewSwatches: ["#0f172a", "#818cf8", "#38bdf8", "#ec4899"],
    palette: [
      { text: "#7c3aed", bg: "rgba(124, 58, 237, 0.13)" },
      { text: "#0284c7", bg: "rgba(2, 132, 199, 0.13)" },
      { text: "#db2777", bg: "rgba(219, 39, 119, 0.12)" },
      { text: "#059669", bg: "rgba(5, 150, 105, 0.13)" },
      { text: "#4f46e5", bg: "rgba(79, 70, 229, 0.13)" },
    ],
  },
  {
    id: "forest-zen",
    name: "森林禅意沉浸书桌",
    badge: "PRO 护眼",
    description: "鼠尾草绿首页 + 低饱和自然森系彩虹目录，长时间阅读写作最护眼",
    homeTheme: "forest-zen",
    proOnly: true,
    previewSwatches: ["#f0fdf4", "#15803d", "#0d9488", "#475569"],
    palette: [
      { text: "#15803d", bg: "rgba(21, 128, 61, 0.11)" },
      { text: "#0d9488", bg: "rgba(13, 148, 136, 0.11)" },
      { text: "#4d7c0f", bg: "rgba(77, 124, 15, 0.11)" },
      { text: "#0369a1", bg: "rgba(3, 105, 161, 0.11)" },
      { text: "#475569", bg: "rgba(71, 85, 105, 0.11)" },
    ],
  },
];

export function pickSmartIconForFolder(folderName: string, fallbackIndex: number): string {
  const n = folderName.toLowerCase();
  if (/收件箱|灵感|inbox|闪念/.test(n)) return "📥";
  if (/日记|打卡|daily|calendar|周报/.test(n)) return "📅";
  if (/项目|工作|project|任务|todo/.test(n)) return "🚀";
  if (/公众号|微信|小红书|发布|创作|写作|草稿/.test(n)) return "✍️";
  if (/知识|读书|文献|学习|课程|错题|玄学|book/.test(n)) return "📚";
  if (/模板|template|指南|空间/.test(n)) return "🧩";
  if (/导出|卡片|图片|附件|asset|image|ink/.test(n)) return "🎨";
  if (/clip|同步|收藏|sync|yolo/.test(n)) return "🔖";
  const fallbacks = ["📁", "✨", "🎯", "💡", "🗂️", "🌿"];
  return fallbacks[fallbackIndex % fallbacks.length];
}

export function buildMakeoverFolderStyles(
  topLevelFolderPaths: string[],
  preset: MakeoverPreset
): Record<string, FileItemStyle> {
  const out: Record<string, FileItemStyle> = {};
  topLevelFolderPaths.forEach((fp, idx) => {
    const color = preset.palette[idx % preset.palette.length];
    out[fp] = {
      icon: pickSmartIconForFolder(fp, idx),
      textColor: color.text,
      bgColor: color.bg || undefined,
      applyToChildren: false,
    };
  });
  return out;
}
