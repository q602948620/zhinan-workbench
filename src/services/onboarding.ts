import { App, normalizePath } from "obsidian";
import { CloudTemplatePack, OnboardingPersona, WizardArtifactsRecord } from "../types";
import { formatDateYYYYMMDD } from "../utils/pinyin";
import { joinSandboxPath, recordArtifact } from "./wizardSafety";

export interface PersonaBlueprint {
  id: OnboardingPersona;
  title: string;
  folderSlug: string;
  subtitle: string;
  folders: string[];
  dailyFolder: string;
  inboxFile: string;
  welcomeNote: {
    path: string;
    content: string;
  };
  starterFiles: Array<{ path: string; content: string }>;
}

export const PERSONA_BLUEPRINTS: Record<OnboardingPersona, PersonaBlueprint> = {
  general: {
    id: "general",
    title: "通用第二大脑（推荐新手）",
    folderSlug: "通用第二大脑",
    subtitle: "清爽的 5 层数字编号目录，兼顾日记、项目与长期知识沉淀",
    folders: ["00-收件箱", "10-每日日记", "20-项目与目标", "30-知识卡片", "90-模板库"],
    dailyFolder: "10-每日日记",
    inboxFile: "00-收件箱/闪念记录.md",
    welcomeNote: {
      path: "00-收件箱/欢迎使用指南工作台.md",
      content: `---
tags:
  - 新手起步
  - 指南工作台
---

# 欢迎来到你的中文 Obsidian 工作台

> [!tip] 3 分钟上手秘诀
> 1. 点击左侧边栏的小房子图标，随时回到 **指南智能首页**。
> 2. 在正文输入 \`/\` 呼出**全中文快捷菜单**（支持拼音首字母，例如输入 \`/ts\` 插入提示框）。
> 3. 选中任意文字会弹出**悬浮编辑栏**，像 Word / 飞书一样一键加粗、高亮、转待办。
> 4. 点击命令面板或首页右上角的 **「导出工坊」**，一键生成公众号排版或小红书 3:4 卡片！

## 今日上手小清单（可以直接在智能首页打勾哦）
- [ ] 在首页试试「极速闪念」记录第一条灵感 #重要
- [ ] 在正文输入 \`/\` 体验全中文快捷菜单
- [ ] 点击「导出工坊」把这篇笔记预览成小红书卡片
`,
    },
    starterFiles: [
      {
        path: "90-模板库/每日日记模板.md",
        content: `---
tags:
  - 日记
---

# 今日复盘

> [!note] 今日最重要的 3 件事
> - [ ] 
> - [ ] 
> - [ ] 

## 随手记录与灵感
- 
`,
      },
    ],
  },
  work: {
    id: "work",
    title: "职场效率与项目管理",
    folderSlug: "职场效率与项目",
    subtitle: "适合方案撰写、会议纪要、项目推进与周报复盘",
    folders: ["00-工作收件箱", "10-每日日记", "20-进行中项目", "30-会议纪要", "40-岗位沉淀", "90-模板库"],
    dailyFolder: "10-每日日记",
    inboxFile: "00-工作收件箱/闪念记录.md",
    welcomeNote: {
      path: "00-工作收件箱/职场工作台使用指引.md",
      content: `---
tags:
  - 职场效率
---

# 职场高效知识库已就绪

> [!info] 推荐工作流
> - 临时任务和灵感按快捷弹窗写入收件箱；
> - 重要行动项用 \`- [ ]\` 记录，首页会自动穿透提示框为你汇总！
> - 写完复盘文章可用「导出工坊」一键复制到飞书或公众号。

## 本周启动清单
- [ ] 建立当前最重要的 1 个项目文档 #重要
- [ ] 整理本周核心会议待办事项
`,
    },
    starterFiles: [
      {
        path: "90-模板库/会议纪要模板.md",
        content: `---
tags:
  - 会议纪要
---

# 会议主题

> [!abstract] 会议核心结论
> - 

## 待办跟进
- [ ] 明确责任人与截止时间 #重要
`,
      },
    ],
  },
  student: {
    id: "student",
    title: "学生党 / 考研考公 / 学术阅读",
    folderSlug: "学习与考研复习",
    subtitle: "按课程、阅读摘录、错题复盘结构化沉淀，高效复习",
    folders: ["00-收件箱", "10-每日学习打卡", "20-课程与专业课", "30-文献与读书", "40-错题本", "90-模板库"],
    dailyFolder: "10-每日学习打卡",
    inboxFile: "00-收件箱/闪念记录.md",
    welcomeNote: {
      path: "00-收件箱/高效学习库使用指引.md",
      content: `---
tags:
  - 学习指南
---

# 你的个人学习知识库已搭好

> [!tip] 高效复习建议
> 每天在「10-每日学习打卡」记录学习进度，通过首页挂历清晰回顾每一天的坚持！

## 今日学习计划
- [ ] 梳理一章核心笔记，并用 \`/ts\` 插入重点提示框 #重要
- [ ] 整理 3 道典型错题到「40-错题本」
`,
    },
    starterFiles: [
      {
        path: "90-模板库/课程笔记模板.md",
        content: `---
tags:
  - 课程笔记
---

# 章节标题

> [!info] 核心概念与考点
> - 

## 疑问与待巩固
- [ ] 复习本节重点例题
`,
      },
    ],
  },
  creator: {
    id: "creator",
    title: "自媒体 / 公众号 / 小红书创作",
    folderSlug: "自媒体创作库",
    subtitle: "选题库 + 草稿箱 + 导出工坊一条龙，写完直接发多平台",
    folders: ["00-选题灵感池", "10-每日日记", "20-进行中草稿", "30-已发布归档", "40-素材与金句", "90-模板库"],
    dailyFolder: "10-每日日记",
    inboxFile: "00-选题灵感池/闪念记录.md",
    welcomeNote: {
      path: "00-选题灵感池/创作者工作台已就绪.md",
      content: `---
tags:
  - 创作工作台
---

# 自媒体创作工作台：写完直接发！

> [!tip] 一条龙发稿流程
> 1. 平时有选题立刻通过首页「极速闪念」存入灵感池。
> 2. 写作时用 \`/\` 呼出中文排版菜单和提示框，无需背语法。
> 3. 写完直接点「导出工坊」→ 一键复制**公众号富文本**，或自动分页生成**小红书 3:4 精美图文卡片**！

## 本周更新计划
- [ ] 写一篇高价值干货并用导出工坊生成小红书卡片 #重要
- [ ] 补充 5 条读者常见痛点到选题灵感池
`,
    },
    starterFiles: [
      {
        path: "90-模板库/自媒体爆款草稿模板.md",
        content: `---
tags:
  - 草稿
---

# 标题：痛点 + 结果承诺

> [!quote] 黄金开头
> 用一句话戳中目标读者的真实痛点。

## 一、 核心观点

## 二、 实操步骤
1. 
2. 
3. 

## 发布检查
- [ ] 生成小红书 3:4 卡片图
- [ ] 一键复制公众号排版
`,
      },
    ],
  },
};

export interface SetupExecutionSummary {
  createdFolders: string[];
  createdFiles: string[];
  skippedFiles: string[];
}

async function ensureFolderExists(app: App, folderPath: string, createdFolders: string[]): Promise<void> {
  const normalized = normalizePath(folderPath);
  if (!normalized) return;
  const parts = normalized
    .split("/")
    .map((p) => p.trim().replace(/[\\:*?"<>|]/g, "-").replace(/\.+$/, ""))
    .filter(Boolean);
  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    if (!app.vault.getAbstractFileByPath(current)) {
      await app.vault.createFolder(current);
      createdFolders.push(current);
    }
  }
}

export interface SetupOptions {
  targetRoot?: string;
  record?: WizardArtifactsRecord;
}

/**
 * 安全初始化向导：绝不覆盖用户任何已有文件，支持指定收纳父目录并记录以便安全清理
 */
export async function applyPersonaSetup(
  app: App,
  persona: OnboardingPersona,
  opts: SetupOptions = {}
): Promise<SetupExecutionSummary> {
  const bp = PERSONA_BLUEPRINTS[persona];
  const root = opts.targetRoot ?? "";
  const createdFolders: string[] = [];
  const createdFiles: string[] = [];
  const createdEntries: Array<{ path: string; content: string }> = [];
  const skippedFiles: string[] = [];

  for (const folder of bp.folders) {
    await ensureFolderExists(app, joinSandboxPath(root, folder), createdFolders);
  }

  const todayStr = formatDateYYYYMMDD(new Date());
  const allFiles = [
    bp.welcomeNote,
    ...bp.starterFiles,
    {
      path: `${bp.dailyFolder}/${todayStr}.md`,
      content: `---\ndate: ${todayStr}\ntags:\n  - 日记\n---\n\n# ${todayStr} 今日记录\n\n> [!tip] 今日聚焦\n> - [ ] 体验「指南工作台」智能首页与中文快捷菜单\n`,
    },
  ];

  for (const file of allFiles) {
    const p = joinSandboxPath(root, file.path);
    const parentDir = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
    if (parentDir) await ensureFolderExists(app, parentDir, createdFolders);
    if (app.vault.getAbstractFileByPath(p)) {
      skippedFiles.push(p);
    } else {
      await app.vault.create(p, file.content);
      createdFiles.push(p);
      createdEntries.push({ path: p, content: file.content });
    }
  }

  recordArtifact(opts.record, createdFolders, createdEntries);
  return { createdFolders, createdFiles, skippedFiles };
}

/**
 * 安全安装云端/Pro 场景模板包：默认收纳在统一父目录下，绝不污染根目录
 */
export async function installTemplatePack(
  app: App,
  pack: CloudTemplatePack,
  opts: SetupOptions = {}
): Promise<SetupExecutionSummary> {
  const root = opts.targetRoot ?? "";
  const createdFolders: string[] = [];
  const createdFiles: string[] = [];
  const createdEntries: Array<{ path: string; content: string }> = [];
  const skippedFiles: string[] = [];

  for (const folder of pack.folders) {
    await ensureFolderExists(app, joinSandboxPath(root, folder), createdFolders);
  }

  for (const file of pack.files) {
    const p = joinSandboxPath(root, file.path);
    const parentDir = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
    if (parentDir) await ensureFolderExists(app, parentDir, createdFolders);
    if (app.vault.getAbstractFileByPath(p)) {
      skippedFiles.push(p);
    } else {
      await app.vault.create(p, file.content);
      createdFiles.push(p);
      createdEntries.push({ path: p, content: file.content });
    }
  }

  recordArtifact(opts.record, createdFolders, createdEntries);
  return { createdFolders, createdFiles, skippedFiles };
}
