import { CardAspectRatio, CardThemeId, ThemeOption } from "../types";
import { parseObsidianMarkdown, ParsedBlock } from "./markdownClean";

export interface CardThemePalette extends ThemeOption<CardThemeId> {
  outerBg: [string, string]; // 渐变外框
  cardBg: string;
  titleColor: string;
  bodyColor: string;
  mutedColor: string;
  accent: string;
  calloutBg: string;
  codeBg: string;
  codeText: string;
  borderColor: string;
}

export const CARD_THEMES: CardThemePalette[] = [
  {
    id: "clean-white",
    name: "纯净白卡",
    description: "清爽极简留白，百搭小红书干货",
    proOnly: false,
    previewColor: "#f1f5f9",
    accentColor: "#2563eb",
    outerBg: ["#e2e8f0", "#f8fafc"],
    cardBg: "#ffffff",
    titleColor: "#0f172a",
    bodyColor: "#334155",
    mutedColor: "#64748b",
    accent: "#2563eb",
    calloutBg: "#eff6ff",
    codeBg: "#0f172a",
    codeText: "#e2e8f0",
    borderColor: "#e2e8f0",
  },
  {
    id: "soft-blue",
    name: "清透浅蓝",
    description: "柔和浅蓝边框，效率工具笔记最吸睛",
    proOnly: false,
    previewColor: "#dbeafe",
    accentColor: "#1d4ed8",
    outerBg: ["#93c5fd", "#dbeafe"],
    cardBg: "#ffffff",
    titleColor: "#1e3a8a",
    bodyColor: "#334155",
    mutedColor: "#64748b",
    accent: "#2563eb",
    calloutBg: "#eff6ff",
    codeBg: "#1e293b",
    codeText: "#e2e8f0",
    borderColor: "#bfdbfe",
  },
  {
    id: "cream-journal",
    name: "奶油手账",
    description: "小红书爆款温润奶油纸色 + 焦糖棕",
    proOnly: true,
    previewColor: "#fef3c7",
    accentColor: "#b45309",
    outerBg: ["#f5e6d3", "#ead2b5"],
    cardBg: "#fffdf8",
    titleColor: "#451a03",
    bodyColor: "#44403c",
    mutedColor: "#78716c",
    accent: "#b45309",
    calloutBg: "#fef3c7",
    codeBg: "#292524",
    codeText: "#fde68a",
    borderColor: "#e7d5be",
  },
  {
    id: "black-gold",
    name: "黑金质感",
    description: "高级暗黑 + 琥珀金点缀，商业认知爆款风",
    proOnly: true,
    previewColor: "#18181b",
    accentColor: "#f59e0b",
    outerBg: ["#09090b", "#27272a"],
    cardBg: "#141418",
    titleColor: "#fef3c7",
    bodyColor: "#e4e4e7",
    mutedColor: "#a1a1aa",
    accent: "#f59e0b",
    calloutBg: "#231f16",
    codeBg: "#09090b",
    codeText: "#fcd34d",
    borderColor: "#3f3f46",
  },
  {
    id: "morandi-mist",
    name: "莫兰迪渐变",
    description: "温柔粉紫雾面渐变框，超高收藏率",
    proOnly: true,
    previewColor: "#ede9fe",
    accentColor: "#7c3aed",
    outerBg: ["#c4b5fd", "#fbcfe8"],
    cardBg: "#ffffff",
    titleColor: "#3b0764",
    bodyColor: "#374151",
    mutedColor: "#6b7280",
    accent: "#7c3aed",
    calloutBg: "#f5f3ff",
    codeBg: "#1e1b4b",
    codeText: "#e0e7ff",
    borderColor: "#ddd6fe",
  },
  {
    id: "minimal-editorial",
    name: "杂志封面",
    description: "编辑感黑框 + 强调红，强视觉冲击力",
    proOnly: true,
    previewColor: "#f4f4f5",
    accentColor: "#dc2626",
    outerBg: ["#18181b", "#18181b"],
    cardBg: "#fafafa",
    titleColor: "#09090b",
    bodyColor: "#27272a",
    mutedColor: "#71717a",
    accent: "#dc2626",
    calloutBg: "#fee2e2",
    codeBg: "#18181b",
    codeText: "#f4f4f5",
    borderColor: "#18181b",
  },
  {
    id: "cyber-glow",
    name: "极客暗夜",
    description: "深邃蓝紫渐变，AI 与程序员工具专宠",
    proOnly: true,
    previewColor: "#0f172a",
    accentColor: "#38bdf8",
    outerBg: ["#0f172a", "#312e81"],
    cardBg: "#0b1120",
    titleColor: "#f8fafc",
    bodyColor: "#cbd5e1",
    mutedColor: "#94a3b8",
    accent: "#38bdf8",
    calloutBg: "#172554",
    codeBg: "#020617",
    codeText: "#7dd3fc",
    borderColor: "#1e293b",
  },
  {
    id: "vintage-letter",
    name: "复古信纸",
    description: "鼠尾草绿 + 宣纸白，读书书摘高级感",
    proOnly: true,
    previewColor: "#dcfce7",
    accentColor: "#15803d",
    outerBg: ["#bbf7d0", "#d1fae5"],
    cardBg: "#fcfdf9",
    titleColor: "#14532d",
    bodyColor: "#334155",
    mutedColor: "#64748b",
    accent: "#15803d",
    calloutBg: "#ecfdf5",
    codeBg: "#14532d",
    codeText: "#bbf7d0",
    borderColor: "#bbf7d0",
  },
];

export interface CardRenderOptions {
  title: string;
  tagLabel: string;
  themeId: CardThemeId;
  ratio: CardAspectRatio;
  authorName: string;
  authorSubtitle: string;
  showWatermark: boolean;
}

export interface RenderedCardSlide {
  pageNumber: number;
  totalPages: number;
  width: number;
  height: number;
  dataUrl: string;
}

const FONT_SANS = `"-apple-system", "BlinkMacSystemFont", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
const FONT_MONO = `"Menlo", "Consolas", "Courier New", monospace`;

function stripInlineMdForCanvas(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/==([^=]+)==/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

/**
 * CJK 友好的精准逐字折行算法（避免中英文混排溢出卡片边界）
 */
export function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const clean = text.replace(/\r/g, "");
  const rawParagraphs = clean.split("\n");
  const lines: string[] = [];

  for (const para of rawParagraphs) {
    if (!para) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const ch of para) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch === " " ? "" : ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

interface LayoutElement {
  kind: "h1" | "h2" | "h3" | "p" | "callout" | "quote" | "code" | "list-item" | "hr";
  lines: string[];
  titleLines?: string[];
  calloutEmoji?: string;
  bulletPrefix?: string;
  height: number;
}

const CARD_WIDTH = 1080;
const OUTER_PAD = 46;
const INNER_PAD_X = 64;
const CONTENT_WIDTH = CARD_WIDTH - OUTER_PAD * 2 - INNER_PAD_X * 2; // 860px

function measureBlocksToElements(ctx: CanvasRenderingContext2D, blocks: ParsedBlock[]): LayoutElement[] {
  const elements: LayoutElement[] = [];

  for (const b of blocks) {
    if (b.kind === "heading") {
      const clean = stripInlineMdForCanvas(b.text);
      if (b.level === 1) {
        ctx.font = `700 44px ${FONT_SANS}`;
        const lines = wrapTextLines(ctx, clean, CONTENT_WIDTH);
        elements.push({ kind: "h1", lines, height: lines.length * 60 + 28 });
      } else if (b.level === 2) {
        ctx.font = `700 36px ${FONT_SANS}`;
        const lines = wrapTextLines(ctx, clean, CONTENT_WIDTH - 24);
        elements.push({ kind: "h2", lines, height: lines.length * 52 + 26 });
      } else {
        ctx.font = `700 31px ${FONT_SANS}`;
        const lines = wrapTextLines(ctx, clean, CONTENT_WIDTH);
        elements.push({ kind: "h3", lines, height: lines.length * 46 + 18 });
      }
    } else if (b.kind === "paragraph") {
      ctx.font = `400 29px ${FONT_SANS}`;
      const lines = wrapTextLines(ctx, stripInlineMdForCanvas(b.text), CONTENT_WIDTH);
      elements.push({ kind: "p", lines, height: lines.length * 48 + 20 });
    } else if (b.kind === "callout") {
      ctx.font = `700 28px ${FONT_SANS}`;
      const titleLines = wrapTextLines(ctx, stripInlineMdForCanvas(b.title), CONTENT_WIDTH - 64);
      ctx.font = `400 26px ${FONT_SANS}`;
      const bodyLines: string[] = [];
      for (const l of b.lines) {
        bodyLines.push(...wrapTextLines(ctx, stripInlineMdForCanvas(l), CONTENT_WIDTH - 64));
      }
      const height = 28 + titleLines.length * 40 + 10 + bodyLines.length * 42 + 28 + 22;
      elements.push({
        kind: "callout",
        titleLines,
        lines: bodyLines,
        calloutEmoji: b.calloutType === "warning" ? "⚠️" : b.calloutType === "tip" ? "💡" : "📌",
        height,
      });
    } else if (b.kind === "blockquote") {
      ctx.font = `400 27px ${FONT_SANS}`;
      const lines: string[] = [];
      for (const l of b.lines) {
        lines.push(...wrapTextLines(ctx, stripInlineMdForCanvas(l), CONTENT_WIDTH - 52));
      }
      elements.push({ kind: "quote", lines, height: lines.length * 44 + 36 + 20 });
    } else if (b.kind === "list") {
      ctx.font = `400 28px ${FONT_SANS}`;
      b.items.forEach((item, idx) => {
        const prefix =
          item.checked === true ? "✅ " : item.checked === false ? "⬜ " : b.ordered ? `${idx + 1}. ` : "• ";
        const lines = wrapTextLines(ctx, stripInlineMdForCanvas(item.text), CONTENT_WIDTH - 48);
        elements.push({
          kind: "list-item",
          bulletPrefix: prefix,
          lines,
          height: lines.length * 46 + 14,
        });
      });
    } else if (b.kind === "code") {
      ctx.font = `400 23px ${FONT_MONO}`;
      const rawCodeLines = b.code.split("\n").slice(0, 14);
      const wrapped: string[] = [];
      for (const cl of rawCodeLines) {
        wrapped.push(...wrapTextLines(ctx, cl, CONTENT_WIDTH - 56));
      }
      elements.push({ kind: "code", lines: wrapped.slice(0, 16), height: Math.min(wrapped.length, 16) * 34 + 72 + 20 });
    } else if (b.kind === "table") {
      ctx.font = `400 25px ${FONT_SANS}`;
      const summary = [b.headers.join(" | "), ...b.rows.map((r) => r.join(" | "))];
      const wrapped: string[] = [];
      for (const s of summary.slice(0, 8)) {
        wrapped.push(...wrapTextLines(ctx, stripInlineMdForCanvas(s), CONTENT_WIDTH - 52));
      }
      elements.push({ kind: "quote", lines: wrapped, height: wrapped.length * 40 + 36 + 20 });
    } else if (b.kind === "hr") {
      elements.push({ kind: "hr", lines: [], height: 34 });
    }
  }

  return elements;
}

/**
 * 纯函数分页逻辑：根据画布可用高度自动把长文拆分成多张小红书 3:4 / 1:1 卡片，不截断任意文字行
 */
export function paginateElements(
  elements: LayoutElement[],
  firstPageMaxH: number,
  otherPageMaxH: number,
  isLongMode: boolean
): LayoutElement[][] {
  if (isLongMode) {
    return [elements];
  }
  if (elements.length === 0) {
    return [[]];
  }

  const pages: LayoutElement[][] = [];
  let currentPage: LayoutElement[] = [];
  let usedH = 0;

  for (const el of elements) {
    const limit = pages.length === 0 ? firstPageMaxH : otherPageMaxH;
    if (usedH + el.height > limit && currentPage.length > 0) {
      pages.push(currentPage);
      currentPage = [el];
      usedH = el.height;
    } else {
      currentPage.push(el);
      usedH += el.height;
    }
  }
  if (currentPage.length > 0) {
    pages.push(currentPage);
  }
  return pages;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function renderMarkdownToCards(rawMarkdown: string, opts: CardRenderOptions): RenderedCardSlide[] {
  const palette = CARD_THEMES.find((t) => t.id === opts.themeId) || CARD_THEMES[0];
  const blocks = parseObsidianMarkdown(rawMarkdown, {
    stripFrontmatter: true,
    convertWikiLinks: true,
  });

  // 如果正文第一块是和封面标题完全一致的 H1，去重避免封面出现双标题
  const filteredBlocks = [...blocks];
  if (
    filteredBlocks.length > 0 &&
    filteredBlocks[0].kind === "heading" &&
    filteredBlocks[0].level === 1 &&
    stripInlineMdForCanvas(filteredBlocks[0].text) === opts.title.trim()
  ) {
    filteredBlocks.shift();
  }

  // 测量画布
  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = CARD_WIDTH;
  measureCanvas.height = 100;
  const mCtx = measureCanvas.getContext("2d");
  if (!mCtx) return [];

  // 测量封面标题高度
  mCtx.font = `800 54px ${FONT_SANS}`;
  const coverTitleLines = wrapTextLines(mCtx, opts.title.trim() || "无标题笔记", CONTENT_WIDTH);
  const coverHeaderH = 92 + coverTitleLines.length * 72 + 48; // 标签 + 主标题 + 强调装饰线
  const continueHeaderH = 90;
  const footerH = 128;

  const elements = measureBlocksToElements(mCtx, filteredBlocks);

  const isLong = opts.ratio === "long";
  const fixedHeight = opts.ratio === "3:4" ? 1440 : 1080;
  const firstPageMaxH = fixedHeight - OUTER_PAD * 2 - coverHeaderH - footerH - 40;
  const otherPageMaxH = fixedHeight - OUTER_PAD * 2 - continueHeaderH - footerH - 40;

  const pages = paginateElements(elements, Math.max(firstPageMaxH, 320), Math.max(otherPageMaxH, 320), isLong);
  const totalPages = pages.length;

  return pages.map((pageElements, pageIndex) => {
    const isFirst = pageIndex === 0;
    const contentSumH = pageElements.reduce((sum, e) => sum + e.height, 0);
    const canvasHeight = isLong
      ? Math.max(1080, OUTER_PAD * 2 + coverHeaderH + contentSumH + footerH + 70)
      : fixedHeight;

    const canvas = document.createElement("canvas");
    canvas.width = CARD_WIDTH;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { pageNumber: pageIndex + 1, totalPages, width: CARD_WIDTH, height: canvasHeight, dataUrl: "" };
    }

    // 1. 外层渐变背景
    const grad = ctx.createLinearGradient(0, 0, CARD_WIDTH, canvasHeight);
    grad.addColorStop(0, palette.outerBg[0]);
    grad.addColorStop(1, palette.outerBg[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CARD_WIDTH, canvasHeight);

    // 2. 内层卡片（柔和阴影 + 圆角）
    const cardX = OUTER_PAD;
    const cardY = OUTER_PAD;
    const cardW = CARD_WIDTH - OUTER_PAD * 2;
    const cardH = canvasHeight - OUTER_PAD * 2;

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
    ctx.strokeStyle = palette.borderColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    const startX = cardX + INNER_PAD_X;
    let cursorY = cardY + 58;

    // 3. 顶部栏（分类标签 + 页码胶囊）
    const tagText = opts.tagLabel.trim() || "Obsidian 干货笔记";
    ctx.font = `600 22px ${FONT_SANS}`;
    const tagW = ctx.measureText(tagText).width + 36;
    drawRoundedRect(ctx, startX, cursorY - 28, tagW, 42, 21);
    ctx.fillStyle = palette.calloutBg;
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.fillText(tagText, startX + 18, cursorY + 1);

    if (totalPages > 1) {
      const pageLabel = `${String(pageIndex + 1).padStart(2, "0")} / ${String(totalPages).padStart(2, "0")}`;
      ctx.font = `600 22px ${FONT_MONO}`;
      const pW = ctx.measureText(pageLabel).width + 30;
      const pX = startX + CONTENT_WIDTH - pW;
      drawRoundedRect(ctx, pX, cursorY - 28, pW, 42, 21);
      ctx.fillStyle = palette.calloutBg;
      ctx.fill();
      ctx.fillStyle = palette.mutedColor;
      ctx.fillText(pageLabel, pX + 15, cursorY + 1);
    }

    cursorY += 46;

    // 4. 封面主标题（第 1 页）或续页小标题
    if (isFirst) {
      ctx.font = `800 54px ${FONT_SANS}`;
      ctx.fillStyle = palette.titleColor;
      for (const line of coverTitleLines) {
        cursorY += 68;
        ctx.fillText(line, startX, cursorY);
      }
      cursorY += 26;
      // 主题色强调短横杠
      drawRoundedRect(ctx, startX, cursorY, 88, 8, 4);
      ctx.fillStyle = palette.accent;
      ctx.fill();
      cursorY += 44;
    } else {
      ctx.strokeStyle = palette.borderColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(startX, cursorY);
      ctx.lineTo(startX + CONTENT_WIDTH, cursorY);
      ctx.stroke();
      cursorY += 34;
    }

    // 5. 正文元素渲染
    for (const el of pageElements) {
      switch (el.kind) {
        case "h1":
          ctx.font = `700 42px ${FONT_SANS}`;
          ctx.fillStyle = palette.titleColor;
          for (const l of el.lines) {
            cursorY += 56;
            ctx.fillText(l, startX, cursorY);
          }
          cursorY += 22;
          break;

        case "h2": {
          const barTop = cursorY + 10;
          const barH = el.lines.length * 50 - 8;
          drawRoundedRect(ctx, startX, barTop, 8, Math.max(barH, 32), 4);
          ctx.fillStyle = palette.accent;
          ctx.fill();

          ctx.font = `700 35px ${FONT_SANS}`;
          ctx.fillStyle = palette.titleColor;
          for (const l of el.lines) {
            cursorY += 48;
            ctx.fillText(l, startX + 24, cursorY);
          }
          cursorY += 20;
          break;
        }

        case "h3":
          ctx.font = `700 30px ${FONT_SANS}`;
          ctx.fillStyle = palette.accent;
          for (const l of el.lines) {
            cursorY += 44;
            ctx.fillText(l, startX, cursorY);
          }
          cursorY += 14;
          break;

        case "p":
          ctx.font = `400 29px ${FONT_SANS}`;
          ctx.fillStyle = palette.bodyColor;
          for (const l of el.lines) {
            cursorY += 46;
            ctx.fillText(l, startX, cursorY);
          }
          cursorY += 18;
          break;

        case "list-item":
          ctx.font = `600 28px ${FONT_SANS}`;
          ctx.fillStyle = palette.accent;
          ctx.fillText(el.bulletPrefix || "• ", startX, cursorY + 44);
          ctx.font = `400 28px ${FONT_SANS}`;
          ctx.fillStyle = palette.bodyColor;
          el.lines.forEach((l, idx) => {
            cursorY += 44;
            ctx.fillText(l, startX + 42, cursorY + (idx === 0 ? 0 : 0));
          });
          cursorY += 12;
          break;

        case "callout": {
          const boxH = el.height - 22;
          drawRoundedRect(ctx, startX, cursorY, CONTENT_WIDTH, boxH, 18);
          ctx.fillStyle = palette.calloutBg;
          ctx.fill();

          drawRoundedRect(ctx, startX, cursorY, 8, boxH, 4);
          ctx.fillStyle = palette.accent;
          ctx.fill();

          let innerY = cursorY + 24;
          ctx.font = `700 28px ${FONT_SANS}`;
          ctx.fillStyle = palette.accent;
          (el.titleLines || []).forEach((tl, idx) => {
            innerY += 36;
            ctx.fillText(idx === 0 ? `${el.calloutEmoji || "📌"} ${tl}` : tl, startX + 28, innerY);
          });
          innerY += 10;
          ctx.font = `400 26px ${FONT_SANS}`;
          ctx.fillStyle = palette.bodyColor;
          el.lines.forEach((bl) => {
            innerY += 40;
            ctx.fillText(bl, startX + 28, innerY);
          });
          cursorY += boxH + 22;
          break;
        }

        case "quote": {
          const boxH = el.height - 20;
          drawRoundedRect(ctx, startX, cursorY, CONTENT_WIDTH, boxH, 14);
          ctx.fillStyle = palette.calloutBg;
          ctx.fill();
          drawRoundedRect(ctx, startX, cursorY, 6, boxH, 3);
          ctx.fillStyle = palette.mutedColor;
          ctx.fill();

          let innerY = cursorY + 14;
          ctx.font = `400 27px ${FONT_SANS}`;
          ctx.fillStyle = palette.mutedColor;
          el.lines.forEach((ql) => {
            innerY += 42;
            ctx.fillText(ql, startX + 28, innerY);
          });
          cursorY += boxH + 20;
          break;
        }

        case "code": {
          const boxH = el.height - 20;
          drawRoundedRect(ctx, startX, cursorY, CONTENT_WIDTH, boxH, 16);
          ctx.fillStyle = palette.codeBg;
          ctx.fill();

          // Mac 红黄绿点
          const dotY = cursorY + 28;
          ["#ff5f56", "#ffbd2e", "#27c93f"].forEach((c, idx) => {
            ctx.beginPath();
            ctx.arc(startX + 28 + idx * 22, dotY, 6.5, 0, Math.PI * 2);
            ctx.fillStyle = c;
            ctx.fill();
          });

          let codeY = cursorY + 52;
          ctx.font = `400 23px ${FONT_MONO}`;
          ctx.fillStyle = palette.codeText;
          el.lines.forEach((cl) => {
            codeY += 33;
            ctx.fillText(cl, startX + 26, codeY);
          });
          cursorY += boxH + 20;
          break;
        }

        case "hr": {
          ctx.strokeStyle = palette.borderColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(startX, cursorY + 16);
          ctx.lineTo(startX + CONTENT_WIDTH, cursorY + 16);
          ctx.stroke();
          cursorY += 34;
          break;
        }
      }
    }

    // 6. 底部个人品牌名片与角标区
    const footerTop = cardY + cardH - footerH + 16;
    ctx.strokeStyle = palette.borderColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(startX, footerTop);
    ctx.lineTo(startX + CONTENT_WIDTH, footerTop);
    ctx.stroke();

    // 作者圆形徽章
    const avatarY = footerTop + 48;
    ctx.beginPath();
    ctx.arc(startX + 24, avatarY, 24, 0, Math.PI * 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.fillStyle = "#ffffff";
    const initial = (opts.authorName || "指").trim().charAt(0).toUpperCase();
    ctx.fillText(initial, startX + 12, avatarY + 9);

    ctx.font = `700 25px ${FONT_SANS}`;
    ctx.fillStyle = palette.titleColor;
    ctx.fillText(opts.authorName || "obsidian指南", startX + 64, avatarY - 2);

    ctx.font = `400 20px ${FONT_SANS}`;
    ctx.fillStyle = palette.mutedColor;
    ctx.fillText(opts.authorSubtitle || "用 Obsidian 打造个人知识库", startX + 64, avatarY + 26);

    if (opts.showWatermark) {
      const wm = "由「指南工作台」生成";
      ctx.font = `500 19px ${FONT_SANS}`;
      const wmW = ctx.measureText(wm).width;
      ctx.fillStyle = palette.mutedColor;
      ctx.fillText(wm, startX + CONTENT_WIDTH - wmW, avatarY + 8);
    } else if (totalPages > 1 && pageIndex < totalPages - 1) {
      const nextHint = "左滑看下一页 →";
      ctx.font = `600 20px ${FONT_SANS}`;
      const nw = ctx.measureText(nextHint).width;
      ctx.fillStyle = palette.accent;
      ctx.fillText(nextHint, startX + CONTENT_WIDTH - nw, avatarY + 8);
    }

    return {
      pageNumber: pageIndex + 1,
      totalPages,
      width: CARD_WIDTH,
      height: canvasHeight,
      dataUrl: canvas.toDataURL("image/png"),
    };
  });
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] || "";
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}
