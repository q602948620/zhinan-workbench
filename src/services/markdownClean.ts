import { ThemeOption, WechatThemeId } from "../types";

export type ParsedBlock =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "callout"; calloutType: string; title: string; lines: string[] }
  | { kind: "blockquote"; lines: string[] }
  | { kind: "list"; ordered: boolean; items: Array<{ text: string; checked?: boolean }> }
  | { kind: "code"; lang: string; code: string }
  | { kind: "table"; headers: string[]; rows: string[][] }
  | { kind: "hr" };

export interface CleanOptions {
  stripFrontmatter: boolean;
  convertWikiLinks: boolean;
  externalLinksAsFootnotes: boolean;
  macCodeDots: boolean;
}

export const DEFAULT_CLEAN_OPTIONS: CleanOptions = {
  stripFrontmatter: true,
  convertWikiLinks: true,
  externalLinksAsFootnotes: true,
  macCodeDots: true,
};

export interface WechatThemeStyle extends ThemeOption<WechatThemeId> {
  primary: string;
  secondary: string;
  textColor: string;
  mutedColor: string;
  bgColor: string;
  quoteBg: string;
  codeBg: string;
  codeText: string;
  headingStyle: "left-bar" | "underline" | "pill" | "minimal";
}

export const WECHAT_THEMES: WechatThemeStyle[] = [
  {
    id: "ink-minimal",
    name: "简约墨黑",
    description: "干净克制，极高可读性",
    proOnly: false,
    previewColor: "#ffffff",
    accentColor: "#111827",
    primary: "#111827",
    secondary: "#374151",
    textColor: "#262626",
    mutedColor: "#6b7280",
    bgColor: "#ffffff",
    quoteBg: "#f8fafc",
    codeBg: "#1e293b",
    codeText: "#e2e8f0",
    headingStyle: "left-bar",
  },
  {
    id: "sky-clean",
    name: "清爽蓝调",
    description: "效率干货号最百搭的现代蓝",
    proOnly: false,
    previewColor: "#f0f9ff",
    accentColor: "#2563eb",
    primary: "#2563eb",
    secondary: "#1d4ed8",
    textColor: "#1f2937",
    mutedColor: "#64748b",
    bgColor: "#ffffff",
    quoteBg: "#eff6ff",
    codeBg: "#0f172a",
    codeText: "#e2e8f0",
    headingStyle: "left-bar",
  },
  {
    id: "warm-magazine",
    name: "暖纸杂志",
    description: "温润书房风格，适合深度长文与读书笔记",
    proOnly: true,
    previewColor: "#fffbeb",
    accentColor: "#b45309",
    primary: "#b45309",
    secondary: "#92400e",
    textColor: "#292524",
    mutedColor: "#78716c",
    bgColor: "#fffdf9",
    quoteBg: "#fef3c7",
    codeBg: "#292524",
    codeText: "#fde68a",
    headingStyle: "underline",
  },
  {
    id: "geek-emerald",
    name: "极客翠绿",
    description: "清新技术与生产力教程风",
    proOnly: true,
    previewColor: "#ecfdf5",
    accentColor: "#059669",
    primary: "#059669",
    secondary: "#047857",
    textColor: "#1e293b",
    mutedColor: "#64748b",
    bgColor: "#ffffff",
    quoteBg: "#ecfdf5",
    codeBg: "#064e3b",
    codeText: "#d1fae5",
    headingStyle: "pill",
  },
  {
    id: "violet-studio",
    name: "高级紫韵",
    description: "呼应 Obsidian 经典品牌紫，辨识度极高",
    proOnly: true,
    previewColor: "#f5f3ff",
    accentColor: "#7c3aed",
    primary: "#7c3aed",
    secondary: "#6d28d9",
    textColor: "#1f2937",
    mutedColor: "#6b7280",
    bgColor: "#ffffff",
    quoteBg: "#f5f3ff",
    codeBg: "#1e1b4b",
    codeText: "#e0e7ff",
    headingStyle: "pill",
  },
  {
    id: "tech-slate",
    name: "科技深灰",
    description: "硬核架构与产品复盘风格",
    proOnly: true,
    previewColor: "#f1f5f9",
    accentColor: "#0f172a",
    primary: "#0f172a",
    secondary: "#334155",
    textColor: "#1e293b",
    mutedColor: "#64748b",
    bgColor: "#ffffff",
    quoteBg: "#f1f5f9",
    codeBg: "#020617",
    codeText: "#cbd5e1",
    headingStyle: "underline",
  },
  {
    id: "rose-soft",
    name: "温柔玫瑰",
    description: "柔和精致，适合生活方式与成长复盘",
    proOnly: true,
    previewColor: "#fff1f2",
    accentColor: "#e11d48",
    primary: "#e11d48",
    secondary: "#be123c",
    textColor: "#334155",
    mutedColor: "#64748b",
    bgColor: "#ffffff",
    quoteBg: "#fff1f2",
    codeBg: "#1f2937",
    codeText: "#fecdd3",
    headingStyle: "left-bar",
  },
  {
    id: "gold-business",
    name: "商务金灰",
    description: "沉稳大气，适合行业洞察与高客单转化文",
    proOnly: true,
    previewColor: "#fefce8",
    accentColor: "#a16207",
    primary: "#854d0e",
    secondary: "#713f12",
    textColor: "#1c1917",
    mutedColor: "#78716c",
    bgColor: "#ffffff",
    quoteBg: "#fef9c3",
    codeBg: "#1c1917",
    codeText: "#fef08a",
    headingStyle: "underline",
  },
];

export function stripFrontmatter(md: string): string {
  return md.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "");
}

export function cleanObsidianInlineSyntax(text: string, convertWikiLinks = true): string {
  let out = text.replace(/%%[\s\S]*?%%/g, "");
  // 图片嵌入 ![[xxx.png]] 转提示文字避免残缺方括号
  out = out.replace(/!\[\[([^|\]]+)(?:\|[^\]]+)?\]\]/g, "");
  if (convertWikiLinks) {
    out = out.replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, "$2");
    out = out.replace(/\[\[([^\]]+)\]\]/g, "$1");
  }
  return out;
}

export function parseObsidianMarkdown(raw: string, opts: Partial<CleanOptions> = {}): ParsedBlock[] {
  const options = { ...DEFAULT_CLEAN_OPTIONS, ...opts };
  let source = options.stripFrontmatter ? stripFrontmatter(raw) : raw;
  source = source.replace(/%%[\s\S]*?%%/g, "");

  const lines = source.split(/\r?\n/);
  const blocks: ParsedBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    const codeMatch = trimmed.match(/^```(\w*)/);
    if (codeMatch) {
      const lang = codeMatch[1] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({ kind: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(?:---+|\*\*\*+|___+)$/.test(trimmed)) {
      blocks.push({ kind: "hr" });
      i++;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        kind: "heading",
        level: headingMatch[1].length,
        text: cleanObsidianInlineSyntax(headingMatch[2].trim(), options.convertWikiLinks),
      });
      i++;
      continue;
    }

    // Callout or Blockquote
    if (trimmed.startsWith(">")) {
      const calloutStart = trimmed.match(/^>\s*\[!([a-zA-Z0-9_-]+)\][+-]?\s*(.*)$/);
      if (calloutStart) {
        const calloutType = calloutStart[1].toLowerCase();
        const title = cleanObsidianInlineSyntax(calloutStart[2].trim() || calloutType.toUpperCase(), options.convertWikiLinks);
        const bodyLines: string[] = [];
        i++;
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          const inner = lines[i].replace(/^\s*>\s?/, "");
          if (inner.trim()) {
            bodyLines.push(cleanObsidianInlineSyntax(inner, options.convertWikiLinks));
          }
          i++;
        }
        blocks.push({ kind: "callout", calloutType, title, lines: bodyLines });
        continue;
      }

      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        const inner = lines[i].replace(/^\s*>\s?/, "");
        if (inner.trim()) {
          quoteLines.push(cleanObsidianInlineSyntax(inner, options.convertWikiLinks));
        }
        i++;
      }
      if (quoteLines.length > 0) {
        blocks.push({ kind: "blockquote", lines: quoteLines });
      }
      continue;
    }

    // Table
    if (trimmed.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const parseCells = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => cleanObsidianInlineSyntax(c.trim(), options.convertWikiLinks));
      const headers = parseCells(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim().length > 0) {
        rows.push(parseCells(lines[i]));
        i++;
      }
      blocks.push({ kind: "table", headers, rows });
      continue;
    }

    // Lists (unordered / ordered / tasks)
    const ulMatch = trimmed.match(/^[-*+]\s+(?:\[([ xX])\]\s+)?(.+)$/);
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch);
      const items: Array<{ text: string; checked?: boolean }> = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!ordered) {
          const m = cur.match(/^[-*+]\s+(?:\[([ xX])\]\s+)?(.+)$/);
          if (!m) break;
          items.push({
            text: cleanObsidianInlineSyntax(m[2].trim(), options.convertWikiLinks),
            checked: m[1] !== undefined ? m[1].toLowerCase() === "x" : undefined,
          });
        } else {
          const m = cur.match(/^\d+\.\s+(.+)$/);
          if (!m) break;
          items.push({ text: cleanObsidianInlineSyntax(m[1].trim(), options.convertWikiLinks) });
        }
        i++;
      }
      blocks.push({ kind: "list", ordered, items });
      continue;
    }

    // Paragraph (combine contiguous non-special lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith("#") ||
        cur.startsWith(">") ||
        cur.startsWith("```") ||
        /^(?:---+|\*\*\*+|___+)$/.test(cur) ||
        /^[-*+]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur)
      ) {
        break;
      }
      const cleaned = cleanObsidianInlineSyntax(cur, options.convertWikiLinks);
      if (cleaned) paraLines.push(cleaned);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ kind: "paragraph", text: paraLines.join(" ") });
    } else {
      i++;
    }
  }

  return blocks;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderInlineHtml(
  text: string,
  theme: WechatThemeStyle,
  footnotes: Array<{ title: string; url: string }>,
  linksAsFootnotes: boolean
): string {
  // 允许我们自己的安全彩色 span 透传前先提取，其他全部转义防 XSS
  let safe = escapeHtml(text);

  // 还原受控色标（来自悬浮编辑栏）
  safe = safe
    .replace(/&lt;span class=&quot;zn-c-red&quot;&gt;([\s\S]*?)&lt;\/span&gt;/g, `<span style="color:#e11d48;font-weight:600;">$1</span>`)
    .replace(/&lt;span class=&quot;zn-c-blue&quot;&gt;([\s\S]*?)&lt;\/span&gt;/g, `<span style="color:#2563eb;font-weight:600;">$1</span>`);

  // Markdown 链接 [text](url)
  safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_m, label: string, url: string) => {
    if (linksAsFootnotes) {
      let idx = footnotes.findIndex((f) => f.url === url);
      if (idx === -1) {
        footnotes.push({ title: label, url });
        idx = footnotes.length - 1;
      }
      return `<span style="color:${theme.primary};border-bottom:1px dashed ${theme.primary};">${label}</span><sup style="color:${theme.primary};font-size:11px;">[${idx + 1}]</sup>`;
    }
    return `<a href="${url}" style="color:${theme.primary};text-decoration:underline;">${label}</a>`;
  });

  // 行内代码
  safe = safe.replace(
    /`([^`]+)`/g,
    `<code style="background:#f1f5f9;color:${theme.secondary};padding:2px 6px;border-radius:4px;font-family:Menlo,Consolas,monospace;font-size:13px;">$1</code>`
  );

  // 荧光高亮 ==text==
  safe = safe.replace(
    /==([^=]+)==/g,
    `<mark style="background:#fef08a;color:#1f2937;padding:1px 4px;border-radius:3px;">$1</mark>`
  );

  // 加粗、斜体、删除线
  safe = safe.replace(/\*\*([^*]+)\*\*/g, `<strong style="color:${theme.primary};font-weight:700;">$1</strong>`);
  safe = safe.replace(/\*([^*]+)\*/g, `<em style="font-style:italic;">$1</em>`);
  safe = safe.replace(/~~([^~]+)~~/g, `<del style="color:${theme.mutedColor};">$1</del>`);

  return safe;
}

const CALLOUT_COLOR_MAP: Record<string, { border: string; bg: string; emoji: string }> = {
  tip: { border: "#059669", bg: "#ecfdf5", emoji: "💡" },
  note: { border: "#2563eb", bg: "#eff6ff", emoji: "📝" },
  info: { border: "#0284c7", bg: "#f0f9ff", emoji: "ℹ️" },
  warning: { border: "#d97706", bg: "#fffbeb", emoji: "⚠️" },
  danger: { border: "#dc2626", bg: "#fef2f2", emoji: "🚨" },
  quote: { border: "#64748b", bg: "#f8fafc", emoji: "❝" },
  abstract: { border: "#0891b2", bg: "#ecfeff", emoji: "📋" },
  success: { border: "#16a34a", bg: "#f0fdf4", emoji: "✅" },
  question: { border: "#7c3aed", bg: "#f5f3ff", emoji: "❓" },
  example: { border: "#4f46e5", bg: "#eef2ff", emoji: "✨" },
};

/**
 * 生成 100% 内联 CSS 的微信公众号 / 飞书 / 知乎高颜值富文本 HTML
 */
export function renderWechatHtml(
  rawMarkdown: string,
  themeId: WechatThemeId,
  opts: Partial<CleanOptions> = {}
): string {
  const options = { ...DEFAULT_CLEAN_OPTIONS, ...opts };
  const theme = WECHAT_THEMES.find((t) => t.id === themeId) || WECHAT_THEMES[0];
  const blocks = parseObsidianMarkdown(rawMarkdown, options);
  const footnotes: Array<{ title: string; url: string }> = [];

  const htmlParts: string[] = [];

  for (const block of blocks) {
    switch (block.kind) {
      case "heading": {
        const inner = renderInlineHtml(block.text, theme, footnotes, options.externalLinksAsFootnotes);
        if (block.level === 1) {
          htmlParts.push(
            `<h1 style="font-size:22px;font-weight:700;color:${theme.primary};line-height:1.45;margin:22px 0 14px;padding-bottom:8px;border-bottom:2px solid ${theme.primary};">${inner}</h1>`
          );
        } else if (block.level === 2) {
          if (theme.headingStyle === "pill") {
            htmlParts.push(
              `<h2 style="font-size:17px;font-weight:700;margin:24px 0 12px;line-height:1.5;"><span style="display:inline-block;background:${theme.primary};color:#ffffff;padding:4px 14px;border-radius:999px;">${inner}</span></h2>`
            );
          } else if (theme.headingStyle === "underline") {
            htmlParts.push(
              `<h2 style="font-size:18px;font-weight:700;color:${theme.primary};margin:24px 0 12px;padding-bottom:6px;border-bottom:1.5px solid ${theme.primary};line-height:1.45;">${inner}</h2>`
            );
          } else {
            htmlParts.push(
              `<h2 style="font-size:18px;font-weight:700;color:${theme.primary};margin:24px 0 12px;padding-left:12px;border-left:4px solid ${theme.primary};line-height:1.45;">${inner}</h2>`
            );
          }
        } else {
          htmlParts.push(
            `<h3 style="font-size:16px;font-weight:700;color:${theme.secondary};margin:18px 0 8px;line-height:1.5;">${inner}</h3>`
          );
        }
        break;
      }

      case "paragraph": {
        const inner = renderInlineHtml(block.text, theme, footnotes, options.externalLinksAsFootnotes);
        htmlParts.push(
          `<p style="font-size:15px;color:${theme.textColor};line-height:1.85;margin:0 0 14px;letter-spacing:0.3px;">${inner}</p>`
        );
        break;
      }

      case "callout": {
        const cs = CALLOUT_COLOR_MAP[block.calloutType] || {
          border: theme.primary,
          bg: theme.quoteBg,
          emoji: "📌",
        };
        const titleHtml = renderInlineHtml(block.title, theme, footnotes, options.externalLinksAsFootnotes);
        const bodyHtml = block.lines
          .map(
            (l) =>
              `<p style="font-size:14px;color:${theme.textColor};line-height:1.75;margin:4px 0;">${renderInlineHtml(
                l,
                theme,
                footnotes,
                options.externalLinksAsFootnotes
              )}</p>`
          )
          .join("");
        htmlParts.push(
          `<section style="background:${cs.bg};border-left:4px solid ${cs.border};border-radius:8px;padding:12px 16px;margin:16px 0;"><div style="font-size:15px;font-weight:700;color:${cs.border};margin-bottom:6px;">${cs.emoji} ${titleHtml}</div>${bodyHtml}</section>`
        );
        break;
      }

      case "blockquote": {
        const body = block.lines
          .map(
            (l) =>
              `<p style="font-size:14px;color:${theme.mutedColor};line-height:1.75;margin:4px 0;">${renderInlineHtml(
                l,
                theme,
                footnotes,
                options.externalLinksAsFootnotes
              )}</p>`
          )
          .join("");
        htmlParts.push(
          `<blockquote style="background:${theme.quoteBg};border-left:4px solid ${theme.primary};border-radius:0 6px 6px 0;padding:10px 14px;margin:14px 0;">${body}</blockquote>`
        );
        break;
      }

      case "list": {
        const tag = block.ordered ? "ol" : "ul";
        const itemsHtml = block.items
          .map((item) => {
            const prefix =
              item.checked === true ? "✅ " : item.checked === false ? "⬜ " : "";
            const txt = renderInlineHtml(item.text, theme, footnotes, options.externalLinksAsFootnotes);
            return `<li style="font-size:15px;color:${theme.textColor};line-height:1.8;margin:5px 0;">${prefix}${txt}</li>`;
          })
          .join("");
        htmlParts.push(`<${tag} style="margin:10px 0 14px;padding-left:22px;">${itemsHtml}</${tag}>`);
        break;
      }

      case "code": {
        const dots = options.macCodeDots
          ? `<div style="margin-bottom:8px;line-height:1;"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#ff5f56;margin-right:6px;"></span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#ffbd2e;margin-right:6px;"></span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#27c93f;"></span>${
              block.lang ? `<span style="float:right;font-size:11px;color:#94a3b8;font-family:sans-serif;">${escapeHtml(block.lang)}</span>` : ""
            }</div>`
          : "";
        htmlParts.push(
          `<section style="background:${theme.codeBg};color:${theme.codeText};border-radius:8px;padding:12px 14px;margin:16px 0;overflow-x:auto;">${dots}<pre style="margin:0;font-family:Menlo,Consolas,monospace;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-all;">${escapeHtml(
            block.code
          )}</pre></section>`
        );
        break;
      }

      case "table": {
        const ths = block.headers
          .map(
            (h) =>
              `<th style="background:${theme.quoteBg};color:${theme.primary};font-weight:700;border:1px solid #e2e8f0;padding:8px 10px;text-align:left;font-size:14px;">${renderInlineHtml(
                h,
                theme,
                footnotes,
                options.externalLinksAsFootnotes
              )}</th>`
          )
          .join("");
        const trs = block.rows
          .map(
            (r, idx) =>
              `<tr style="background:${idx % 2 === 1 ? "#fafafa" : "#ffffff"};">${r
                .map(
                  (c) =>
                    `<td style="border:1px solid #e2e8f0;padding:8px 10px;font-size:14px;color:${theme.textColor};">${renderInlineHtml(
                      c,
                      theme,
                      footnotes,
                      options.externalLinksAsFootnotes
                    )}</td>`
                )
                .join("")}</tr>`
          )
          .join("");
        htmlParts.push(
          `<table style="width:100%;border-collapse:collapse;margin:16px 0;border-radius:6px;overflow:hidden;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
        );
        break;
      }

      case "hr": {
        htmlParts.push(`<hr style="border:none;border-top:1px solid #e5e7eb;margin:22px 0;" />`);
        break;
      }
    }
  }

  if (options.externalLinksAsFootnotes && footnotes.length > 0) {
    const fnRows = footnotes
      .map(
        (fn, idx) =>
          `<p style="font-size:12px;color:${theme.mutedColor};line-height:1.6;margin:4px 0;word-break:break-all;">[${idx + 1}] ${escapeHtml(
            fn.title
          )}：${escapeHtml(fn.url)}</p>`
      )
      .join("");
    htmlParts.push(
      `<section style="margin-top:26px;padding-top:12px;border-top:1px dashed #d1d5db;"><p style="font-size:13px;font-weight:700;color:${theme.secondary};margin:0 0 6px;">参考链接</p>${fnRows}</section>`
    );
  }

  return `<section style="background:${theme.bgColor};padding:18px 16px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;box-sizing:border-box;">${htmlParts.join(
    ""
  )}</section>`;
}
