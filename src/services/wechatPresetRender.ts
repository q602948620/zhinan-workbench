import { parseWechatLiveBlocks } from "./wechatBlocks";
import { escWechat, renderPresetHeading, renderPresetInline, WechatFootnote } from "./wechatPresetInline";
import { WechatStyleConfig } from "./wechatPresetTypes";

export interface WechatRenderContext {
  forClipboard?: boolean;
  fallbackTitle?: string;
  resolveImageUrl?: (target: string) => string | null;
}

const FONT_MAP = {
  sans: "-apple-system,BlinkMacSystemFont,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif",
  serif: "'Songti SC','Noto Serif SC','SimSun',Georgia,serif",
  kai: "'Kaiti SC','STKaiti','KaiTi','FangSong',serif",
  mono: "Menlo,Consolas,'Courier New','PingFang SC','Microsoft YaHei',monospace",
};

export function renderDoocsWechatHtml(
  rawMarkdown: string, cfg: WechatStyleConfig, ctx: WechatRenderContext = {}
): { html: string; localImageCount: number } {
  const blocks = parseWechatLiveBlocks(rawMarkdown, cfg.hideFirstH1);
  const c = cfg.primaryColor;
  const fs = cfg.fontSize;
  const pAlign = cfg.justifyAlign ? "text-align:justify;" : "";
  const pIndent = cfg.firstLineIndent ? "text-indent:2em;" : "";
  const footnotes: WechatFootnote[] = [];
  const parts: string[] = [];
  let localImageCount = 0;
  const hasH1 = blocks.some((b) => b.kind === "heading" && b.level === 1);
  if (!cfg.hideFirstH1 && !hasH1 && ctx.fallbackTitle) {
    parts.push(renderPresetHeading(1, renderPresetInline(ctx.fallbackTitle, c, footnotes, cfg.externalLinksAsFootnotes), cfg));
  }

  for (const b of blocks) {
    if (b.kind === "heading") {
      parts.push(renderPresetHeading(b.level, renderPresetInline(b.text, c, footnotes, cfg.externalLinksAsFootnotes), cfg));
    } else if (b.kind === "paragraph") {
      const inner = renderPresetInline(b.text, c, footnotes, cfg.externalLinksAsFootnotes);
      parts.push(`<p style="font-size:${fs}px;color:#333333;line-height:1.8;letter-spacing:0.04em;margin:0 0 16px;${pAlign}${pIndent}">${inner}</p>`);
    } else if (b.kind === "image") {
      const isHttp = /^https?:\/\//i.test(b.target);
      if (!isHttp) localImageCount++;
      const previewUrl = isHttp ? b.target : (!ctx.forClipboard ? ctx.resolveImageUrl?.(b.target) : null);
      if (previewUrl) {
        parts.push(`<figure style="margin:18px 0;text-align:center;"><img src="${escWechat(previewUrl)}" alt="${escWechat(b.caption)}" style="max-width:100%;border-radius:8px;box-shadow:0 4px 16px rgba(15,23,42,0.08);display:block;margin:0 auto;" /><figcaption style="font-size:12.5px;color:#888888;margin-top:8px;">${escWechat(b.caption)}</figcaption></figure>`);
      } else if (cfg.imagePlaceholder) {
        parts.push(`<section style="margin:16px 0;padding:12px 16px;border:1.5px dashed ${c};border-radius:8px;background:#f8fafc;color:${c};font-size:13.5px;text-align:center;">🖼️ <strong>此处补传本地图片：</strong>${escWechat(b.caption)}</section>`);
      }
    } else if (b.kind === "blockquote" || b.kind === "callout") {
      const title = b.kind === "callout" ? `<p style="font-size:${fs}px;font-weight:700;color:${c};margin:0 0 6px;">📌 ${renderPresetInline(b.title, c, footnotes, cfg.externalLinksAsFootnotes)}</p>` : "";
      const body = b.lines.map((l) => `<p style="font-size:${fs - 1}px;color:#555555;line-height:1.75;margin:4px 0;">${renderPresetInline(l, c, footnotes, cfg.externalLinksAsFootnotes)}</p>`).join("");
      parts.push(`<blockquote style="margin:18px 0;padding:12px 16px;border-left:4px solid ${c};background:#f7f8fa;border-radius:0 8px 8px 0;">${title}${body}</blockquote>`);
    } else if (b.kind === "list") {
      const tag = b.ordered ? "ol" : "ul";
      const lis = b.items.map((it) => `<li style="font-size:${fs}px;color:#333333;line-height:1.8;margin:6px 0;">${it.checked === true ? "✅ " : it.checked === false ? "⬜ " : ""}${renderPresetInline(it.text, c, footnotes, cfg.externalLinksAsFootnotes)}</li>`).join("");
      parts.push(`<${tag} style="margin:10px 0 16px;padding-left:22px;">${lis}</${tag}>`);
    } else if (b.kind === "code") {
      const dots = cfg.macCodeDots ? `<div style="margin-bottom:8px;line-height:1;"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#ff5f56;margin-right:6px;"></span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#ffbd2e;margin-right:6px;"></span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#27c93f;"></span></div>` : "";
      parts.push(`<section style="background:#1e293b;color:#e2e8f0;border-radius:8px;padding:13px 15px;margin:18px 0;overflow-x:auto;">${dots}<pre style="margin:0;font-family:Menlo,Consolas,monospace;font-size:13px;line-height:1.65;white-space:pre-wrap;word-break:break-all;">${escWechat(b.code)}</pre></section>`);
    } else if (b.kind === "table") {
      const ths = b.headers.map((h) => `<th style="background:#f1f5f9;color:${c};font-weight:700;border:1px solid #e2e8f0;padding:8px 10px;font-size:${fs - 1}px;text-align:left;">${renderPresetInline(h, c, footnotes, cfg.externalLinksAsFootnotes)}</th>`).join("");
      const trs = b.rows.map((r, idx) => `<tr style="background:${idx % 2 ? "#f8fafc" : "#ffffff"};">${r.map((cell) => `<td style="border:1px solid #e2e8f0;padding:8px 10px;font-size:${fs - 1}px;color:#333333;">${renderPresetInline(cell, c, footnotes, cfg.externalLinksAsFootnotes)}</td>`).join("")}</tr>`).join("");
      parts.push(`<table style="width:100%;border-collapse:collapse;margin:18px 0;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`);
    } else if (b.kind === "hr") {
      parts.push(`<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />`);
    }
  }
  if (cfg.externalLinksAsFootnotes && footnotes.length > 0) {
    const fns = footnotes.map((f, i) => `<p style="font-size:12px;color:#666666;line-height:1.6;margin:4px 0;word-break:break-all;">[${i + 1}] ${escWechat(f.title)}：${escWechat(f.url)}</p>`).join("");
    parts.push(`<section style="margin-top:28px;padding-top:12px;border-top:1px dashed #cbd5e1;"><p style="font-size:13px;font-weight:700;color:${c};margin:0 0 6px;">参考链接</p>${fns}</section>`);
  }
  const html = `<section style="background:#ffffff;padding:20px 16px;font-family:${FONT_MAP[cfg.fontFamily]};box-sizing:border-box;">${parts.join("")}</section>`;
  return { html, localImageCount };
}
