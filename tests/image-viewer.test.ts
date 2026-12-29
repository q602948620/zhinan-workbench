import { describe, expect, it } from "vitest";
import {
  clampZoom,
  createInitialTransform,
  flipTransform,
  isEligibleNoteImage,
  rotateTransform,
  stepZoom,
  toggleDoubleClickZoom,
  wrapAlbumIndex,
} from "../src/services/imageViewerLogic";
import {
  buildFolderBuckets,
  filterGalleryItems,
  GalleryImageEntry,
  getFolderLabel,
} from "../src/services/vaultGalleryScan";

describe("图片无极缩放看图灯箱核心逻辑", () => {
  it("缩放范围稳定在 25% ~ 600%，支持滚轮步进与双击快速放大复位", () => {
    expect(clampZoom(0.05)).toBe(0.25);
    expect(clampZoom(12)).toBe(6);
    expect(stepZoom(1, "in")).toBe(1.25);
    expect(stepZoom(1, "out")).toBe(0.8);

    const zoomed = toggleDoubleClickZoom(createInitialTransform());
    expect(zoomed.scale).toBe(2);
    const reset = toggleDoubleClickZoom({ ...zoomed, x: 40, y: -30 });
    expect(reset.scale).toBe(1);
    expect(reset.x).toBe(0);
  });

  it("支持 90° 循环旋转、水平镜像翻转与相册首尾循环切换", () => {
    const s0 = createInitialTransform();
    const s1 = rotateTransform(s0, -90);
    expect(s1.rotate).toBe(270);
    expect(rotateTransform(s1, 90).rotate).toBe(0);
    expect(flipTransform(s0).flipX).toBe(-1);
    expect(wrapAlbumIndex(0, -1, 5)).toBe(4);
    expect(wrapAlbumIndex(4, 1, 5)).toBe(0);
  });

  it("自动放行正文大图并过滤弹窗内图片与小图标", () => {
    expect(isEligibleNoteImage(800, 600, false, "app://local/demo.png")).toBe(true);
    expect(isEligibleNoteImage(24, 24, false, "app://local/icon.png")).toBe(false);
    expect(isEligibleNoteImage(800, 600, true, "app://local/demo.png")).toBe(false);
  });

  it("图库支持按笔记目录与按附件存储目录精准聚合与搜索", () => {
    const items: GalleryImageEntry[] = [
      { path: "assets/a.png", name: "a.png", src: "", size: 100, mtime: 2, storageFolder: "assets", noteFolders: ["玄学知识库"], linkedNotes: [{ path: "玄学知识库/命理.md", name: "命理" }] },
      { path: "assets/b.png", name: "b.png", src: "", size: 200, mtime: 1, storageFolder: "assets", noteFolders: [], linkedNotes: [] },
    ];
    expect(getFolderLabel("根目录图.png")).toBe("根目录");
    expect(buildFolderBuckets(items, "noteFolder").map((x) => x.folder)).toEqual(["玄学知识库", "未引用 / 仅存附件"]);
    expect(buildFolderBuckets(items, "storageFolder")).toEqual([{ folder: "assets", count: 2 }]);
    expect(filterGalleryItems(items, "noteFolder", "玄学知识库", "命理").map((x) => x.name)).toEqual(["a.png"]);
  });
});
