import { describe, expect, it } from "vitest";
import {
  extractDateKeyFromNote,
  extractSummaryPreview,
  extractTasksFromContent,
  toggleTaskLine,
} from "../src/services/vaultScanner";
import { parseObsidianMarkdown, renderWechatHtml } from "../src/services/markdownClean";
import { ensureDeviceId, isProActive, normalizeLicenseKey } from "../src/services/license";
import { DEFAULT_SETTINGS } from "../src/types";

describe("vaultScanner 核心能力测试", () => {
  it("应穿透 Callout 提示框提取待办，并忽略代码块内的示例任务", () => {
    const md = `---
tags: [测试]
---
# 今日记录
> [!tip] 重点任务
> - [ ] 完成小红书卡片导出 #重要
> - [x] 已经完成的提示框任务

\`\`\`markdown
- [ ] 代码块里的假任务不应被提取
\`\`\`
- [ ] 普通正文待办`;

    const tasks = extractTasksFromContent(md, "10-每日日记/2026-12-20.md", "2026-12-20");
    expect(tasks).toHaveLength(3);
    expect(tasks[0].inCallout).toBe(true);
    expect(tasks[0].calloutType).toBe("tip");
    expect(tasks[0].priority).toBe("high");
    expect(tasks[1].completed).toBe(true);
    expect(tasks[2].inCallout).toBe(false);
  });

  it("toggleTaskLine 应精准翻转提示框内的待办勾选且不影响其他行", () => {
    const md = `> [!note] 计划\n> - [ ] 写教程\n- [ ] 发推文`;
    const toggled = toggleTaskLine(md, 1, true);
    expect(toggled).toBe(`> [!note] 计划\n> - [x] 写教程\n- [ ] 发推文`);
  });

  it("挂历日期提取应优先识别 YAML 日期，改标题后不丢失", () => {
    const r1 = extractDateKeyFromNote("修改后的任意标题", "2026-11-13", 1700000000000);
    expect(r1).toEqual({ dateKey: "2026-11-13", dateSource: "frontmatter" });

    const r2 = extractDateKeyFromNote("2026-12-18 复盘", undefined, 1700000000000);
    expect(r2).toEqual({ dateKey: "2026-12-18", dateSource: "filename" });
  });

  it("摘要提取应清洗 YAML 与双链标记", () => {
    const preview = extractSummaryPreview("---\ndate: 2026-12-20\n---\n# 标题\n这是一篇关于 [[Obsidian|知识库]] 的测试。");
    expect(preview).toContain("知识库");
    expect(preview).not.toContain("---");
  });
});

describe("markdownClean 公众号排版与清洗测试", () => {
  it("应去除 YAML、转换双链并生成带内联样式的 Callout 与外链脚注", () => {
    const md = `---
tags: [公众号]
---
# 标题一
访问 [[Obsidian指南|官网]] 或 [项目主页](https://example.com)

> [!tip] 小技巧
> 支持 **加粗** 与 ==荧光高亮==`;

    const blocks = parseObsidianMarkdown(md);
    expect(blocks.some((b) => b.kind === "callout")).toBe(true);

    const html = renderWechatHtml(md, "sky-clean");
    expect(html).not.toContain("tags:");
    expect(html).toContain("官网");
    expect(html).toContain("参考链接");
    expect(html).toContain("https://example.com");
    expect(html).toContain("style=");
  });

  it("应对恶意 HTML 标签做转义，避免 XSS", () => {
    const html = renderWechatHtml("测试 <script>alert(1)</script> 文本", "ink-minimal");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("client license 授权格式与状态校验测试", () => {
  it("激活码应自动去空格并规范化为大写", () => {
    expect(normalizeLicenseKey("  znwb-aaaa-bbbb-cccc  ")).toBe("ZNWB-AAAA-BBBB-CCCC");
  });

  it("免费版默认未激活 Pro，写入有效授权后正确识别并生成设备码", () => {
    const s = { ...DEFAULT_SETTINGS };
    expect(isProActive(s)).toBe(false);
    const id = ensureDeviceId(s);
    expect(id).toMatch(/^ZN-/);

    s.licensePlan = "pro";
    s.licenseKey = "ZNWB-AAAA-BBBB-CCCC";
    s.licenseVerifiedAt = Date.now();
    expect(isProActive(s)).toBe(true);
  });
});
