import { App, TFile } from "obsidian";

export interface DiffLine {
  kind: "same" | "add" | "del";
  text: string;
}

export interface AIChangeRecord {
  path: string;
  basename: string;
  changedAt: number;
  before: string;
  after: string;
  addedCount: number;
  removedCount: number;
  yamlIssue: string | null;
}

/**
 * 校验 YAML Frontmatter 是否在外部 AI 改写后出现格式损坏（例如未闭合 --- 或非法缩进）
 */
export function checkYamlHealth(content: string): string | null {
  if (!content.startsWith("---")) return null;
  const lines = content.split(/\r?\n/);
  let closingIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") {
      closingIdx = i;
      break;
    }
  }
  if (closingIdx === -1) return "YAML 头部缺少闭合分隔线 ---";
  const fmLines = lines.slice(1, closingIdx);
  for (const l of fmLines) {
    if (/^\s+/.test(l)) continue;
    const trimmed = l.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("-")) continue;
    if (!trimmed.includes(":")) return `YAML 属性行格式异常：「${trimmed.slice(0, 24)}」`;
  }
  return null;
}

/**
 * 轻量 LCS 逐行 Diff（支持大文档截断保护，瞬间输出红绿变更行）
 */
export function computeLineDiff(before: string, after: string): {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
} {
  const a = before.split(/\r?\n/);
  const b = after.split(/\r?\n/);

  // 保护超长文件性能：超过 350 行采用首尾公共前缀/后缀 + 简化差异对比
  if (a.length * b.length > 90000) {
    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) start++;
    let endA = a.length - 1;
    let endB = b.length - 1;
    while (endA >= start && endB >= start && a[endA] === b[endB]) { endA--; endB--; }
    const out: DiffLine[] = [];
    for (let i = Math.max(0, start - 2); i < start; i++) out.push({ kind: "same", text: a[i] });
    for (let i = start; i <= endA; i++) out.push({ kind: "del", text: a[i] });
    for (let i = start; i <= endB; i++) out.push({ kind: "add", text: b[i] });
    for (let i = endA + 1; i <= Math.min(a.length - 1, endA + 2); i++) out.push({ kind: "same", text: a[i] });
    return { lines: out, addedCount: Math.max(0, endB - start + 1), removedCount: Math.max(0, endA - start + 1) };
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const res: DiffLine[] = [];
  let i = 0, j = 0, addedCount = 0, removedCount = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) { res.push({ kind: "same", text: a[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { res.push({ kind: "del", text: a[i++] }); removedCount++; }
    else { res.push({ kind: "add", text: b[j++] }); addedCount++; }
  }
  while (i < m) { res.push({ kind: "del", text: a[i++] }); removedCount++; }
  while (j < n) { res.push({ kind: "add", text: b[j++] }); addedCount++; }
  return { lines: res, addedCount, removedCount };
}

export class AIChangeGuardService {
  private app: App;
  private snapshots = new Map<string, string>();
  private changes = new Map<string, AIChangeRecord>();
  private snapshotTakenAt = 0;

  constructor(app: App) {
    this.app = app;
  }

  /**
   * 拍摄全库 Markdown 轻量基线快照（启动时自动执行一次，也可在运行 WorkBuddy 前手动点一下更新基线）
   */
  async takeVaultSnapshot(): Promise<number> {
    const files = this.app.vault.getMarkdownFiles();
    this.snapshots.clear();
    for (const f of files) {
      const text = await this.app.vault.cachedRead(f);
      this.snapshots.set(f.path, text);
    }
    this.snapshotTakenAt = Date.now();
    return files.length;
  }

  getSnapshotTime(): number { return this.snapshotTakenAt; }
  getSnapshotCount(): number { return this.snapshots.size; }

  async onFileModified(file: TFile): Promise<boolean> {
    if (file.extension !== "md") return false;
    const after = await this.app.vault.cachedRead(file);
    const before = this.snapshots.get(file.path);
    if (before === undefined) {
      // 新文件或未入基线：记录为空 -> after 供审计
      const diff = computeLineDiff("", after);
      this.changes.set(file.path, {
        path: file.path, basename: file.basename, changedAt: Date.now(),
        before: "", after, addedCount: diff.addedCount, removedCount: 0,
        yamlIssue: checkYamlHealth(after),
      });
      return true;
    }
    if (before === after) {
      this.changes.delete(file.path);
      return false;
    }
    const diff = computeLineDiff(before, after);
    this.changes.set(file.path, {
      path: file.path, basename: file.basename, changedAt: Date.now(),
      before, after, addedCount: diff.addedCount, removedCount: diff.removedCount,
      yamlIssue: checkYamlHealth(after),
    });
    return true;
  }

  getChanges(): AIChangeRecord[] {
    return Array.from(this.changes.values()).sort((a, b) => b.changedAt - a.changedAt);
  }

  acceptChange(path: string): void {
    const rec = this.changes.get(path);
    if (rec) this.snapshots.set(path, rec.after);
    this.changes.delete(path);
  }

  async rollbackChange(path: string): Promise<boolean> {
    const rec = this.changes.get(path);
    if (!rec) return false;
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return false;
    await this.app.vault.modify(file, rec.before);
    this.snapshots.set(path, rec.before);
    this.changes.delete(path);
    return true;
  }
}
