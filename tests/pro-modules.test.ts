import { describe, expect, it } from "vitest";
import { mapStatusToColumn, updateFrontmatterStatus } from "../src/views/KanbanView";
import { buildWordCompatibleDoc, splitMarkdownByChapters } from "../src/services/docExport";
import { buildMakeoverFolderStyles, MAKEOVER_PRESETS, pickSmartIconForFolder } from "../src/services/makeover";
import { migrateItemStylesOnRename } from "../src/services/fileExplorerStyle";

describe("Pro 升级模块单元测试", () => {
  it("看板 YAML 状态读写应无损更新或自动补充 status 字段", () => {
    expect(mapStatusToColumn("进行中")).toBe("进行中");
    expect(mapStatusToColumn("done")).toBe("已完成");
    expect(mapStatusToColumn(undefined)).toBe("待办");

    const noFm = "# 新任务\n内容";
    expect(updateFrontmatterStatus(noFm, "进行中")).toContain("status: 进行中");

    const hasFm = "---\ntags: [项目]\nstatus: 待办\n---\n# 正文";
    const updated = updateFrontmatterStatus(hasFm, "已完成");
    expect(updated).toContain("status: 已完成");
    expect(updated).toContain("tags: [项目]");
  });

  it("Word / PDF 导出应支持按标题拆章与局部导出", () => {
    const md = "---\ntags: [方案]\n---\n前言内容\n\n## 第一章 背景\n背景文字\n\n## 第二章 执行\n执行细节";
    const chapters = splitMarkdownByChapters(md);
    expect(chapters).toHaveLength(3);
    expect(chapters[1].title).toBe("第一章 背景");

    const doc = buildWordCompatibleDoc({
      title: "季度复盘",
      author: "obsidian指南",
      subtitle: "测试",
      themeId: "sky-clean",
      includeCover: true,
      includeToc: true,
      selectedChapters: [chapters[1]],
    });
    expect(doc).toContain("urn:schemas-microsoft-com:office:word");
    expect(doc).toContain("背景文字");
    expect(doc).not.toContain("执行细节");
  });

  it("1 秒整库换装应智能匹配中文文件夹图标并支持重命名跟随", () => {
    expect(pickSmartIconForFolder("公众号最终发送", 0)).toBe("✍️");
    expect(pickSmartIconForFolder("玄学知识库", 1)).toBe("📚");

    const styles = buildMakeoverFolderStyles(["公众号最终发送", "玄学知识库"], MAKEOVER_PRESETS[1]);
    expect(styles["公众号最终发送"].bgColor).toBeTruthy();

    const changed = migrateItemStylesOnRename(styles, "玄学知识库", "国学知识库");
    expect(changed).toBe(true);
    expect(styles["国学知识库"]?.icon).toBe("📚");
    expect(styles["玄学知识库"]).toBeUndefined();
  });
});

import { checkYamlHealth, computeLineDiff } from "../src/services/aiGuard";
import {
  compressMarkdownForContext,
  estimateTokens,
  markReviewCompleted,
} from "../src/services/aiWorkflow";

describe("AI 协作专栏（WorkBuddy 护栏）单元测试", () => {
  it("应检测未闭合或格式损坏的 YAML Frontmatter", () => {
    expect(checkYamlHealth("---\ntags: [ok]\n---\n正文")).toBeNull();
    expect(checkYamlHealth("---\ntags: [broken]\n没有闭合线")).toContain("缺少闭合");
    expect(checkYamlHealth("---\n非法无冒号行\n---\n正文")).toContain("格式异常");
  });

  it("逐行 Diff 应准确统计新增与删除行", () => {
    const res = computeLineDiff("第一行\n旧内容\n结尾", "第一行\n新内容A\n新内容B\n结尾");
    expect(res.removedCount).toBe(1);
    expect(res.addedCount).toBe(2);
    expect(res.lines.some((l) => l.kind === "del" && l.text === "旧内容")).toBe(true);
    expect(res.lines.some((l) => l.kind === "add" && l.text === "新内容A")).toBe(true);
  });

  it("省 Token 压缩与审阅消标应准确清洗内容", () => {
    const raw = "---\nreview: pending\ntags:\n  - 待审阅\n---\n# 正文\n![[big.png]]\n保留内容 #待审阅";
    const compressed = compressMarkdownForContext(raw, true, false);
    expect(compressed).not.toContain("big.png");
    expect(estimateTokens(compressed)).toBeGreaterThan(0);

    const reviewed = markReviewCompleted(raw);
    expect(reviewed).toContain("review: done");
    expect(reviewed).not.toContain("#待审阅");
  });
});
