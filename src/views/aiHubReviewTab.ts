import { Notice, TFile } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { markReviewCompleted } from "../services/aiWorkflow";
import { extractSummaryPreview } from "../services/vaultScanner";
import { formatDateYYYYMMDD } from "../utils/pinyin";

function isPendingReviewFile(plugin: ZhinanWorkbenchPlugin, file: TFile): boolean {
  const cache = plugin.app.metadataCache.getFileCache(file);
  const fm = cache?.frontmatter;
  if (fm?.review === "pending" || fm?.status === "待审阅") return true;
  const fmTags = Array.isArray(fm?.tags) ? fm.tags.map(String) : typeof fm?.tags === "string" ? [fm.tags] : [];
  const inlineTags = (cache?.tags || []).map((t) => t.tag.replace(/^#/, ""));
  const allTags = [...fmTags, ...inlineTags].map((s) => s.toLowerCase());
  return allTags.some((t) => ["待审阅", "ai-draft", "ai-generated", "ai草稿"].includes(t));
}

export async function renderAIReviewTab(
  container: HTMLElement,
  plugin: ZhinanWorkbenchPlugin,
  proActive: boolean,
  onRefresh: () => void
): Promise<void> {
  const files = plugin.app.vault
    .getMarkdownFiles()
    .filter((f) => isPendingReviewFile(plugin, f))
    .sort((a, b) => b.stat.mtime - a.stat.mtime);

  const headCard = container.createDiv({ cls: "zn-card zn-wide-card" });
  const head = headCard.createDiv({ cls: "zn-card-header" });
  head.createEl("h3", { text: `👀 待我审阅队列（共 ${files.length} 篇 AI 产出）` });
  head.createSpan({ cls: "zn-card-meta", text: "自动聚合含 #待审阅 / #ai-draft 标签的笔记" });

  if (files.length === 0) {
    headCard.createDiv({
      cls: "zn-empty-state",
      text: "🎉 太棒了，当前没有待审阅的 AI 草稿！只要在 WorkBuddy 生成的笔记中加上 #待审阅 标签（我们的 AI-RULES.md 已自动要求），就会出现在这里供你逐篇内化。",
    });
    return;
  }

  const displayList = proActive ? files : files.slice(0, 3);
  const grid = headCard.createDiv({ cls: "zn-gallery-grid" });

  for (const file of displayList) {
    const content = await plugin.app.vault.cachedRead(file);
    const card = grid.createDiv({ cls: "zn-gallery-item" });
    card.createDiv({ cls: "zn-gallery-accent zn-review-accent" });

    const body = card.createDiv({ cls: "zn-gallery-body" });
    body.createDiv({ cls: "zn-gallery-folder", text: `🤖 ${formatDateYYYYMMDD(new Date(file.stat.mtime))} · ${file.parent?.path || "根目录"}` });
    body.createEl("h4", { cls: "zn-gallery-title", text: file.basename });
    body.createEl("p", { cls: "zn-gallery-excerpt", text: extractSummaryPreview(content, 85) });

    const foot = body.createDiv({ cls: "zn-review-actions" });
    const doneBtn = foot.createEl("button", { cls: "zn-btn zn-btn-primary zn-btn-sm", text: "✅ 已内化" });
    doneBtn.addEventListener("click", (e) => { void (async () => {
      e.stopPropagation();
      const raw = await plugin.app.vault.read(file);
      await plugin.app.vault.modify(file, markReviewCompleted(raw));
      new Notice(`✅ 已将「${file.basename}」标记为已内化！`);
      onRefresh();
    })(); });

    const openBtn = foot.createEl("button", { cls: "zn-btn zn-btn-secondary zn-btn-sm", text: "📝 精读" });
    openBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      void plugin.app.workspace.getLeaf(false).openFile(file);
    });

    const delBtn = foot.createEl("button", { cls: "zn-btn zn-btn-ghost zn-btn-sm", text: "🗑️" });
    delBtn.addEventListener("click", (e) => { void (async () => {
      e.stopPropagation();
      await plugin.app.fileManager.trashFile(file);
      new Notice(`已将废稿「${file.basename}」安全移至系统回收站`);
      onRefresh();
    })(); });
  }

  if (!proActive && files.length > 3) {
    const up = headCard.createDiv({ cls: "zn-gallery-upsell" });
    up.createSpan({ text: `还有 ${files.length - 3} 篇待审阅 AI 笔记 · 解锁 Pro 畅享完整审阅工作台` });
    const btn = up.createEl("button", { cls: "zn-btn zn-btn-pro zn-btn-sm", text: "💎 解锁 Pro" });
    btn.addEventListener("click", () => plugin.openProUpgrade("AI 产出完整审阅队列", onRefresh));
  }
}
