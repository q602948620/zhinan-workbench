import { App, Modal, Notice, TAbstractFile, TFolder } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { FileItemStyle } from "../types";
import { isProActive } from "../services/license";

const ICON_PRESETS = [
  "📁", "📂", "📥", "📅", "📌", "⭐", "🔥", "💡", "✨", "🚀", "🎯", "🏆",
  "📚", "📖", "📝", "✍️", "🎨", "🎬", "🎧", "📷", "💼", "📊", "📈", "💻",
  "🤖", "🧠", "🔮", "💎", "🌱", "🌿", "🌸", "☀️", "🌙", "❤️", "🔒", "🧩",
];

interface ColorPreset {
  name: string;
  text: string;
  bg: string;
  proOnly?: boolean;
}

const COLOR_PRESETS: ColorPreset[] = [
  { name: "默认", text: "", bg: "" },
  { name: "清爽蓝", text: "#2563eb", bg: "rgba(37, 99, 235, 0.11)" },
  { name: "翠竹绿", text: "#059669", bg: "rgba(5, 150, 105, 0.11)" },
  { name: "琥珀橙", text: "#d97706", bg: "rgba(217, 119, 6, 0.12)" },
  { name: "玫瑰红", text: "#e11d48", bg: "rgba(225, 29, 72, 0.11)", proOnly: true },
  { name: "黑曜紫", text: "#7c3aed", bg: "rgba(124, 58, 237, 0.12)", proOnly: true },
  { name: "湖光青", text: "#0891b2", bg: "rgba(8, 145, 178, 0.12)", proOnly: true },
  { name: "樱花粉", text: "#db2777", bg: "rgba(219, 39, 119, 0.11)", proOnly: true },
  { name: "靛海蓝", text: "#4f46e5", bg: "rgba(79, 70, 229, 0.12)", proOnly: true },
  { name: "焦糖棕", text: "#92400e", bg: "rgba(146, 64, 14, 0.12)", proOnly: true },
  { name: "青柠绿", text: "#65a30d", bg: "rgba(101, 163, 13, 0.12)", proOnly: true },
  { name: "高级灰", text: "#475569", bg: "rgba(71, 85, 105, 0.12)", proOnly: true },
];

export class ItemStyleModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;
  private file: TAbstractFile;
  private draft: FileItemStyle;
  private enableBg = false;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin, file: TAbstractFile) {
    super(app);
    this.plugin = plugin;
    this.file = file;
    const existing = plugin.settings.itemStyles?.[file.path] || {};
    this.draft = { ...existing };
    this.enableBg = Boolean(existing.bgColor);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("zn-modal", "zn-item-style-modal");

    const proActive = isProActive(this.plugin.settings);
    const isFolder = this.file instanceof TFolder;

    contentEl.createEl("h3", { text: `🎨 自定义${isFolder ? "文件夹" : "笔记"}图标与颜色` });
    contentEl.createEl("p", { cls: "zn-muted", text: `目标路径：${this.file.path}（纯界面美化，不改原文件）` });

    // 实时预览条
    const previewRow = contentEl.createDiv({ cls: "zn-style-preview-bar" });
    const updatePreview = () => {
      previewRow.empty();
      const pill = previewRow.createDiv({ cls: "zn-style-preview-pill" });
      if (this.draft.textColor) pill.style.color = this.draft.textColor;
      if (this.enableBg && this.draft.bgColor && proActive) {
        pill.style.background = this.draft.bgColor;
        pill.style.borderLeft = `3px solid ${this.draft.textColor || "#2563eb"}`;
      }
      if (this.draft.icon) pill.createSpan({ cls: "zn-nav-icon", text: this.draft.icon });
      pill.createSpan({ text: this.file.name.replace(/\.md$/, "") });
    };

    // 1. 图标选择
    contentEl.createEl("h4", { text: "1. 选择图标（或自定义输入任意 Emoji）" });
    const customIconRow = contentEl.createDiv({ cls: "zn-capture-row" });
    const iconInput = customIconRow.createEl("input", {
      cls: "zn-input",
      attr: { type: "text", placeholder: "输入任意 Emoji（留空则不显示图标）" },
      value: this.draft.icon || "",
    });
    const clearIconBtn = customIconRow.createEl("button", { cls: "zn-btn zn-btn-ghost zn-btn-sm", text: "无图标" });

    const iconGrid = contentEl.createDiv({ cls: "zn-icon-grid" });
    ICON_PRESETS.forEach((emoji) => {
      const btn = iconGrid.createEl("button", {
        cls: `zn-emoji-btn ${this.draft.icon === emoji ? "is-selected" : ""}`,
        text: emoji,
      });
      btn.addEventListener("click", () => {
        this.draft.icon = emoji;
        iconInput.value = emoji;
        iconGrid.querySelectorAll(".zn-emoji-btn").forEach((el) => el.removeClass("is-selected"));
        btn.addClass("is-selected");
        updatePreview();
      });
    });

    iconInput.addEventListener("input", () => {
      this.draft.icon = iconInput.value.trim();
      updatePreview();
    });
    clearIconBtn.addEventListener("click", () => {
      this.draft.icon = "";
      iconInput.value = "";
      iconGrid.querySelectorAll(".zn-emoji-btn").forEach((el) => el.removeClass("is-selected"));
      updatePreview();
    });

    this.renderColorAndFooter(contentEl, proActive, isFolder, updatePreview);
    updatePreview();
  }

  private renderColorAndFooter(
    contentEl: HTMLElement,
    proActive: boolean,
    isFolder: boolean,
    updatePreview: () => void
  ): void {
    contentEl.createEl("h4", { text: "2. 选择文字颜色与配色风格" });
    const colorGrid = contentEl.createDiv({ cls: "zn-color-grid" });

    COLOR_PRESETS.forEach((preset) => {
      const btn = colorGrid.createEl("button", {
        cls: `zn-color-chip ${(this.draft.textColor || "") === preset.text ? "is-selected" : ""}`,
      });
      if (preset.text) {
        const dot = btn.createSpan({ cls: "zn-swatch-dot" });
        dot.style.background = preset.text;
      }
      btn.createSpan({ text: `${preset.name}${preset.proOnly && !proActive ? " 🔒" : ""}` });
      btn.addEventListener("click", () => {
        if (preset.proOnly && !proActive) {
          new Notice(`「${preset.name}」为 Pro 专业版专属配色，激活 Pro 即可解锁全套 12 色与彩虹底纹！`);
          return;
        }
        this.draft.textColor = preset.text;
        this.draft.bgColor = this.enableBg ? preset.bg : "";
        colorGrid.querySelectorAll(".zn-color-chip").forEach((el) => el.removeClass("is-selected"));
        btn.addClass("is-selected");
        updatePreview();
      });
    });

    const bgRow = contentEl.createEl("label", { cls: "zn-check-row" });
    const bgCb = bgRow.createEl("input", { attr: { type: "checkbox" } });
    bgCb.checked = this.enableBg && proActive;
    bgRow.createSpan({ text: proActive ? "🌈 开启柔和彩虹背景条（让重要目录一眼可见）" : "🌈 开启柔和彩虹背景条 [Pro 专属]" });
    bgCb.addEventListener("change", () => {
      if (bgCb.checked && !proActive) {
        bgCb.checked = false;
        new Notice("柔和彩虹背景条为 Pro 专业版功能！");
        return;
      }
      this.enableBg = bgCb.checked;
      const matched = COLOR_PRESETS.find((c) => c.text === this.draft.textColor);
      this.draft.bgColor = this.enableBg ? matched?.bg || "rgba(37, 99, 235, 0.11)" : "";
      updatePreview();
    });

    if (isFolder) {
      const childRow = contentEl.createEl("label", { cls: "zn-check-row" });
      const childCb = childRow.createEl("input", { attr: { type: "checkbox" } });
      childCb.checked = Boolean(this.draft.applyToChildren && proActive);
      childRow.createSpan({ text: proActive ? "📂 该文件夹下的子笔记自动继承这套配色" : "📂 子笔记自动继承这套配色 [Pro 专属]" });
      childCb.addEventListener("change", () => {
        if (childCb.checked && !proActive) {
          childCb.checked = false;
          new Notice("子目录自动继承配色为 Pro 专业版功能！");
          return;
        }
        this.draft.applyToChildren = childCb.checked;
      });
    }

    const footer = contentEl.createDiv({ cls: "zn-modal-footer" });
    const clearBtn = footer.createEl("button", { cls: "zn-btn zn-btn-ghost", text: "恢复默认" });
    clearBtn.addEventListener("click", () => { void (async () => {
      delete this.plugin.settings.itemStyles[this.file.path];
      await this.plugin.saveSettings();
      this.plugin.refreshFileExplorerStyles();
      new Notice("已恢复默认外观");
      this.close();
    })(); });

    const saveBtn = footer.createEl("button", { cls: "zn-btn zn-btn-primary", text: "立即应用样式" });
    saveBtn.addEventListener("click", () => { void (async () => {
      const finalStyle: FileItemStyle = {
        icon: this.draft.icon || undefined,
        textColor: this.draft.textColor || undefined,
        bgColor: this.enableBg && proActive ? this.draft.bgColor || undefined : undefined,
        applyToChildren: isFolder && proActive ? Boolean(this.draft.applyToChildren) : undefined,
      };
      if (!finalStyle.icon && !finalStyle.textColor && !finalStyle.bgColor) {
        delete this.plugin.settings.itemStyles[this.file.path];
      } else {
        this.plugin.settings.itemStyles[this.file.path] = finalStyle;
      }
      await this.plugin.saveSettings();
      this.plugin.refreshFileExplorerStyles();
      new Notice("✨ 已应用自定义图标与颜色！");
      this.close();
    })(); });
  }

  onClose(): void { this.contentEl.empty(); }
}
