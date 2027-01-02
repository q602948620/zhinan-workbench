import { Notice } from "obsidian";
import { bindLightboxGestures } from "./imageViewerGestures";
import {
  clampZoom, createInitialTransform, flipTransform, rotateTransform,
  stepZoom, ViewerTransform, wrapAlbumIndex,
} from "./imageViewerLogic";

export interface LightboxImageItem { src: string; alt: string; }

export async function copyImageElementToClipboard(img: HTMLImageElement, label = ""): Promise<boolean> {
  const cv = document.body.createEl("canvas", { cls: "zn-hidden-canvas" });
  try {
    cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height;
    const ctx = cv.getContext("2d");
    if (!ctx || !cv.width || !cv.height) throw new Error("Canvas 不可用");
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, "image/png"));
    if (!blob || typeof ClipboardItem === "undefined") throw new Error("当前环境不支持图片剪贴板");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    new Notice(label ? `✅ 已复制原图「${label}」，切到公众号按 Ctrl+V 即可秒传！` : "✅ 已复制高清图片到剪贴板，可直接粘贴到微信/文档");
    return true;
  } catch {
    new Notice("复制图片受限，请右键图片或稍后重试");
    return false;
  } finally { cv.remove(); }
}

export function openImageLightbox(album: LightboxImageItem[], startIndex: number): () => void {
  let idx = Math.max(0, Math.min(startIndex, album.length - 1));
  let state: ViewerTransform = createInitialTransform();
  const root = document.body.createDiv({ cls: "zn-lightbox-backdrop" });
  const top = root.createDiv({ cls: "zn-lightbox-top" });
  const titleEl = top.createDiv({ cls: "zn-lightbox-title" });
  const closeBtn = top.createEl("button", { cls: "zn-lightbox-btn", attr: { title: "关闭 (Esc)" }, text: "✕ 关闭" });
  const stage = root.createDiv({ cls: "zn-lightbox-stage" });
  const img = stage.createEl("img", { cls: "zn-lightbox-img", attr: { draggable: "false" } });
  const bar = root.createDiv({ cls: "zn-lightbox-bar" });
  const zoomBtn = bar.createEl("button", { cls: "zn-lightbox-btn is-zoom", attr: { title: "点击复位 100%" }, text: "100%" });

  const apply = () => {
    img.style.setProperty("--zn-img-x", `${state.x}px`);
    img.style.setProperty("--zn-img-y", `${state.y}px`);
    img.style.setProperty("--zn-img-scale", String(state.scale));
    img.style.setProperty("--zn-img-rot", `${state.rotate}deg`);
    img.style.setProperty("--zn-img-flip", String(state.flipX));
    zoomBtn.setText(`${Math.round(state.scale * 100)}%`);
  };
  const show = (nextIdx: number) => {
    idx = wrapAlbumIndex(nextIdx, 0, album.length);
    const item = album[idx];
    state = createInitialTransform();
    img.src = item.src; img.alt = item.alt || "";
    const countTxt = album.length > 1 ? `（${idx + 1} / ${album.length}）` : "";
    titleEl.setText(`${item.alt || "图片预览"} ${countTxt}`.trim());
    apply();
  };
  const addTool = (label: string, title: string, fn: () => void, before?: HTMLElement) => {
    const b = bar.createEl("button", { cls: "zn-lightbox-btn", attr: { title }, text: label });
    if (before) bar.insertBefore(b, before);
    b.addEventListener("click", fn);
  };
  addTool("➖", "缩小 (-)", () => { state = { ...state, scale: stepZoom(state.scale, "out") }; apply(); }, zoomBtn);
  zoomBtn.addEventListener("click", () => { state = createInitialTransform(); apply(); });
  addTool("➕", "放大 (+)", () => { state = { ...state, scale: stepZoom(state.scale, "in") }; apply(); });
  addTool("1:1", "原始像素尺寸", () => { const r = img.clientWidth ? img.naturalWidth / img.clientWidth : 1; state = { ...state, scale: clampZoom(r), x: 0, y: 0 }; apply(); });
  addTool("↺", "逆时针旋转 90°", () => { state = rotateTransform(state, -90); apply(); });
  addTool("↻", "顺时针旋转 90° (R)", () => { state = rotateTransform(state, 90); apply(); });
  addTool("⇄", "水平翻转", () => { state = flipTransform(state); apply(); });
  addTool("📋 复制", "复制高清图片到剪贴板", () => { void copyImageElementToClipboard(img); });
  if (album.length > 1) {
    stage.createEl("button", { cls: "zn-lightbox-nav is-prev", attr: { title: "上一张 (←)" }, text: "‹" }).addEventListener("click", () => show(idx - 1));
    stage.createEl("button", { cls: "zn-lightbox-nav is-next", attr: { title: "下一张 (→)" }, text: "›" }).addEventListener("click", () => show(idx + 1));
  }
  const cleanup = bindLightboxGestures(stage, img, {
    getState: () => state, setState: (n) => { state = n; apply(); },
    setDragging: (d) => img.toggleClass("is-dragging", d),
    onStepAlbum: (delta) => show(idx + delta),
    onReset: () => { state = createInitialTransform(); apply(); },
    onRotate: (deg) => { state = rotateTransform(state, deg); apply(); },
    onClose: () => close(),
  });
  const close = () => { cleanup(); root.remove(); };
  closeBtn.addEventListener("click", close);
  stage.addEventListener("click", (e) => { if (e.target === stage) close(); });
  show(idx);
  return close;
}
