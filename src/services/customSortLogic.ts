export function getParentPath(itemPath: string): string {
  const idx = itemPath.lastIndexOf("/");
  return idx === -1 ? "" : itemPath.slice(0, idx);
}
export function resolveSiblingPath(targetPath: string, dragParent: string): string {
  if (!targetPath || targetPath === "/") return "";
  if (getParentPath(targetPath) === dragParent) return targetPath;
  if (!dragParent) return targetPath.split("/")[0] || "";
  if (targetPath.startsWith(`${dragParent}/`)) {
    return `${dragParent}/${targetPath.slice(dragParent.length + 1).split("/")[0]}`;
  }
  return "";
}
export function buildEffectiveOrder(visible: string[], saved?: string[]): string[] {
  const set = new Set(visible);
  const out = (saved || []).filter((p) => set.has(p));
  const seen = new Set(out);
  for (const p of visible) {
    if (!seen.has(p)) { out.push(p); seen.add(p); }
  }
  return out;
}
export function reorderSiblings(
  visible: string[], saved: string[] | undefined, source: string, target: string, pos: "before" | "after"
): string[] {
  if (source === target) return buildEffectiveOrder(visible, saved);
  const list = buildEffectiveOrder(visible, saved).filter((p) => p !== source);
  const idx = list.indexOf(target);
  if (idx === -1) return [...list, source];
  list.splice(pos === "before" ? idx : idx + 1, 0, source);
  return list;
}
export function moveSiblingByAction(
  visible: string[], saved: string[] | undefined, itemPath: string, action: "top" | "up" | "down"
): string[] {
  const list = buildEffectiveOrder(visible, saved);
  const idx = list.indexOf(itemPath);
  if (idx === -1) return list;
  list.splice(idx, 1);
  if (action === "top") list.unshift(itemPath);
  else if (action === "up") list.splice(Math.max(0, idx - 1), 0, itemPath);
  else list.splice(Math.min(list.length, idx + 1), 0, itemPath);
  return list;
}
export function migrateCustomSortOnRename(
  orderMap: Record<string, string[]>, oldPath: string, newPath: string
): boolean {
  let changed = false;
  const oldPrefix = `${oldPath}/`;
  const movedParent = getParentPath(oldPath) !== getParentPath(newPath);
  const next: Record<string, string[]> = {};
  for (const [parentKey, list] of Object.entries(orderMap)) {
    const newParentKey = parentKey === oldPath ? newPath
      : parentKey.startsWith(oldPrefix) ? `${newPath}/${parentKey.slice(oldPrefix.length)}` : parentKey;
    if (newParentKey !== parentKey) changed = true;
    const mapped: string[] = [];
    for (const p of list) {
      if (p === oldPath) { changed = true; if (!movedParent) mapped.push(newPath); }
      else if (p.startsWith(oldPrefix)) { changed = true; mapped.push(`${newPath}/${p.slice(oldPrefix.length)}`); }
      else mapped.push(p);
    }
    if (mapped.length > 0) next[newParentKey] = mapped;
  }
  if (!changed) return false;
  for (const k of Object.keys(orderMap)) delete orderMap[k];
  Object.assign(orderMap, next);
  return true;
}
