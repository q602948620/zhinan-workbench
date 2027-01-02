import { WechatStyleConfig } from "./wechatPresetTypes";

export interface WechatFootnote { title: string; url: string; }

export function escWechat(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderPresetInline(
  text: string, color: string, footnotes: WechatFootnote[], asFootnotes: boolean
): string {
  let s = escWechat(text);
  s = s.replace(/`([^`]+)`/g, `<code style="background:rgba(15,23,42,0.06);color:${color};padding:2px 6px;border-radius:4px;font-family:Menlo,Consolas,monospace;font-size:0.9em;">$1</code>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, `<strong style="color:${color};font-weight:700;">$1</strong>`);
  s = s.replace(/==([^=]+)==/g, `<mark style="background:#fef08a;color:#1f2937;padding:1px 4px;border-radius:3px;">$1</mark>`);
  s = s.replace(/\*([^*]+)\*/g, `<em style="font-style:italic;color:#475569;">$1</em>`);
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_m, title: string, url: string) => {
    if (!asFootnotes) return `<a href="${url}" style="color:${color};text-decoration:none;border-bottom:1px solid ${color};">${title}</a>`;
    footnotes.push({ title, url });
    return `<span style="color:${color};border-bottom:1px dashed ${color};">${title}</span><sup style="color:${color};font-size:11px;font-weight:700;">[${footnotes.length}]</sup>`;
  });
  return s;
}

export function renderPresetHeading(level: number, inner: string, cfg: WechatStyleConfig): string {
  const c = cfg.primaryColor;
  if (cfg.layout === "classic") {
    if (level === 1) return `<h1 style="text-align:center;font-size:${cfg.fontSize + 6}px;font-weight:700;color:#1f2937;margin:28px 0 18px;line-height:1.45;"><span style="display:inline-block;padding:0 10px 8px;border-bottom:2px solid ${c};">${inner}</span></h1>`;
    if (level === 2) return `<h2 style="text-align:center;margin:30px 0 16px;line-height:1.5;"><span style="display:inline-block;background:${c};color:#ffffff;font-size:${cfg.fontSize + 1}px;font-weight:700;padding:5px 18px;border-radius:6px;letter-spacing:0.5px;">${inner}</span></h2>`;
    return `<h3 style="font-size:${cfg.fontSize + 1}px;font-weight:700;color:#1f2937;margin:22px 0 10px;padding-left:10px;border-left:3.5px solid ${c};line-height:1.45;">${inner}</h3>`;
  }
  if (cfg.layout === "grace") {
    if (level === 1) return `<h1 style="text-align:center;font-size:${cfg.fontSize + 6}px;font-weight:700;color:${c};margin:28px 0 18px;line-height:1.45;letter-spacing:1px;">${inner}</h1>`;
    if (level === 2) return `<h2 style="font-size:${cfg.fontSize + 2}px;font-weight:700;color:${c};margin:28px 0 14px;padding-bottom:6px;border-bottom:1.5px solid ${c};line-height:1.45;">✦ ${inner}</h2>`;
    return `<h3 style="font-size:${cfg.fontSize + 1}px;font-weight:700;color:${c};margin:20px 0 10px;line-height:1.45;">${inner}</h3>`;
  }
  if (level === 1) return `<h1 style="font-size:${cfg.fontSize + 6}px;font-weight:700;color:#111827;margin:24px 0 14px;line-height:1.4;">${inner}</h1>`;
  if (level === 2) return `<h2 style="font-size:${cfg.fontSize + 2}px;font-weight:700;color:#111827;margin:24px 0 12px;padding-left:11px;border-left:4px solid ${c};line-height:1.45;">${inner}</h2>`;
  return `<h3 style="font-size:${cfg.fontSize + 1}px;font-weight:700;color:${c};margin:18px 0 8px;line-height:1.45;">${inner}</h3>`;
}
