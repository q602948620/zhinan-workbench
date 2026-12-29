const ATTACH_EXT_RE = /\.(png|jpe?g|gif|webp|svg|bmp|ico|avif|pdf|mp3|wav|m4a|ogg|mp4|mov|webm|zip|rar|7z|docx?|xlsx?|pptx?|csv|epub|excalidraw)$/i;

function safeDecode(raw: string): string {
  const cleaned = raw.trim().replace(/^<|>$/g, "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
  try { return decodeURIComponent(cleaned); } catch { return cleaned; }
}

function pushRef(out: Set<string>, raw: string): void {
  const base = safeDecode(raw.split("|")[0].split("#")[0].split("?")[0]);
  if (!base || /^https?:\/\//i.test(base) || base.startsWith("data:")) return;
  const low = base.toLowerCase();
  out.add(low);
  const seg = low.split("/").pop();
  if (seg) out.add(seg);
}

export function extractReferencedTargets(content: string, isCanvas = false): string[] {
  const out = new Set<string>();
  if (!content) return [];
  let m: RegExpExecArray | null;
  const wikiRe = /!?\[\[([^\]\n]+)\]\]/g;
  while ((m = wikiRe.exec(content)) !== null) pushRef(out, m[1]);
  const mdRe = /!?\[[^\]]*\]\(([^)\n]+)\)/g;
  while ((m = mdRe.exec(content)) !== null) pushRef(out, m[1].replace(/\s+["'][^"']*["']\s*$/, ""));
  const htmlRe = /(?:src|href)\s*=\s*["']([^"'\n]+)["']/gi;
  while ((m = htmlRe.exec(content)) !== null) pushRef(out, m[1]);
  if (isCanvas) {
    const cvRe = /"file"\s*:\s*"([^"]+)"/g;
    while ((m = cvRe.exec(content)) !== null) pushRef(out, m[1]);
  }
  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (fmMatch) {
    const valRe = /:\s*["']?([^"'\r\n]+)["']?/g;
    while ((m = valRe.exec(fmMatch[1])) !== null) {
      if (ATTACH_EXT_RE.test(m[1].trim())) pushRef(out, m[1]);
    }
  }
  return Array.from(out);
}

export function isAttachmentReferenced(filePath: string, fileName: string, refSet: Set<string>): boolean {
  const normPath = safeDecode(filePath).toLowerCase();
  const normName = safeDecode(fileName).toLowerCase();
  return refSet.has(normPath) || refSet.has(normName);
}

export function classifyEmptyNote(basename: string, content: string): "纯空笔记" | "空白未命名草稿" | null {
  const trimmed = (content || "").trim();
  if (trimmed.length === 0) return "纯空笔记";
  if (/^---\r?\n/.test(trimmed)) return null;
  if (/^(未命名|untitled)(\s*\d*)?$/i.test(basename.trim()) && trimmed.replace(/^#+\s*/, "").trim().length < 12) {
    return "空白未命名草稿";
  }
  return null;
}

export function rewriteAttachmentReferences(
  content: string, oldPath: string, oldName: string, keepPath: string, keepName: string
): { next: string; changed: boolean } {
  let next = content;
  const pairs: Array<[string, string]> = [[oldPath, keepPath], [encodeURI(oldPath), encodeURI(keepPath)], [oldName, keepName], [encodeURI(oldName), encodeURI(keepName)]];
  for (const [from, to] of pairs) {
    if (!from || from === to || !next.includes(from)) continue;
    next = next.split(from).join(to);
  }
  return { next, changed: next !== content };
}

export function computeVaultHealthScore(orphans: number, emptyNotes: number, emptyFolders: number, dupes: number, broken: number): number {
  const penalty = Math.min(25, orphans * 2) + Math.min(15, emptyNotes * 2) + Math.min(10, emptyFolders) + Math.min(20, dupes * 4) + Math.min(15, broken);
  return Math.max(20, Math.min(100, 100 - penalty));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
