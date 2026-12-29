import { clampZoom, stepZoom, toggleDoubleClickZoom, ViewerTransform } from "./imageViewerLogic";

export interface GestureHooks {
  getState: () => ViewerTransform;
  setState: (next: ViewerTransform) => void;
  setDragging: (dragging: boolean) => void;
  onStepAlbum: (delta: number) => void;
  onReset: () => void;
  onRotate: (deg: 90 | -90) => void;
  onClose: () => void;
}

export function bindLightboxGestures(stage: HTMLElement, img: HTMLImageElement, hooks: GestureHooks): () => void {
  let dragOn = false, sx = 0, sy = 0, ox = 0, oy = 0, pinchDist = 0, pinchScale = 1;
  const dist2 = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const cur = hooks.getState();
    hooks.setState({ ...cur, scale: stepZoom(cur.scale, e.deltaY < 0 ? "in" : "out") });
  };
  const onDown = (e: MouseEvent) => {
    if (e.button !== 0 || e.target !== img) return;
    e.preventDefault(); dragOn = true; hooks.setDragging(true);
    sx = e.clientX; sy = e.clientY; const cur = hooks.getState(); ox = cur.x; oy = cur.y;
  };
  const onMove = (e: MouseEvent) => {
    if (!dragOn) return;
    const cur = hooks.getState();
    hooks.setState({ ...cur, x: ox + (e.clientX - sx), y: oy + (e.clientY - sy) });
  };
  const onUp = () => { if (dragOn) { dragOn = false; hooks.setDragging(false); } };
  const onDbl = () => hooks.setState(toggleDoubleClickZoom(hooks.getState()));

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      pinchDist = dist2(e.touches); pinchScale = hooks.getState().scale; dragOn = false; hooks.setDragging(true);
    } else if (e.touches.length === 1 && e.target === img) {
      dragOn = true; hooks.setDragging(true);
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; const cur = hooks.getState(); ox = cur.x; oy = cur.y;
    }
  };
  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length === 2 && pinchDist > 0) {
      e.preventDefault(); const cur = hooks.getState();
      hooks.setState({ ...cur, scale: clampZoom(pinchScale * (dist2(e.touches) / pinchDist)) });
    } else if (e.touches.length === 1 && dragOn) {
      e.preventDefault(); const cur = hooks.getState();
      hooks.setState({ ...cur, x: ox + (e.touches[0].clientX - sx), y: oy + (e.touches[0].clientY - sy) });
    }
  };
  const onTouchEnd = () => { dragOn = false; pinchDist = 0; hooks.setDragging(false); };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); hooks.onClose(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); hooks.onStepAlbum(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); hooks.onStepAlbum(1); }
    else if (e.key === "+" || e.key === "=") { const c = hooks.getState(); hooks.setState({ ...c, scale: stepZoom(c.scale, "in") }); }
    else if (e.key === "-") { const c = hooks.getState(); hooks.setState({ ...c, scale: stepZoom(c.scale, "out") }); }
    else if (e.key === "0") hooks.onReset();
    else if (e.key === "r" || e.key === "R") hooks.onRotate(90);
  };

  stage.addEventListener("wheel", onWheel, { passive: false });
  stage.addEventListener("mousedown", onDown);
  img.addEventListener("dblclick", onDbl);
  stage.addEventListener("touchstart", onTouchStart, { passive: true });
  stage.addEventListener("touchmove", onTouchMove, { passive: false });
  stage.addEventListener("touchend", onTouchEnd);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
  window.addEventListener("keydown", onKey);
  return () => {
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    window.removeEventListener("keydown", onKey);
  };
}
