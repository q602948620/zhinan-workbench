import { describe, expect, it } from "vitest";
import {
  getParentPath,
  migrateCustomSortOnRename,
  moveSiblingByAction,
  reorderSiblings,
} from "../src/services/customSortLogic";
import { checkYamlHealth } from "../src/services/aiGuard";

describe("左侧目录自由拖动排序算法", () => {
  it("支持拖拽插队到目标前方或后方", () => {
    const visible = ["A", "B", "C", "D"];
    expect(reorderSiblings(visible, undefined, "D", "A", "before")).toEqual(["D", "A", "B", "C"]);
    expect(reorderSiblings(visible, ["D", "A", "B", "C"], "A", "C", "after")).toEqual(["D", "B", "C", "A"]);
  });

  it("支持右键置顶、上移与下移并防越界", () => {
    const visible = ["甲", "乙", "丙"];
    expect(moveSiblingByAction(visible, undefined, "丙", "top")).toEqual(["丙", "甲", "乙"]);
    expect(moveSiblingByAction(visible, undefined, "乙", "up")).toEqual(["乙", "甲", "丙"]);
    expect(moveSiblingByAction(visible, undefined, "丙", "down")).toEqual(["甲", "乙", "丙"]);
  });

  it("重命名文件夹自动迁移排序，跨目录移动自动清理旧父级记录", () => {
    const map: Record<string, string[]> = {
      "": ["工作", "生活"],
      "工作": ["工作/项目A", "工作/项目B"],
    };
    expect(migrateCustomSortOnRename(map, "工作", "事业")).toBe(true);
    expect(map[""]).toEqual(["事业", "生活"]);
    expect(map["事业"]).toEqual(["事业/项目A", "事业/项目B"]);
    expect(map["工作"]).toBeUndefined();

    expect(migrateCustomSortOnRename(map, "事业/项目A", "生活/项目A")).toBe(true);
    expect(map["事业"]).toEqual(["事业/项目B"]);
    expect(getParentPath("生活/项目A")).toBe("生活");
  });

  it("AI 护栏 YAML 体检放行合法的多行缩进正文", () => {
    const md = "---\ntitle: 测试\ndescription: |\n  第一行说明\n  第二行说明\n---\n正文";
    expect(checkYamlHealth(md)).toBeNull();
  });
});
