import { describe, expect, it } from "vitest";
import { renderDoocsWechatHtml } from "../src/services/wechatPresetRender";
import { DEFAULT_WECHAT_STYLE } from "../src/services/wechatPresetTypes";

describe("公众号双屏实时排版器（Doocs 风格）", () => {
  const sample = [
    "# 重复大标题",
    "## 第一节",
    "正文含 **重点** 与 [官网](https://602948620.xyz)。",
    "![[assets/cover.png]]",
  ].join("\n\n");

  it("经典版式支持居中胶囊标题、隐藏首个 H1、自定义主色与外链脚注", () => {
    const res = renderDoocsWechatHtml(sample, {
      ...DEFAULT_WECHAT_STYLE,
      layout: "classic",
      primaryColor: "#07c160",
      hideFirstH1: true,
      firstLineIndent: true,
    }, { forClipboard: true });
    expect(res.html).not.toContain("重复大标题");
    expect(res.html).toContain("text-align:center");
    expect(res.html).toContain("#07c160");
    expect(res.html).toContain("text-indent:2em");
    expect(res.html).toContain("参考链接");
    expect(res.localImageCount).toBe(1);
    expect(res.html).toContain("此处补传本地图片");
  });

  it("预览模式自动渲染本地真图，优雅/简洁版式输出准确", () => {
    const preview = renderDoocsWechatHtml(sample, {
      ...DEFAULT_WECHAT_STYLE,
      layout: "grace",
      hideFirstH1: false,
    }, { forClipboard: false, resolveImageUrl: (t) => `app://local/${t}` });
    expect(preview.html).toContain("重复大标题");
    expect(preview.html).toContain("✦ 第一节");
    expect(preview.html).toContain(`src="app://local/assets/cover.png"`);

    const simple = renderDoocsWechatHtml("## 极简", { ...DEFAULT_WECHAT_STYLE, layout: "simple" });
    expect(simple.html).toContain("border-left:4px solid");

    const inlineImg = renderDoocsWechatHtml(
      "搭好自己的“个人大脑”。**![[Pasted image 20270102105952.png]]",
      DEFAULT_WECHAT_STYLE,
      { forClipboard: false, resolveImageUrl: (t) => `app://local/${t}` }
    );
    expect(inlineImg.localImageCount).toBe(1);
    expect(inlineImg.html).toContain(`src="app://local/Pasted image 20270102105952.png"`);
  });
});
