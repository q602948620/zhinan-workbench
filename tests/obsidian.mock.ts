export class TFile {
  path = "";
  basename = "";
}
export const Platform = { isMobile: false, isMacOS: false, isWin: true };
export function normalizePath(p: string): string {
  return p.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/|\/$/g, "");
}
export async function requestUrl(): Promise<never> {
  throw new Error("Mock requestUrl should not be invoked directly in unit tests");
}
export class TFolder {
  path = "";
  children: unknown[] = [];
}
export class ItemView {}
export class Notice {}
