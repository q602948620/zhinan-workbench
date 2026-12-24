import { App, Editor, Modal, Notice } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";

export interface CalloutStyleDef {
  type: string;
  label: string;
  emoji: string;
  color: string;
  bg: string;
  proOnly: boolean;
}

export const CALLOUT_STYLES: CalloutStyleDef[] = [
  { type: "note", label: "笔记 Note", emoji: "📝", color: "#2563eb", bg: "#eff6ff", proOnly: false },
  { type: "tip", label: "技巧 Tip", emoji: "💡", color: "#059669", bg: "#ecfdf5", proOnly: false },
  { type: "warning", label: "警告 Warning", emoji: "⚠️", color: "#d97706", bg: "#fffbeb", proOnly: false },
  { type: "quote", label: "金句 Quote", emoji: "❝", color: "#64748b", bg: "#f8fafc", proOnly: false },
  { type: "abstract", label: "摘要 Abstract", emoji: "📋", color: "#0891b2", bg: "#ecfeff", proOnly: true },
  { type: "info", label: "信息 Info", emoji: "ℹ️", color: "#0284c7", bg: "#f0f9ff", proOnly: true },
  { type: "success", label: "成功 Success", emoji: "✅", color: "#16a34a", bg: "#f0fdf4", proOnly: true },
  { type: "question", label: "思考 Question", emoji: "❓", color: "#7c3aed", bg: "#f5f3ff", proOnly: true },
  { type: "danger", label: "警示 Danger", emoji: "🚨", color: "#dc2626", bg: "#fef2f2", proOnly: true },
  { type: "example", label: "案例 Example", emoji: "✨", color: "#4f46e5", bg: "#eef2ff", proOnly: true },
];

export function buildCalloutMarkdown(opts: {
  type: string;
  title: string;
  body: string;
  fold: "" | "+" | "-";
  nested?: { type: string; title: string; body: string } | null;
}): string {
  const header = `> [!${opts.type}]${opts.fold}${opts.title ? ` ${opts.title}` : ""}`;
  const bodyLines = (opts.body || "在这里输入提示框正文内容……")
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `> ${line}` : ">"));

  const lines = [header, ...bodyLines];

  if (opts.nested && (opts.nested.title.trim() || opts.nested.body.trim())) {
    lines.push(">");
    lines.push(`> > [!${opts.nested.type}]${opts.nested.title ? ` ${opts.nested.title}` : ""}`);
    const subLines = (opts.nested.body || "子提示框说明……")
      .split(/\r?\n/)
      .map((l) => (l.trim() ? `> > ${l}` : "> >"));
    lines.push(...subLines);
  }

  return `${lines.join("\n")}\n`;
}

export class CalloutBuilderModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;
  private editor: Editor;
  private initialBody: string;
  private selectedType = "tip";
  private foldMode: "" | "+" | "-" = "";
  private enableNested = false;
  private nestedType = "note";

  constructor(app: App, plugin: ZhinanWorkbenchPlugin, editor: Editor, initialBody = "") {
    super(app);
    this.plugin = plugin;
    this.editor = editor;
    this.initialBody = initialBody;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("zn-modal", "zn-callout-modal");

    const proActive = isProActive(this.plugin.settings);

    contentEl.createEl("h3", { text: "📦 可视化高颜值提示框生成器" });
    contentEl.createEl("p", {
      cls: "zn-muted",
      text: "告别手写 > [!tip] 语法和嵌套噩梦，所见即所得一键插入。",
    });

    // 样式网格
    const styleGrid = contentEl.createDiv({ cls: "zn-callout-style-grid" });
    const styleButtons: Record<string, HTMLElement> = {};

    // 输入控件
    const titleInput = contentEl.createEl("input", {
      cls: "zn-input",
      attr: { type: "text", placeholder: "提示框标题（例如：核心结论 / 避坑指南）" },
      value: "核心要点",
    });

    const bodyInput = contentEl.createEl("textarea", {
      cls: "zn-capture-textarea",
      attr: { rows: "3", placeholder: "输入提示框正文，支持多行或 - [ ] 待办列表……" },
    });
    bodyInput.value = this.initialBody || "";

    const optionsRow = contentEl.createDiv({ cls: "zn-callout-options" });
    optionsRow.createSpan({ text: "折叠状态：" });
    const foldSelect = optionsRow.createEl("select", { cls: "zn-select" });
    foldSelect.createEl("option", { value: "", text: "常规展开（不可折叠）" });
    foldSelect.createEl("option", { value: "+", text: "可折叠（默认展开）" });
    foldSelect.createEl("option", { value: "-", text: "可折叠（默认收起）" });

    // 嵌套子提示框区（Pro）
    const nestedToggleRow = contentEl.createDiv({ cls: "zn-nested-toggle" });
    const nestedCb = nestedToggleRow.createEl("input", { attr: { type: "checkbox", id: "zn-nested-cb" } });
    const nestedLabel = nestedToggleRow.createEl("label", {
      attr: { for: "zn-nested-cb" },
      text: proActive ? "➕ 添加第二层嵌套子提示框" : "➕ 添加第二层嵌套子提示框 [Pro 专属]",
    });
    void nestedLabel;

    const nestedBox = contentEl.createDiv({ cls: "zn-nested-box" });
    nestedBox.hide();

    const nestedTypeSelect = nestedBox.createEl("select", { cls: "zn-select" });
    CALLOUT_STYLES.forEach((s) => {
      nestedTypeSelect.createEl("option", { value: s.type, text: `${s.emoji} ${s.label}` });
    });
    nestedTypeSelect.value = this.nestedType;

    const nestedTitleInput = nestedBox.createEl("input", {
      cls: "zn-input",
      attr: { type: "text", placeholder: "子提示框标题（例如：补充说明）" },
      value: "补充细节",
    });
    const nestedBodyInput = nestedBox.createEl("textarea", {
      cls: "zn-capture-textarea",
      attr: { rows: "2", placeholder: "子提示框正文内容……" },
    });

    // 实时预览区
    const previewWrap = contentEl.createDiv({ cls: "zn-callout-preview-wrap" });

    const renderPreview = () => {
      previewWrap.empty();
      const style = CALLOUT_STYLES.find((s) => s.type === this.selectedType) || CALLOUT_STYLES[0];
      const box = previewWrap.createDiv({ cls: "zn-callout-preview-box" });
      box.style.borderLeftColor = style.color;
      box.style.backgroundColor = style.bg;

      const head = box.createDiv({ cls: "zn-callout-preview-title" });
      head.style.color = style.color;
      head.setText(`${style.emoji} ${titleInput.value.trim() || style.label}${this.foldMode ? ` (${this.foldMode === "-" ? "默认收起" : "可折叠"})` : ""}`);

      box.createDiv({
        cls: "zn-callout-preview-body",
        text: bodyInput.value.trim() || "在这里输入提示框正文内容……",
      });

      if (this.enableNested) {
        const subStyle = CALLOUT_STYLES.find((s) => s.type === this.nestedType) || CALLOUT_STYLES[0];
        const subBox = box.createDiv({ cls: "zn-callout-preview-sub" });
        subBox.style.borderLeftColor = subStyle.color;
        subBox.style.backgroundColor = "#ffffff";
        const subHead = subBox.createDiv({ cls: "zn-callout-preview-title" });
        subHead.style.color = subStyle.color;
        subHead.setText(`${subStyle.emoji} ${nestedTitleInput.value.trim() || subStyle.label}`);
        subBox.createDiv({
          cls: "zn-callout-preview-body",
          text: nestedBodyInput.value.trim() || "子提示框说明……",
        });
      }
    };

    CALLOUT_STYLES.forEach((s) => {
      const btn = styleGrid.createEl("button", {
        cls: `zn-callout-chip ${this.selectedType === s.type ? "is-selected" : ""}`,
        text: `${s.emoji} ${s.label.split(" ")[0]}${s.proOnly && !proActive ? " 🔒" : ""}`,
      });
      styleButtons[s.type] = btn;
      btn.addEventListener("click", () => {
        if (s.proOnly && !proActive) {
          new Notice(`「${s.label}」高级样式为 Pro 专业版专属，激活 Pro 解锁全部 10 套样式与多层嵌套！`);
          return;
        }
        this.selectedType = s.type;
        Object.entries(styleButtons).forEach(([k, el]) => el.toggleClass("is-selected", k === s.type));
        renderPreview();
      });
    });

    foldSelect.addEventListener("change", () => {
      this.foldMode = foldSelect.value as "" | "+" | "-";
      renderPreview();
    });

    nestedCb.addEventListener("change", () => {
      if (nestedCb.checked && !proActive) {
        nestedCb.checked = false;
        new Notice("可视化多层嵌套提示框为 Pro 专业版功能！");
        return;
      }
      this.enableNested = nestedCb.checked;
      if (this.enableNested) nestedBox.show();
      else nestedBox.hide();
      renderPreview();
    });

    nestedTypeSelect.addEventListener("change", () => {
      this.nestedType = nestedTypeSelect.value;
      renderPreview();
    });

    [titleInput, bodyInput, nestedTitleInput, nestedBodyInput].forEach((el) => {
      el.addEventListener("input", renderPreview);
    });

    renderPreview();

    const footer = contentEl.createDiv({ cls: "zn-modal-footer" });
    const cancelBtn = footer.createEl("button", { cls: "zn-btn zn-btn-ghost", text: "取消" });
    cancelBtn.addEventListener("click", () => this.close());

    const insertBtn = footer.createEl("button", { cls: "zn-btn zn-btn-primary", text: "插入到笔记中" });
    insertBtn.addEventListener("click", () => {
      const md = buildCalloutMarkdown({
        type: this.selectedType,
        title: titleInput.value.trim(),
        body: bodyInput.value.trim(),
        fold: this.foldMode,
        nested: this.enableNested
          ? {
              type: this.nestedType,
              title: nestedTitleInput.value.trim(),
              body: nestedBodyInput.value.trim(),
            }
          : null,
      });

      if (this.editor.somethingSelected()) {
        this.editor.replaceSelection(md);
      } else {
        this.editor.replaceRange(md, this.editor.getCursor());
      }
      this.close();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
