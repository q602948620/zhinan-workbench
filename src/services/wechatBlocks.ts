import { ParsedBlock, parseObsidianMarkdown, stripFrontmatter } from "./markdownClean";

export type WechatLiveBlock =
  | ParsedBlock
  | { kind: "image"; target: string; caption: string };

const IMG_EXT_RE = /\.(png|jpe?g|gif|webp|bmp|svg|avif)(?:[?#].*)?$/i;
const INLINE_IMG_RE = /(!\[\[[^\]\n]+\]\]|!\[[^\]\n]*\]\([^)\n]+\))/g;
const WIKI_IMG_RE = /^!\[\[([^|\]]+)(?:\|([^\]]+))?\]\]$/;
const MD_IMG_RE = /^!\[([^\]]*)\]\((.+)\)$/;

function parseImageToken(token: string): { target: string; caption: string } | null {
  const tr = token.trim();
  const w = tr.match(WIKI_IMG_RE);
  if (w) {
    const target = w[1].trim();
    if (!IMG_EXT_RE.test(target)) return null;
    const alias = (w[2] || "").trim();
    const caption = alias && !/^\d+(?:x\d+)?$/.test(alias) ? alias : target.split("/").pop() || target;
    return { target, caption };
  }
  const m = tr.match(MD_IMG_RE);
  if (m) {
    const rawTarget = m[2].trim().replace(/\s+["'][^"']*["']\s*$/, "").replace(/^<|>$/g, "");
    const target = rawTarget.trim();
    if (!/^https?:\/\//i.test(target) && !IMG_EXT_RE.test(target)) return null;
    const caption = (m[1] || "").trim().replace(/\|\d+(?:x\d+)?$/, "") || target.split("/").pop() || target;
    return { target, caption };
  }
  return null;
}

export function parseWechatLiveBlocks(rawMarkdown: string, hideFirstH1: boolean): WechatLiveBlock[] {
  const body = stripFrontmatter(rawMarkdown || "").replace(/%%[\s\S]*?%%/g, "");
  const lines = body.split(/\r?\n/);
  const out: WechatLiveBlock[] = [];
  let buf: string[] = [];
  let inCode = false;

  const flush = () => {
    if (!buf.length) return;
    out.push(...parseObsidianMarkdown(buf.join("\n"), { stripFrontmatter: false, convertWikiLinks: true }));
    buf = [];
  };

  for (const line of lines) {
    if (line.trim().startsWith("```")) { inCode = !inCode; buf.push(line); continue; }
    if (inCode || !INLINE_IMG_RE.test(line)) { buf.push(line); continue; }
    INLINE_IMG_RE.lastIndex = 0;
    const parts = line.split(INLINE_IMG_RE);
    for (const part of parts) {
      if (!part) continue;
      const img = parseImageToken(part);
      if (img) { flush(); out.push({ kind: "image", target: img.target, caption: img.caption }); }
      else if (part.trim()) { buf.push(part); }
    }
  }
  flush();

  if (hideFirstH1) {
    const idx = out.findIndex((b) => b.kind === "heading" && b.level === 1);
    if (idx >= 0) out.splice(idx, 1);
  }
  return out;
}
