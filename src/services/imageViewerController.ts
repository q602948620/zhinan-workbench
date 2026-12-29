import { Notice } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import { isEligibleNoteImage } from "./imageViewerLogic";
import { LightboxImageItem, openImageLightbox } from "./imageViewerOverlay";

const CONTAINER_SEL = ".markdown-preview-view, .markdown-source-view, .view-content .image-container, .zn-gallery-grid";
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "avif"]);

export class ImageViewerController {
  private plugin: ZhinanWorkbenchPlugin;
  private activeClose: (() => void) | null = null;

  constructor(plugin: ZhinanWorkbenchPlugin) {
    this.plugin = plugin;
  }

  mount(): void {
    this.syncBodyClass();
    document.addEventListener("click", this.onDocClick, true);
  }

  unmount(): void {
    document.removeEventListener("click", this.onDocClick, true);
    document.body.removeClass("zn-image-viewer-enabled");
    this.activeClose?.();
    this.activeClose = null;
  }

  syncBodyClass(): void {
    document.body.toggleClass("zn-image-viewer-enabled", this.plugin.settings.enableImageViewer !== false);
  }

  openVaultGallery(): void {
    const files = this.plugin.app.vault.getFiles()
      .filter((f) => IMAGE_EXTS.has(f.extension.toLowerCase()) && !f.path.startsWith(".") && !f.path.includes("/."))
      .sort((a, b) => b.stat.mtime - a.stat.mtime)
      .slice(0, 150);
    if (files.length === 0) {
      new Notice("当前知识库还没有图片；平时在任意笔记里单击图片即可直接放大缩放看图！");
      return;
    }
    const album: LightboxImageItem[] = files.map((f) => ({
      src: this.plugin.app.vault.getResourcePath(f),
      alt: f.path,
    }));
    this.activeClose?.();
    this.activeClose = openImageLightbox(album, 0);
  }

  private onDocClick = (e: MouseEvent): void => {
    if (this.plugin.settings.enableImageViewer === false) return;
    if (e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const target = e.target;
    if (!(target instanceof HTMLImageElement)) return;
    if (target.closest(".modal-container, .zn-lightbox-backdrop, .setting-item, .zn-oa-card")) return;
    const container = target.closest(CONTAINER_SEL);
    if (!container) return;
    const src = target.currentSrc || target.src;
    if (!isEligibleNoteImage(target.naturalWidth, target.naturalHeight, false, src)) return;

    e.preventDefault();
    e.stopPropagation();
    const imgs = Array.from(container.querySelectorAll("img")).filter((im) =>
      isEligibleNoteImage(im.naturalWidth, im.naturalHeight, false, im.currentSrc || im.src)
    );
    const album: LightboxImageItem[] = imgs.map((im) => ({
      src: im.currentSrc || im.src,
      alt: im.alt || im.getAttribute("data-path") || "",
    }));
    const startIdx = Math.max(0, imgs.indexOf(target));
    this.activeClose?.();
    this.activeClose = openImageLightbox(album.length ? album : [{ src, alt: target.alt }], startIdx);
  };
}
