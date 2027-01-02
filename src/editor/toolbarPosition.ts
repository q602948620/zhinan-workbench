import { MarkdownView, Platform } from "obsidian";

export interface ToolbarRect {
  left: number;
  top: number;
  maxWidth: number;
}

export function computePinnedRect(view: MarkdownView, barW: number): ToolbarRect | null {
  const host = view.containerEl.querySelector(".markdown-source-view") as HTMLElement | null;
  if (!host) return null;
  const r = host.getBoundingClientRect();
  if (r.width < 120 || r.height < 80) return null;
  const maxWidth = Math.max(220, Math.round(r.width - 24));
  const usedW = Math.min(barW || 420, maxWidth);
  const left = Math.max(r.left + 12, Math.round(r.left + (r.width - usedW) / 2));
  const top = Math.max(8, Math.round(r.top + 8));
  return { left, top, maxWidth };
}

export function computeSelectionRect(view: MarkdownView, barW: number, barH: number): ToolbarRect | null {
  const selectedText = view.editor.getSelection();
  if (!selectedText || !selectedText.trim()) return null;
  const domSel = window.getSelection();
  if (!domSel || domSel.rangeCount === 0 || domSel.isCollapsed) return null;
  const rect = domSel.getRangeAt(0).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  const anchor = domSel.anchorNode instanceof HTMLElement ? domSel.anchorNode : domSel.anchorNode?.parentElement;
  if (!anchor || !anchor.closest(".cm-editor")) return null;
  const margin = 10;
  const w = barW || 420;
  const h = barH || 40;
  const left = Math.round(Math.max(margin, Math.min(window.innerWidth - w - margin, rect.left + rect.width / 2 - w / 2)));
  let top = Platform.isMobile ? rect.bottom + 14 : rect.top - h - 10;
  if (!Platform.isMobile && top < margin) top = rect.bottom + 10;
  else if (Platform.isMobile) top = Math.min(window.innerHeight - h - 72, Math.max(margin, top));
  return { left, top: Math.round(top), maxWidth: Math.round(window.innerWidth - 20) };
}
