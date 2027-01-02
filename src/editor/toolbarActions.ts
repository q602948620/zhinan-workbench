import { MarkdownView, Menu } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { CalloutBuilderModal } from "./CalloutModal";

export interface ToolbarAction {
  id: string;
  label: string;
  title: string;
  proOnly?: boolean;
  colorDot?: string;
  dividerAfter?: boolean;
  run: (plugin: ZhinanWorkbenchPlugin, view: MarkdownView, evt?: MouseEvent) => void;
}

export function applyHeadingLevel(line: string, level: 0 | 1 | 2 | 3): string {
  const match = line.match(/^(#{1,6})\s+(.*)$/);
  const clean = match ? match[2] : line;
  if (level === 0) return clean;
  if (match && match[1].length === level) return clean;
  return `${"#".repeat(level)} ${clean}`;
}

function setHeadingLevel(view: MarkdownView, level: 0 | 1 | 2 | 3): void {
  const ed = view.editor;
  const from = ed.getCursor("from").line;
  const to = ed.getCursor("to").line;
  for (let ln = from; ln <= to; ln++) {
    ed.setLine(ln, applyHeadingLevel(ed.getLine(ln), level));
  }
  ed.focus();
}

function openHeadingMenu(view: MarkdownView, evt?: MouseEvent): void {
  const menu = new Menu();
  const defs: Array<[0 | 1 | 2 | 3, string, string]> = [
    [1, "H1  一级标题 (#)", "heading-1"],
    [2, "H2  二级标题 (##)", "heading-2"],
    [3, "H3  三级标题 (###)", "heading-3"],
    [0, "正文（取消标题）", "pilcrow"],
  ];
  for (const [lv, title, icon] of defs) {
    menu.addItem((item) => item.setTitle(title).setIcon(icon).onClick(() => setHeadingLevel(view, lv)));
  }
  const el = evt?.currentTarget instanceof HTMLElement ? evt.currentTarget : null;
  if (el) { const r = el.getBoundingClientRect(); menu.showAtPosition({ x: r.left, y: r.bottom + 6 }); }
  else if (evt) menu.showAtMouseEvent(evt);
}

function wrapSelection(view: MarkdownView, prefix: string, suffix: string): void {
  const ed = view.editor;
  const sel = ed.getSelection();
  if (!sel) {
    const cur = ed.getCursor();
    ed.replaceRange(`${prefix}${suffix}`, cur);
    ed.setCursor({ line: cur.line, ch: cur.ch + prefix.length });
    return;
  }
  if (sel.startsWith(prefix) && sel.endsWith(suffix) && sel.length >= prefix.length + suffix.length) {
    ed.replaceSelection(sel.slice(prefix.length, sel.length - suffix.length));
  } else {
    ed.replaceSelection(`${prefix}${sel}${suffix}`);
  }
}

function prefixSelectedLines(view: MarkdownView, prefix: string): void {
  const ed = view.editor;
  const sel = ed.getSelection();
  if (!sel) {
    const lineNo = ed.getCursor().line;
    const text = ed.getLine(lineNo);
    const next = text.startsWith(prefix) ? text.slice(prefix.length) : `${prefix}${text}`;
    ed.setLine(lineNo, next);
    return;
  }
  const converted = sel.split(/\r?\n/).map((l) => (l.startsWith(prefix) ? l.slice(prefix.length) : `${prefix}${l}`)).join("\n");
  ed.replaceSelection(converted);
}

function applyTextColor(view: MarkdownView, cls: string | null): void {
  const ed = view.editor;
  const sel = ed.getSelection();
  if (!sel) {
    if (!cls) return;
    const pre = `<span class="${cls}">`;
    const cur = ed.getCursor();
    ed.replaceRange(`${pre}</span>`, cur);
    ed.setCursor({ line: cur.line, ch: cur.ch + pre.length });
    ed.focus();
    return;
  }
  const stripped = sel.replace(/^<span class="zn-c-[a-z]+">([\s\S]*)<\/span>$/, "$1");
  ed.replaceSelection(cls ? `<span class="${cls}">${stripped}</span>` : stripped);
  ed.focus();
}

function openColorMenu(view: MarkdownView, evt?: MouseEvent): void {
  const menu = new Menu();
  const colors: Array<[string | null, string]> = [
    ["zn-c-red", "🔴 醒目红"],
    ["zn-c-blue", "🔵 清爽蓝"],
    ["zn-c-green", "🟢 翡翠绿"],
    ["zn-c-orange", "🟠 活力橙"],
    ["zn-c-purple", "🟣 优雅紫"],
    ["zn-c-gold", "🟡 暖金棕"],
    ["zn-c-pink", "🩷 温柔粉"],
    ["zn-c-gray", "⚫ 高级灰"],
    [null, "🧹 清除文字颜色"],
  ];
  for (const [cls, title] of colors) {
    menu.addItem((item) => item.setTitle(title).onClick(() => applyTextColor(view, cls)));
  }
  const el = evt?.currentTarget instanceof HTMLElement ? evt.currentTarget : null;
  if (el) { const r = el.getBoundingClientRect(); menu.showAtPosition({ x: r.left, y: r.bottom + 6 }); }
  else if (evt) menu.showAtMouseEvent(evt);
}

export const TOOLBAR_ACTIONS: ToolbarAction[] = [
  { id: "undo", label: "↩", title: "撤回 (Ctrl+Z)", run: (_p, v) => v.editor.undo() },
  { id: "redo", label: "↪", title: "重做 / 恢复撤回 (Ctrl+Y)", dividerAfter: true, run: (_p, v) => v.editor.redo() },
  { id: "heading", label: "H ▾", title: "选择一级 / 二级 / 三级标题", run: (_p, v, e) => openHeadingMenu(v, e) },
  { id: "bold", label: "B", title: "加粗", run: (_p, v) => wrapSelection(v, "**", "**") },
  { id: "italic", label: "I", title: "斜体", run: (_p, v) => wrapSelection(v, "*", "*") },
  { id: "strike", label: "S", title: "删除线", run: (_p, v) => wrapSelection(v, "~~", "~~") },
  { id: "highlight", label: "高亮", title: "荧光笔高亮 (==文字==)", run: (_p, v) => wrapSelection(v, "==", "==") },
  { id: "code", label: "</>", title: "行内代码", run: (_p, v) => wrapSelection(v, "`", "`") },
  { id: "todo", label: "☑", title: "转为待办任务", run: (_p, v) => prefixSelectedLines(v, "- [ ] ") },
  { id: "quote", label: "❝", title: "转为引用", run: (_p, v) => prefixSelectedLines(v, "> ") },
  { id: "wikilink", label: "双链", title: "转为双向链接 [[...]]", run: (_p, v) => wrapSelection(v, "[[", "]]") },
  { id: "callout", label: "📦", title: "包裹为可视化高颜值提示框", run: (p, v) => new CalloutBuilderModal(p.app, p, v.editor, v.editor.getSelection()).open() },
  { id: "color-menu", label: "🎨 ▾", title: "选择多色重点文字 / 清除颜色 [Pro]", proOnly: true, run: (_p, v, e) => openColorMenu(v, e) },
];
