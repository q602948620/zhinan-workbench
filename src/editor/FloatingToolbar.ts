import { MarkdownView, Notice, Platform } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";
import { CalloutBuilderModal } from "./CalloutModal";

interface ToolbarAction {
  id: string;
  label: string;
  title: string;
  proOnly?: boolean;
  colorDot?: string;
  run: (plugin: ZhinanWorkbenchPlugin, view: MarkdownView) => void;
}

function wrapSelection(view: MarkdownView, prefix: string, suffix: string): void {
  const editor = view.editor;
  const sel = editor.getSelection();
  if (!sel) return;
  if (sel.startsWith(prefix) && sel.endsWith(suffix) && sel.length >= prefix.length + suffix.length) {
    editor.replaceSelection(sel.slice(prefix.length, sel.length - suffix.length));
  } else {
    editor.replaceSelection(`${prefix}${sel}${suffix}`);
  }
}

function prefixSelectedLines(view: MarkdownView, prefix: string): void {
  const editor = view.editor;
  const sel = editor.getSelection();
  if (!sel) return;
  const converted = sel
    .split(/\r?\n/)
    .map((line) => (line.startsWith(prefix) ? line.slice(prefix.length) : `${prefix}${line}`))
    .join("\n");
  editor.replaceSelection(converted);
}

const TOOLBAR_ACTIONS: ToolbarAction[] = [
  {
    id: "bold",
    label: "B",
    title: "加粗",
    run: (_p, v) => wrapSelection(v, "**", "**"),
  },
  {
    id: "italic",
    label: "I",
    title: "斜体",
    run: (_p, v) => wrapSelection(v, "*", "*"),
  },
  {
    id: "strike",
    label: "S",
    title: "删除线",
    run: (_p, v) => wrapSelection(v, "~~", "~~"),
  },
  {
    id: "highlight",
    label: "高亮",
    title: "荧光笔高亮 (==文字==)",
    run: (_p, v) => wrapSelection(v, "==", "=="),
  },
  {
    id: "code",
    label: "</>",
    title: "行内代码",
    run: (_p, v) => wrapSelection(v, "`", "`"),
  },
  {
    id: "todo",
    label: "☑",
    title: "转为待办任务",
    run: (_p, v) => prefixSelectedLines(v, "- [ ] "),
  },
  {
    id: "quote",
    label: "❝",
    title: "转为引用",
    run: (_p, v) => prefixSelectedLines(v, "> "),
  },
  {
    id: "wikilink",
    label: "双链",
    title: "转为双向链接 [[...]]",
    run: (_p, v) => wrapSelection(v, "[[", "]]"),
  },
  {
    id: "callout",
    label: "📦",
    title: "包裹为可视化高颜值提示框",
    run: (plugin, v) => {
      const sel = v.editor.getSelection();
      new CalloutBuilderModal(plugin.app, plugin, v.editor, sel).open();
    },
  },
  {
    id: "color-red",
    label: "红字",
    title: "醒目红色重点文字 [Pro]",
    colorDot: "#e11d48",
    proOnly: true,
    run: (_p, v) => wrapSelection(v, '<span class="zn-c-red">', "</span>"),
  },
  {
    id: "color-blue",
    label: "蓝字",
    title: "清爽蓝色重点文字 [Pro]",
    colorDot: "#2563eb",
    proOnly: true,
    run: (_p, v) => wrapSelection(v, '<span class="zn-c-blue">', "</span>"),
  },
];

export class FloatingToolbarController {
  private plugin: ZhinanWorkbenchPlugin;
  private toolbarEl: HTMLElement | null = null;
  private hideTimer: number | null = null;

  private boundMouseUp = () => this.scheduleUpdate();
  private boundKeyUp = (e: KeyboardEvent) => {
    if (e.shiftKey || e.key.startsWith("Arrow")) {
      this.scheduleUpdate();
    } else if (e.key === "Escape") {
      this.hide();
    }
  };
  private boundMouseDown = (e: MouseEvent) => {
    if (this.toolbarEl && !this.toolbarEl.contains(e.target as Node)) {
      this.hide();
    }
  };
  private boundScroll = () => this.hide();

  constructor(plugin: ZhinanWorkbenchPlugin) {
    this.plugin = plugin;
  }

  mount(): void {
    this.plugin.registerDomEvent(document, "mouseup", this.boundMouseUp, true);
    this.plugin.registerDomEvent(document, "keyup", this.boundKeyUp, true);
    this.plugin.registerDomEvent(document, "mousedown", this.boundMouseDown, true);
    this.plugin.registerDomEvent(document, "scroll", this.boundScroll, true);
  }

  unmount(): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
    }
    this.toolbarEl?.remove();
    this.toolbarEl = null;
  }

  private scheduleUpdate(): void {
    if (!this.plugin.settings.enableFloatingToolbar) {
      this.hide();
      return;
    }
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
    }
    this.hideTimer = window.setTimeout(() => this.updatePosition(), 40);
  }

  private updatePosition(): void {
    const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view || view.getMode() !== "source") {
      this.hide();
      return;
    }

    const selectedText = view.editor.getSelection();
    if (!selectedText || !selectedText.trim()) {
      this.hide();
      return;
    }

    const domSelection = window.getSelection();
    if (!domSelection || domSelection.rangeCount === 0 || domSelection.isCollapsed) {
      this.hide();
      return;
    }

    const range = domSelection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      this.hide();
      return;
    }

    // 确认选区在编辑器正文内
    const anchorEl = domSelection.anchorNode instanceof HTMLElement
      ? domSelection.anchorNode
      : domSelection.anchorNode?.parentElement;
    if (!anchorEl || !anchorEl.closest(".cm-editor")) {
      this.hide();
      return;
    }

    this.ensureToolbar();
    if (!this.toolbarEl) return;

    this.toolbarEl.addClass("is-visible");

    const barWidth = this.toolbarEl.offsetWidth || 380;
    const barHeight = this.toolbarEl.offsetHeight || 40;
    const margin = 10;

    let left = rect.left + rect.width / 2 - barWidth / 2;
    left = Math.max(margin, Math.min(window.innerWidth - barWidth - margin, left));

    let top = Platform.isMobile ? rect.bottom + 14 : rect.top - barHeight - 10;
    if (!Platform.isMobile && top < margin) {
      top = rect.bottom + 10;
    } else if (Platform.isMobile) {
      top = Math.min(window.innerHeight - barHeight - 72, Math.max(margin, top));
    }

    this.toolbarEl.style.left = `${Math.round(left)}px`;
    this.toolbarEl.style.top = `${Math.round(top)}px`;
  }

  private ensureToolbar(): void {
    if (this.toolbarEl) return;

    const bar = document.body.createDiv({ cls: "zn-floating-toolbar" });
    bar.addEventListener("mousedown", (e) => {
      // 阻止抢走编辑器焦点和选区
      e.preventDefault();
    });

    TOOLBAR_ACTIONS.forEach((act) => {
      const btn = bar.createEl("button", {
        cls: `zn-ft-btn zn-ft-${act.id}`,
        attr: { title: act.title },
      });
      if (act.colorDot) {
        const dot = btn.createSpan({ cls: "zn-ft-dot" });
        dot.style.backgroundColor = act.colorDot;
      }
      btn.createSpan({ text: act.label });

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view) return;

        if (act.proOnly && !isProActive(this.plugin.settings)) {
          new Notice("快捷彩色重点文字为 Pro 专业版功能，激活 Pro 即可解锁！");
          return;
        }
        act.run(this.plugin, view);
        this.hide();
      });
    });

    this.toolbarEl = bar;
  }

  hide(): void {
    this.toolbarEl?.removeClass("is-visible");
  }
}
