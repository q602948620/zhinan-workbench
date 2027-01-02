export type WechatLayoutId = "classic" | "grace" | "simple";
export type WechatFontFamily = "sans" | "serif" | "kai" | "mono";
export type WechatFontSize = 14 | 15 | 16 | 17 | 18;

export interface WechatStyleConfig {
  layout: WechatLayoutId;
  primaryColor: string;
  fontSize: WechatFontSize;
  fontFamily: WechatFontFamily;
  firstLineIndent: boolean;
  justifyAlign: boolean;
  hideFirstH1: boolean;
  imagePlaceholder: boolean;
  externalLinksAsFootnotes: boolean;
  macCodeDots: boolean;
  mobileFrame: boolean;
}

export const DEFAULT_WECHAT_STYLE: WechatStyleConfig = {
  layout: "classic",
  primaryColor: "#0f4c81",
  fontSize: 15,
  fontFamily: "sans",
  firstLineIndent: false,
  justifyAlign: true,
  hideFirstH1: false,
  imagePlaceholder: true,
  externalLinksAsFootnotes: true,
  macCodeDots: true,
  mobileFrame: true,
};

export const WECHAT_LAYOUT_OPTIONS: Array<{ id: WechatLayoutId; name: string; tip: string }> = [
  { id: "classic", name: "经典", tip: "居中主色胶囊标题，公众号大号质感" },
  { id: "grace", name: "优雅", tip: "柔和底线与杂志书刊留白，适合深度长文" },
  { id: "simple", name: "简洁", tip: "克制左竖线高信息密度，适合干货教程" },
];

export const WECHAT_FONT_OPTIONS: Array<{ id: WechatFontFamily; name: string }> = [
  { id: "sans", name: "黑体" },
  { id: "serif", name: "宋体" },
  { id: "kai", name: "楷体" },
  { id: "mono", name: "等宽" },
];

export const WECHAT_COLOR_SWATCHES: Array<{ color: string; name: string }> = [
  { color: "#0f4c81", name: "经典蓝" },
  { color: "#07c160", name: "微信绿" },
  { color: "#2563eb", name: "科技蓝" },
  { color: "#b45309", name: "暖金棕" },
  { color: "#e11d48", name: "珊瑚红" },
  { color: "#7c3aed", name: "星耀紫" },
  { color: "#0d9488", name: "青松绿" },
  { color: "#1e293b", name: "极简黑" },
];
