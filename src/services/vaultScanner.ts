import { App, TFile } from "obsidian";
import { CalendarDayNote, ScannedTask } from "../types";
import { formatDateYYYYMMDD } from "../utils/pinyin";

const TASK_LINE_REGEX = /^((?:>\s*)*)(?:[-*+])\s+\[([ xX])\]\s+(.*)$/;
const CALLOUT_HEADER_REGEX = /^>\s*\[!([a-zA-Z0-9_-]+)\]([+-]?)\s*(.*)$/;
const TAG_REGEX = /#([^\s#.,;:!?()[\]{}]+)/g;

/**
 * 解析 Markdown 文本中的所有待办任务：
 * 1. 自动忽略代码块 ``` 内的示例文本
 * 2. 完整穿透识别 Callout 提示框（如 `> - [ ] ...`）及嵌套提示框内的待办任务
 */
export function extractTasksFromContent(content: string, filePath: string, fileName: string): ScannedTask[] {
  const lines = content.split(/\r?\n/);
  const tasks: ScannedTask[] = [];
  const folder = filePath.includes("/") ? filePath.slice(0, filePath.lastIndexOf("/")) : "根目录";

  let inCodeBlock = false;
  let activeCalloutType: string | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    // 追踪 Callout 状态
    if (trimmed.startsWith(">")) {
      const headerMatch = line.match(CALLOUT_HEADER_REGEX);
      if (headerMatch) {
        activeCalloutType = headerMatch[1].toLowerCase();
        continue;
      }
    } else {
      activeCalloutType = undefined;
    }

    const taskMatch = line.match(TASK_LINE_REGEX);
    if (!taskMatch) continue;

    const quotePrefix = taskMatch[1] || "";
    const statusChar = taskMatch[2];
    const body = taskMatch[3].trim();
    if (!body) continue;

    const completed = statusChar.toLowerCase() === "x";
    const inCallout = quotePrefix.includes(">");

    const tags: string[] = [];
    let m: RegExpExecArray | null;
    TAG_REGEX.lastIndex = 0;
    while ((m = TAG_REGEX.exec(body)) !== null) {
      tags.push(m[1]);
    }

    const isHigh =
      tags.some((t) => ["重要", "紧急", "high", "urgent", "p0", "p1"].includes(t.toLowerCase())) ||
      /[🔺⏫🔥]/u.test(body);

    tasks.push({
      filePath,
      fileName,
      lineNumber: i,
      rawLine: line,
      text: body,
      completed,
      inCallout,
      calloutType: inCallout ? activeCalloutType || "quote" : undefined,
      priority: isHigh ? "high" : "normal",
      tags,
      folder,
    });
  }

  return tasks;
}

/**
 * 精准修改指定行的待办勾选状态，兼容普通列表与 Callout 引用前缀
 */
export function toggleTaskLine(content: string, lineNumber: number, markCompleted: boolean): string {
  const lines = content.split(/\r?\n/);
  if (lineNumber < 0 || lineNumber >= lines.length) {
    return content;
  }
  const line = lines[lineNumber];
  const updated = line.replace(/^((?:>\s*)*[-*+]\s+\[)([ xX])(\]\s+.*)$/, (_, pre, _cur, post) => {
    return `${pre}${markCompleted ? "x" : " "}${post}`;
  });
  lines[lineNumber] = updated;
  return lines.join("\n");
}

/**
 * 提取笔记所属日期：
 * 优先 YAML date/created 属性 → 其次文件名中的日期 → 最后文件创建时间
 * 彻底解决“改了笔记标题，挂历上就找不到这篇笔记”的痛点！
 */
export function extractDateKeyFromNote(
  basename: string,
  frontmatterDate: unknown,
  ctimeMs: number
): { dateKey: string; dateSource: "frontmatter" | "filename" | "ctime" } {
  if (typeof frontmatterDate === "string") {
    const fmMatch = frontmatterDate.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
    if (fmMatch) {
      const y = fmMatch[1];
      const m = fmMatch[2].padStart(2, "0");
      const d = fmMatch[3].padStart(2, "0");
      return { dateKey: `${y}-${m}-${d}`, dateSource: "frontmatter" };
    }
  } else if (frontmatterDate instanceof Date && !Number.isNaN(frontmatterDate.getTime())) {
    return { dateKey: formatDateYYYYMMDD(frontmatterDate), dateSource: "frontmatter" };
  }

  const nameMatch = basename.match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/);
  if (nameMatch) {
    const month = Number(nameMatch[2]);
    const day = Number(nameMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        dateKey: `${nameMatch[1]}-${nameMatch[2]}-${nameMatch[3]}`,
        dateSource: "filename",
      };
    }
  }

  return {
    dateKey: formatDateYYYYMMDD(new Date(ctimeMs)),
    dateSource: "ctime",
  };
}

/**
 * 提取干净的正文摘要（用于高颜值卡片墙 Gallery 展示）
 */
export function extractSummaryPreview(content: string, maxLen = 88): string {
  const withoutYaml = content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
  const plain = withoutYaml
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[\[[^\]]+\]\]/g, "")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^>\s*\[![a-zA-Z0-9_-]+\][+-]?\s*/gm, "")
    .replace(/^[\s>#*\-+]+/gm, "")
    .replace(/[*_`~==]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!plain) return "暂无正文摘要，点击打开继续记录……";
  return plain.length > maxLen ? `${plain.slice(0, maxLen)}…` : plain;
}

export interface GalleryCardItem {
  file: TFile;
  title: string;
  folder: string;
  excerpt: string;
  tags: string[];
  mtime: number;
  dateKey: string;
}

export interface VaultScanResult {
  totalNotes: number;
  recent7DaysCount: number;
  tasks: ScannedTask[];
  calendarMap: Map<string, CalendarDayNote[]>;
  heatmapCounts: Map<string, number>;
  recentFiles: TFile[];
  galleryItems: GalleryCardItem[];
  folders: string[];
}

export async function scanVaultSnapshot(app: App, galleryFolderFilter = ""): Promise<VaultScanResult> {
  const files = app.vault.getMarkdownFiles();
  const tasks: ScannedTask[] = [];
  const calendarMap = new Map<string, CalendarDayNote[]>();
  const heatmapCounts = new Map<string, number>();
  const folderSet = new Set<string>();

  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  let recent7DaysCount = 0;

  const sortedByMtime = [...files].sort((a, b) => b.stat.mtime - a.stat.mtime);

  // 并发分批读取，控制峰值开销
  const galleryCandidates: GalleryCardItem[] = [];

  for (const file of sortedByMtime) {
    const folder = file.parent?.path && file.parent.path !== "/" ? file.parent.path : "根目录";
    folderSet.add(folder);

    if (file.stat.mtime >= sevenDaysAgo) {
      recent7DaysCount++;
    }

    const cache = app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter as Record<string, unknown> | undefined;
    const fmDate: unknown = fm?.date ?? fm?.created ?? fm?.["创建日期"] ?? fm?.["日期"];

    const { dateKey, dateSource } = extractDateKeyFromNote(file.basename, fmDate, file.stat.ctime);
    const dayList = calendarMap.get(dateKey) || [];
    dayList.push({
      path: file.path,
      basename: file.basename,
      dateKey,
      dateSource,
    });
    calendarMap.set(dateKey, dayList);

    // 热力图同时计入修改日，反映真实活跃度
    const mDateKey = formatDateYYYYMMDD(new Date(file.stat.mtime));
    heatmapCounts.set(mDateKey, (heatmapCounts.get(mDateKey) || 0) + 1);
    if (dateKey !== mDateKey) {
      heatmapCounts.set(dateKey, (heatmapCounts.get(dateKey) || 0) + 1);
    }

    const matchesGallery =
      !galleryFolderFilter ||
      file.path.startsWith(`${galleryFolderFilter}/`) ||
      folder === galleryFolderFilter;
    const needsGalleryExcerpt = matchesGallery && galleryCandidates.length < 18;
    const mayHaveTasks =
      !cache ||
      Boolean(cache.listItems?.some((li) => li.task !== undefined)) ||
      Boolean(cache.sections?.some((s) => s.type === "callout" || s.type === "blockquote"));

    if (!mayHaveTasks && !needsGalleryExcerpt) {
      continue;
    }

    // 扫描内容（任务 + 卡片墙摘要）
    const content = await app.vault.cachedRead(file);
    if (mayHaveTasks) {
      const fileTasks = extractTasksFromContent(content, file.path, file.basename);
      if (fileTasks.length > 0) {
        tasks.push(...fileTasks);
      }
    }

    if (needsGalleryExcerpt) {
      const fmTags: string[] = [];
      if (Array.isArray(fm?.tags)) {
        fm.tags.forEach((t: unknown) => {
          if (typeof t === "string") fmTags.push(t.replace(/^#/, ""));
        });
      } else if (typeof fm?.tags === "string") {
        fmTags.push(fm.tags.replace(/^#/, ""));
      }
      if (cache?.tags) {
        cache.tags.forEach((t) => {
          const clean = t.tag.replace(/^#/, "");
          if (!fmTags.includes(clean)) fmTags.push(clean);
        });
      }

      galleryCandidates.push({
        file,
        title: typeof fm?.title === "string" && fm.title.trim() ? fm.title.trim() : file.basename,
        folder,
        excerpt: extractSummaryPreview(content, 86),
        tags: fmTags.slice(0, 3),
        mtime: file.stat.mtime,
        dateKey,
      });
    }
  }

  return {
    totalNotes: files.length,
    recent7DaysCount,
    tasks,
    calendarMap,
    heatmapCounts,
    recentFiles: sortedByMtime.slice(0, 10),
    galleryItems: galleryCandidates,
    folders: Array.from(folderSet).sort(),
  };
}

export async function toggleTaskInVault(app: App, task: ScannedTask): Promise<boolean> {
  const file = app.vault.getAbstractFileByPath(task.filePath);
  if (!(file instanceof TFile)) return false;

  const content = await app.vault.read(file);
  const nextCompleted = !task.completed;
  const updated = toggleTaskLine(content, task.lineNumber, nextCompleted);
  if (updated !== content) {
    await app.vault.modify(file, updated);
    return true;
  }
  return false;
}
