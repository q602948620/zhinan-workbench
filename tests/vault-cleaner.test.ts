import { describe, expect, it } from "vitest";
import {
  classifyEmptyNote,
  computeVaultHealthScore,
  extractReferencedTargets,
  formatBytes,
  isAttachmentReferenced,
  rewriteAttachmentReferences,
} from "../src/services/vaultCleanerLogic";

describe("知识库一键清理核心防误删逻辑", () => {
  it("准确提取双链、Markdown、HTML、YAML 封面与 Canvas 引用，防止误删", () => {
    const md = [
      "---",
      "cover: assets/banner-2026.webp",
      "---",
      "![[截图 1.png|400]]",
      "![说明](img/my%20photo.jpg)",
      `<img src="docs/diagram.svg" />`,
    ].join("\n");
    const canvas = `{"nodes":[{"id":"1","type":"file","file":"attachments/mindmap.pdf"}]}`;
    const refs = new Set([
      ...extractReferencedTargets(md, false),
      ...extractReferencedTargets(canvas, true),
    ]);
    expect(isAttachmentReferenced("assets/banner-2026.webp", "banner-2026.webp", refs)).toBe(true);
    expect(isAttachmentReferenced("img/截图 1.png", "截图 1.png", refs)).toBe(true);
    expect(isAttachmentReferenced("img/my photo.jpg", "my photo.jpg", refs)).toBe(true);
    expect(isAttachmentReferenced("docs/diagram.svg", "diagram.svg", refs)).toBe(true);
    expect(isAttachmentReferenced("attachments/mindmap.pdf", "mindmap.pdf", refs)).toBe(true);
    expect(isAttachmentReferenced("img/unused-orphan.png", "unused-orphan.png", refs)).toBe(false);
  });

  it("空笔记判定保护带 YAML 属性的笔记，仅识别纯空或空白未命名草稿", () => {
    expect(classifyEmptyNote("随便", "   \n\t ")).toBe("纯空笔记");
    expect(classifyEmptyNote("未命名 1", "# 标题")).toBe("空白未命名草稿");
    expect(classifyEmptyNote("读书卡片", "---\ntitle: 置身事内\n---\n")).toBeNull();
    expect(classifyEmptyNote("正式短笔记", "一句话灵感")).toBeNull();
  });

  it("重复附件去重时自动重写双链与编码路径", () => {
    const md = "见 ![[dup/a b.png|300]] 和 ![](dup/a%20b.png)";
    const res = rewriteAttachmentReferences(md, "dup/a b.png", "a b.png", "keep/main.png", "main.png");
    expect(res.changed).toBe(true);
    expect(res.next).toBe("见 ![[keep/main.png|300]] 和 ![](keep/main.png)");
  });

  it("健康评分与体积格式化边界稳定", () => {
    expect(computeVaultHealthScore(0, 0, 0, 0, 0)).toBe(100);
    expect(computeVaultHealthScore(99, 99, 99, 99, 99)).toBe(20);
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.00 MB");
  });
});
