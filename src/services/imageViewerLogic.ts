export interface ViewerTransform {
  scale: number;
  x: number;
  y: number;
  rotate: number;
  flipX: 1 | -1;
}

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 6;

export function createInitialTransform(): ViewerTransform {
  return { scale: 1, x: 0, y: 0, rotate: 0, flipX: 1 };
}

export function clampZoom(next: number): number {
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next)) * 100) / 100;
}

export function stepZoom(current: number, direction: "in" | "out"): number {
  const factor = direction === "in" ? 1.25 : 0.8;
  return clampZoom(current * factor);
}

export function toggleDoubleClickZoom(state: ViewerTransform): ViewerTransform {
  if (state.scale > 1.05) {
    return { ...state, scale: 1, x: 0, y: 0 };
  }
  return { ...state, scale: 2, x: 0, y: 0 };
}

export function rotateTransform(state: ViewerTransform, deltaDeg: 90 | -90): ViewerTransform {
  return { ...state, rotate: (state.rotate + deltaDeg + 360) % 360 };
}

export function flipTransform(state: ViewerTransform): ViewerTransform {
  return { ...state, flipX: state.flipX === 1 ? -1 : 1 };
}

export function wrapAlbumIndex(index: number, delta: number, total: number): number {
  if (total <= 1) return 0;
  return ((index + delta) % total + total) % total;
}

export function isEligibleNoteImage(
  width: number, height: number, inModal: boolean, src: string
): boolean {
  if (!src || inModal) return false;
  if (width > 0 && height > 0 && width < 40 && height < 40) return false;
  return true;
}
