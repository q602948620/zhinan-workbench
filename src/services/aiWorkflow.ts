import { App, TFile } from "obsidian";
import { CloudTemplatePack } from "../types";

export const LLM_WIKI_PACK: CloudTemplatePack = {
  id: "pack-llm-wiki-workbuddy",
  name: "AI三层知识库",
  badge: "WorkBuddy / Agent 适配",
  description: "基于 Karpathy LLM Wiki 理念：Raw 原始资料层 + Wiki AI 蒸馏层 + Schema 防踩坑规则层。",
  proOnly: false,
  folders: ["01-Raw原始资料", "02-Wiki知识沉淀", "03-Schema规则与日志"],
  files: [
    {
      path: "03-Schema规则与日志/AI-RULES.md",
      content: `---
tags:
  - AI规则
  - Schema
---

# 给 WorkBuddy / AI Agent 的知识库防踩坑铁律

请你在读写本 Obsidian 知识库时，**严格遵守以下 5 条规范**：

1. **绝不篡改 Raw 层**：\`01-Raw原始资料/\` 下的文章、剪藏和摘录只读不改，所有提炼结果统一写入 \`02-Wiki知识沉淀/\`。
2. **锁定 YAML 元数据**：修改已有笔记时必须完整保留原有 Frontmatter（\`date\` / \`tags\` / \`status\`），禁止破坏 \`---\` 闭合格式。
3. **禁止擅自重命名旧文件**：避免造成全库 \`[[双链]]\` 变成死链；如需补充新名称，请使用 YAML \`aliases\` 别名字段。
4. **强制关联双链与待审阅标记**：你新创建的 Wiki 概念卡，必须至少建立 2 条指向已有笔记的 \`[[双向链接]]\`，并在顶部 \`tags\` 中加上 \`待审阅\`，方便主人在「指南工作台 → AI 协作专栏」里审阅内化。
5. **写入变更日志**：每次批量整理结束后，请在 \`03-Schema规则与日志/AI变更日志.md\` 末尾追加一条简短日志（日期 + 修改文件 + 摘要）。
`,
    },
    {
      path: "03-Schema规则与日志/AI变更日志.md",
      content: `---
tags:
  - AI日志
---

# AI 知识库维护日志

- 初始搭建完成：等待 WorkBuddy / AI Agent 首次蒸馏 \`01-Raw原始资料/\` 内容。
`,
    },
  ],
};

export interface WorkBuddyPromptPreset {
  id: string;
  title: string;
  badge: string;
  proOnly: boolean;
  build: (targetPaths: string[], wikiRoot: string) => string;
}

export const WORKBUDDY_PROMPTS: WorkBuddyPromptPreset[] = [
  {
    id: "distill-raw",
    title: "🔥 蒸馏 Raw 资料 → 生成结构化 Wiki 概念卡",
    badge: "免费常用",
    proOnly: false,
    build: (paths, root) =>
      `请先阅读「${root}/03-Schema规则与日志/AI-RULES.md」并严格遵守其中的防踩坑规则。\n\n接下来请阅读以下原始资料：\n${
        paths.length ? paths.map((p) => `- ${p}`).join("\n") : `- 请扫描 ${root}/01-Raw原始资料/ 下的最新笔记`
      }\n\n任务要求：\n1. 提炼核心观点、方法论与实操步骤，输出到「${root}/02-Wiki知识沉淀/」；\n2. 保留干净 YAML，在 tags 中添加「待审阅」，并建立至少 2 条 [[双向链接]]；\n3. 完成后在「AI变更日志.md」追加记录。`,
  },
  {
    id: "build-links",
    title: "🔗 扫描孤立笔记 → 推荐并补充 [[双向链接]]",
    badge: "免费常用",
    proOnly: false,
    build: (paths, root) =>
      `请先遵守「${root}/03-Schema规则与日志/AI-RULES.md」的规则（禁止重命名已有文件、禁止破坏 YAML）。\n请检查以下笔记并分析它们与库内其他笔记的语义关联：\n${
        paths.length ? paths.map((p) => `- ${p}`).join("\n") : "- 当前仓库中缺少双向链接的笔记"
      }\n请在每篇笔记文末新增「## 相关关联」小节，补充精准的 [[双向链接]] 与一句关联理由。`,
  },
  {
    id: "zettelkasten-split",
    title: "🧩 长文拆解 → 3~5 张 Zettelkasten 原子知识卡片",
    badge: "PRO 进阶",
    proOnly: true,
    build: (paths, root) =>
      `请遵守「${root}/03-Schema规则与日志/AI-RULES.md」。\n请将以下长文拆解为 3~5 张独立可复用的原子卡片（每张只讲透 1 个核心概念，200~400 字），存入「${root}/02-Wiki知识沉淀/」，互相建立 [[双链]]，并给每张卡片打上 #待审阅 标签：\n${
        paths.map((p) => `- ${p}`).join("\n")
      }`,
  },
  {
    id: "vault-health",
    title: "🩺 全库体检 → 查重、查死链与知识缺口报告",
    badge: "PRO 进阶",
    proOnly: true,
    build: (_paths, root) =>
      `请作为我的 Obsidian 知识库管理员（只读分析，不要擅自删改原文件）：\n1. 找出重复主题、死链和观点过时的笔记；\n2. 总结我知识库中当前最明显的 3 个知识盲区；\n3. 生成一份体检报告保存到「${root}/03-Schema规则与日志/知识库体检报告.md」并打上 #待审阅 标签。`,
  },
  {
    id: "weekly-review",
    title: "📊 7 天智慧周报 → 汇总近期笔记生成复盘",
    badge: "PRO 进阶",
    proOnly: true,
    build: (paths, root) =>
      `请阅读我近 7 天修改的笔记：\n${
        paths.map((p) => `- ${p}`).join("\n")
      }\n请帮我汇总成一份高价值周报（核心收获 / 已完成进展 / 下周行动清单），输出到「${root}/02-Wiki知识沉淀/」，并打上 #待审阅 标签。`,
  },
];

export function estimateTokens(text: string): number {
  if (!text) return 0;
  const cjkCount = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const otherLen = text.length - cjkCount;
  return Math.ceil(cjkCount * 1.5 + otherLen * 0.32);
}

export function compressMarkdownForContext(content: string, stripImages = true, stripCode = false): string {
  let out = content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").replace(/%%[\s\S]*?%%/g, "");
  if (stripImages) {
    out = out.replace(/!\[\[[^\]]+\]\]/g, "").replace(/!\[[^\]]*\]\([^)]+\)/g, "");
  }
  if (stripCode) {
    out = out.replace(/```[\s\S]*?```/g, "[已省略代码块]");
  }
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

export function markReviewCompleted(content: string): string {
  let updated = content.replace(/[ \t]*#(?:待审阅|ai-draft|ai-generated)(?=\s|$|[，。,.!?;:)\]】])/gi, "");
  updated = updated.replace(/^\s*-\s*(?:待审阅|ai-draft|ai-generated)\s*$/gim, "");
  updated = updated.replace(/^review\s*:\s*pending\s*$/im, "review: done");
  updated = updated.replace(/^status\s*:\s*待审阅\s*$/im, "status: 已完成");
  return updated.replace(/\n{3,}/g, "\n\n");
}

export function findLinkedNeighborFiles(app: App, centerFile: TFile): TFile[] {
  const neighborPaths = new Set<string>();
  const resolved = app.metadataCache.resolvedLinks || {};
  const outgoing = resolved[centerFile.path] || {};
  Object.keys(outgoing).forEach((p) => neighborPaths.add(p));
  for (const [src, targets] of Object.entries(resolved)) {
    if (targets && targets[centerFile.path]) neighborPaths.add(src);
  }
  neighborPaths.delete(centerFile.path);
  return Array.from(neighborPaths)
    .map((p) => app.vault.getAbstractFileByPath(p))
    .filter((f): f is TFile => f instanceof TFile && f.extension === "md");
}
