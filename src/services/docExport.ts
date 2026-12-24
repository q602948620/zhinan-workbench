import { WechatThemeId } from "../types";
import { renderWechatHtml, stripFrontmatter } from "./markdownClean";

export interface ChapterSlice {
  id: string;
  title: string;
  level: number;
  markdown: string;
}

/**
 * 按 H1/H2 标题将 Markdown 拆分为可勾选章节，支持用户「局部导出指定章节」
 */
export function splitMarkdownByChapters(rawMarkdown: string): ChapterSlice[] {
  const clean = stripFrontmatter(rawMarkdown);
  const lines = clean.split(/\r?\n/);
  const slices: ChapterSlice[] = [];
  let curTitle = "前言 / 正文开头";
  let curLevel = 0;
  let buf: string[] = [];
  let inCode = false;

  const flush = () => {
    const joined = buf.join("\n").trim();
    if (joined) {
      slices.push({
        id: `ch-${slices.length + 1}`,
        title: curTitle,
        level: curLevel,
        markdown: joined,
      });
    }
    buf = [];
  };

  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith("```")) inCode = !inCode;
    const hMatch = !inCode ? t.match(/^(#{1,2})\s+(.+)$/) : null;
    if (hMatch) {
      flush();
      curLevel = hMatch[1].length;
      curTitle = hMatch[2].replace(/[*_`[\]]/g, "").trim();
      buf.push(line);
    } else {
      buf.push(line);
    }
  }
  flush();

  if (slices.length === 0) {
    return [{ id: "ch-1", title: "全部正文", level: 1, markdown: clean }];
  }
  return slices;
}

export interface DocExportOptions {
  title: string;
  author: string;
  subtitle: string;
  themeId: WechatThemeId;
  includeCover: boolean;
  includeToc: boolean;
  selectedChapters: ChapterSlice[];
}

function escapeXml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildCoverAndTocHtml(opts: DocExportOptions): string {
  const parts: string[] = [];
  if (opts.includeCover) {
    const dateStr = new Date().toISOString().slice(0, 10);
    parts.push(
      `<div style="padding:26px 0 22px;border-bottom:2px solid #1e293b;margin-bottom:22px;">` +
        `<div style="font-size:26px;font-weight:700;color:#0f172a;margin-bottom:8px;">${escapeXml(opts.title)}</div>` +
        `<div style="font-size:13px;color:#64748b;">作者：${escapeXml(opts.author || "obsidian指南")} · 导出日期：${dateStr}${
          opts.subtitle ? ` · ${escapeXml(opts.subtitle)}` : ""
        }</div></div>`
    );
  }
  if (opts.includeToc && opts.selectedChapters.length > 1) {
    const tocItems = opts.selectedChapters
      .map((c, idx) => `<li style="margin:4px 0;font-size:13.5px;color:#334155;">${idx + 1}. ${escapeXml(c.title)}</li>`)
      .join("");
    parts.push(
      `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 18px;margin-bottom:22px;">` +
        `<div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:8px;">目录（Contents）</div>` +
        `<ul style="list-style:none;padding:0;margin:0;">${tocItems}</ul></div>`
    );
  }
  return parts.join("");
}

/**
 * 生成 Microsoft Word & WPS 双击直接可编辑的富格式 Word 文档（保留提示框、表格、颜色与目录）
 */
export function buildWordCompatibleDoc(opts: DocExportOptions): string {
  const combinedMd = opts.selectedChapters.map((c) => c.markdown).join("\n\n");
  const bodyHtml = renderWechatHtml(combinedMd, opts.themeId, {
    stripFrontmatter: true,
    convertWikiLinks: true,
    externalLinksAsFootnotes: false,
    macCodeDots: false,
  });
  const coverToc = buildCoverAndTocHtml(opts);

  return `\ufeff<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeXml(opts.title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
  @page { size: A4; margin: 2.2cm 2.4cm; }
  body { font-family: "Microsoft YaHei", "PingFang SC", "SimSun", sans-serif; color: #1f2937; line-height: 1.75; }
  section, blockquote, table, pre { page-break-inside: avoid; }
</style>
</head>
<body>${coverToc}${bodyHtml}</body>
</html>`;
}

/**
 * 生成适合打印/另存为矢量 PDF 的高颜值排版页（自动避免提示框、代码块跨页截断）
 */
export function buildPrintablePdfHtml(opts: DocExportOptions): string {
  const combinedMd = opts.selectedChapters.map((c) => c.markdown).join("\n\n");
  const bodyHtml = renderWechatHtml(combinedMd, opts.themeId, {
    stripFrontmatter: true,
    convertWikiLinks: true,
    externalLinksAsFootnotes: true,
    macCodeDots: true,
  });
  const coverToc = buildCoverAndTocHtml(opts);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeXml(opts.title)}</title>
<style>
  @page { size: A4; margin: 18mm 18mm 20mm 18mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { max-width: 780px; margin: 0 auto; padding: 12px 16px; background: #fff; font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
  section, blockquote, pre, table { break-inside: avoid; page-break-inside: avoid; }
</style>
</head>
<body>${coverToc}${bodyHtml}</body>
</html>`;
}

export function triggerPrintToPdf(printableHtml: string): boolean {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";

  let printed = false;
  const runPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 1500);
    }
  };

  iframe.onload = () => window.setTimeout(runPrint, 80);
  iframe.srcdoc = printableHtml;
  document.body.appendChild(iframe);
  window.setTimeout(runPrint, 900);
  return true;
}
