import {
  App,
  Editor,
  EditorPosition,
  EditorSuggest,
  EditorSuggestContext,
  EditorSuggestTriggerInfo,
  Notice,
  TFile,
} from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isProActive } from "../services/license";
import { formatDateYYYYMMDD, formatTimeHHMM, matchChineseQuery } from "../utils/pinyin";
import { CalloutBuilderModal } from "./CalloutModal";

interface SlashCommandItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  keywords: string[];
  proOnly?: boolean;
  execute: (editor: Editor, plugin: ZhinanWorkbenchPlugin) => void;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: "callout-builder",
    icon: "📦",
    title: "可视化提示框（Callout）",
    subtitle: "打开高颜值提示框生成器，告别手写语法",
    keywords: ["ts", "tsk", "tishikuang", "callout", "box", "卡片", "提示"],
    execute: (editor, plugin) => {
      new CalloutBuilderModal(plugin.app, plugin, editor).open();
    },
  },
  {
    id: "todo",
    icon: "☑️",
    title: "待办任务（Todo）",
    subtitle: "插入 - [ ] 待办，自动同步至智能首页",
    keywords: ["db", "daiban", "todo", "task", "renwu", "任务"],
    execute: (editor) => {
      editor.replaceSelection("- [ ] ");
    },
  },
  {
    id: "todo-high",
    icon: "🔥",
    title: "重要待办任务",
    subtitle: "带 #重要 标签，在首页待办中心优先置顶",
    keywords: ["zydb", "zhongyao", "high", "urgent", "重要"],
    execute: (editor) => {
      const pos = editor.getCursor();
      editor.replaceSelection("- [ ]  #重要");
      editor.setCursor({ line: pos.line, ch: pos.ch + 6 });
    },
  },
  {
    id: "h1",
    icon: "H1",
    title: "一级标题",
    subtitle: "大标题 #",
    keywords: ["bt1", "h1", "biaoti", "title", "标题"],
    execute: (editor) => editor.replaceSelection("# "),
  },
  {
    id: "h2",
    icon: "H2",
    title: "二级标题",
    subtitle: "章节标题 ##",
    keywords: ["bt2", "h2", "biaoti", "标题"],
    execute: (editor) => editor.replaceSelection("## "),
  },
  {
    id: "h3",
    icon: "H3",
    title: "三级标题",
    subtitle: "小节标题 ###",
    keywords: ["bt3", "h3", "biaoti", "标题"],
    execute: (editor) => editor.replaceSelection("### "),
  },
  {
    id: "quick-tip",
    icon: "💡",
    title: "快捷提示框（Tip）",
    subtitle: "直接插入绿色技巧提示框",
    keywords: ["jq", "tip", "jiqiao", "技巧", "绿色"],
    execute: (editor) => {
      editor.replaceSelection("> [!tip] 小技巧\n> ");
    },
  },
  {
    id: "fold-block",
    icon: "📂",
    title: "可折叠内容块",
    subtitle: "默认收起的折叠提示框，适合收纳长细节",
    keywords: ["zd", "zhedie", "fold", "collapse", "折叠"],
    execute: (editor) => {
      editor.replaceSelection("> [!info]- 点击展开详细内容\n> ");
    },
  },
  {
    id: "quote",
    icon: "❝",
    title: "金句引用",
    subtitle: "插入引用块 >",
    keywords: ["yy", "yinyong", "quote", "jinju", "引用"],
    execute: (editor) => editor.replaceSelection("> "),
  },
  {
    id: "table",
    icon: "📊",
    title: "标准三列表格",
    subtitle: "一键生成整齐的 Markdown 表格结构",
    keywords: ["bg", "biaoge", "table", "表格"],
    execute: (editor) => {
      editor.replaceSelection("| 列标题 1 | 列标题 2 | 列标题 3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |\n");
    },
  },
  {
    id: "code",
    icon: "</>",
    title: "代码块",
    subtitle: "插入带语法高亮的多行代码块",
    keywords: ["dm", "daima", "code", "代码块"],
    execute: (editor) => {
      const cur = editor.getCursor();
      editor.replaceSelection("```ts\n\n```\n");
      editor.setCursor({ line: cur.line + 1, ch: 0 });
    },
  },
  {
    id: "divider",
    icon: "➖",
    title: "分割线",
    subtitle: "插入视觉水平分割线 ---",
    keywords: ["fg", "fgx", "fengexian", "hr", "divider", "分割"],
    execute: (editor) => editor.replaceSelection("\n---\n\n"),
  },
  {
    id: "date",
    icon: "📅",
    title: "插入今日日期",
    subtitle: "自动插入 YYYY-MM-DD",
    keywords: ["rq", "riqi", "date", "today", "日期", "今天"],
    execute: (editor) => editor.replaceSelection(formatDateYYYYMMDD(new Date())),
  },
  {
    id: "datetime",
    icon: "⏰",
    title: "插入当前时间戳",
    subtitle: "自动插入 YYYY-MM-DD HH:mm",
    keywords: ["sj", "shijian", "time", "now", "时间"],
    execute: (editor) => {
      const now = new Date();
      editor.replaceSelection(`${formatDateYYYYMMDD(now)} ${formatTimeHHMM(now)}`);
    },
  },
  {
    id: "two-columns",
    icon: "🗂️",
    title: "左右两栏排版卡片",
    subtitle: "无需手写 CSS，插入美观双栏对比块",
    keywords: ["fl", "fenlan", "cols", "column", "两栏", "双栏", "排版"],
    proOnly: true,
    execute: (editor) => {
      editor.replaceSelection(
        `> [!zn-columns]\n> > [!note] 左侧要点\n> > 在这里写左侧内容\n>\n> > [!tip] 右侧要点\n> > 在这里写右侧内容\n`
      );
    },
  },
  {
    id: "export-studio",
    icon: "🎨",
    title: "打开导出工坊（公众号 / 小红书卡片）",
    subtitle: "将当前笔记一键转为公众号富文本或小红书 3:4 卡片",
    keywords: ["dc", "daochu", "export", "xhs", "gzh", "小红书", "公众号", "卡片"],
    execute: (_editor, plugin) => {
      const activeFile = plugin.app.workspace.getActiveFile();
      plugin.openExportStudio(activeFile ?? undefined);
    },
  },
];

export class ZhinanSlashMenu extends EditorSuggest<SlashCommandItem> {
  private plugin: ZhinanWorkbenchPlugin;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onTrigger(cursor: EditorPosition, editor: Editor, _file: TFile | null): EditorSuggestTriggerInfo | null {
    if (!this.plugin.settings.enableSlashMenu) return null;

    const line = editor.getLine(cursor.line);
    const beforeCursor = line.slice(0, cursor.ch);

    // 仅在行首或空格后输入 / 触发，避免在网址 https:// 中误触
    const match = beforeCursor.match(/(?:^|\s)\/([^\s/]*)$/);
    if (!match) return null;

    const query = match[1] || "";
    const slashStartCh = cursor.ch - query.length - 1;

    return {
      start: { line: cursor.line, ch: slashStartCh },
      end: cursor,
      query,
    };
  }

  getSuggestions(context: EditorSuggestContext): SlashCommandItem[] {
    return SLASH_COMMANDS.filter((item) => matchChineseQuery(context.query, item));
  }

  renderSuggestion(item: SlashCommandItem, el: HTMLElement): void {
    const proActive = isProActive(this.plugin.settings);
    const row = el.createDiv({ cls: "zn-slash-item" });
    row.createSpan({ cls: "zn-slash-icon", text: item.icon });

    const info = row.createDiv({ cls: "zn-slash-info" });
    const titleRow = info.createDiv({ cls: "zn-slash-title-row" });
    titleRow.createSpan({ cls: "zn-slash-title", text: item.title });
    if (item.proOnly) {
      titleRow.createSpan({
        cls: `zn-pro-tag ${proActive ? "unlocked" : ""}`,
        text: proActive ? "PRO" : "PRO 🔒",
      });
    }
    info.createDiv({ cls: "zn-slash-sub", text: item.subtitle });
  }

  selectSuggestion(item: SlashCommandItem): void {
    if (!this.context) return;
    const { editor, start, end } = this.context;
    const proActive = isProActive(this.plugin.settings);

    // 先清除输入的 /xxx
    editor.replaceRange("", start, end);

    if (item.proOnly && !proActive) {
      new Notice(`「${item.title}」为 Pro 专业版功能，激活 Pro 即可解锁！`);
      return;
    }

    item.execute(editor, this.plugin);
  }
}
