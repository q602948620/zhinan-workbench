import { App, Modal, Notice, Platform, TFile, normalizePath } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { formatDateYYYYMMDD, formatTimeHHMM } from "../utils/pinyin";

export class QuickCaptureModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;
  private onSaved?: () => void;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin, onSaved?: () => void) {
    super(app);
    this.plugin = plugin;
    this.onSaved = onSaved;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("zn-modal", "zn-capture-modal");

    contentEl.createEl("h3", { text: "⚡ 极速闪念记录" });
    contentEl.createEl("p", {
      cls: "zn-muted",
      text: "像 flomo 一样随时记下想法或待办，自动按时间归档进今日日记或收件箱。",
    });

    const targetRow = contentEl.createDiv({ cls: "zn-capture-row" });
    targetRow.createSpan({ text: "保存目标：" });
    const targetSelect = targetRow.createEl("select", { cls: "zn-select" });
    targetSelect.createEl("option", { value: "inbox", text: `📥 收件箱 (${this.plugin.settings.inboxFilePath})` });
    targetSelect.createEl("option", { value: "daily", text: `📅 今日日记 (${this.plugin.settings.dailyNotesFolder}/${formatDateYYYYMMDD(new Date())}.md)` });

    const typeRow = contentEl.createDiv({ cls: "zn-capture-row" });
    typeRow.createSpan({ text: "记录类型：" });
    const typeSelect = typeRow.createEl("select", { cls: "zn-select" });
    typeSelect.createEl("option", { value: "memo", text: "💡 灵感笔记（带时间戳）" });
    typeSelect.createEl("option", { value: "todo", text: "☑️ 待办任务（自动出现在首页待办）" });
    typeSelect.createEl("option", { value: "todo-high", text: "🔥 重要待办（标红置顶）" });

    const textarea = contentEl.createEl("textarea", {
      cls: "zn-capture-textarea",
      attr: {
        placeholder: "写下此刻的想法、金句或待办事项……（按 Ctrl + Enter 快速保存）",
        rows: "5",
      },
    });

    const tagInput = contentEl.createEl("input", {
      cls: "zn-input",
      attr: {
        type: "text",
        placeholder: "可选标签，用空格分隔，例如：灵感 选题 读书",
      },
    });

    const footer = contentEl.createDiv({ cls: "zn-modal-footer" });
    const cancelBtn = footer.createEl("button", { cls: "zn-btn zn-btn-ghost", text: "取消" });
    cancelBtn.addEventListener("click", () => this.close());

    const saveLabel = Platform.isMobile ? "立即保存" : Platform.isMacOS ? "立即保存 (⌘+Enter)" : "立即保存 (Ctrl+Enter)";
    const saveBtn = footer.createEl("button", { cls: "zn-btn zn-btn-primary", text: saveLabel });

    const doSave = async () => {
      const content = textarea.value.trim();
      if (!content) {
        new Notice("请输入要记录的内容");
        textarea.focus();
        return;
      }

      const now = new Date();
      const dateStr = formatDateYYYYMMDD(now);
      const timeStr = formatTimeHHMM(now);
      const rawTags = tagInput.value
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((t) => (t.startsWith("#") ? t : `#${t}`));
      if (typeSelect.value === "todo-high" && !rawTags.includes("#重要")) {
        rawTags.push("#重要");
      }
      const tagSuffix = rawTags.length ? ` ${rawTags.join(" ")}` : "";

      const singleLineContent = content.replace(/\r?\n/g, " / ");
      let formattedLine = "";
      if (typeSelect.value === "memo") {
        formattedLine = `- **${dateStr} ${timeStr}** ${singleLineContent}${tagSuffix}`;
      } else {
        formattedLine = `- [ ] ${singleLineContent} (${timeStr})${tagSuffix}`;
      }

      const targetPath = normalizePath(
        targetSelect.value === "daily"
          ? `${this.plugin.settings.dailyNotesFolder}/${dateStr}.md`
          : this.plugin.settings.inboxFilePath
      );

      await this.appendToFile(targetPath, formattedLine, targetSelect.value === "daily" ? dateStr : undefined);
      new Notice(`已保存到 ${targetPath}`);
      this.close();
      this.onSaved?.();
    };

    saveBtn.addEventListener("click", () => { void doSave(); });
    textarea.addEventListener("keydown", (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void doSave();
      }
    });

    window.setTimeout(() => textarea.focus(), 40);
  }

  private async appendToFile(filePath: string, line: string, dailyDate?: string): Promise<void> {
    const parent = filePath.includes("/") ? filePath.slice(0, filePath.lastIndexOf("/")) : "";
    if (parent) {
      const parts = parent.split("/");
      let cur = "";
      for (const p of parts) {
        cur = cur ? `${cur}/${p}` : p;
        if (!this.app.vault.getAbstractFileByPath(cur)) {
          await this.app.vault.createFolder(cur);
        }
      }
    }

    const existing = this.app.vault.getAbstractFileByPath(filePath);
    if (existing instanceof TFile) {
      const old = await this.app.vault.read(existing);
      const separator = old.endsWith("\n") || old.length === 0 ? "" : "\n";
      await this.app.vault.modify(existing, `${old}${separator}${line}\n`);
    } else {
      const header = dailyDate
        ? `---\ndate: ${dailyDate}\ntags:\n  - 日记\n---\n\n# ${dailyDate} 今日记录\n\n`
        : `---\ntags:\n  - 闪念收件箱\n---\n\n# 闪念与灵感收件箱\n\n`;
      await this.app.vault.create(filePath, `${header}${line}\n`);
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
