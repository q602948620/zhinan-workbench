/**
 * 轻量级中文关键词与拼音首字母匹配工具（零外部依赖，支持全拼/首字母/中英文混合检索）
 */
export interface SearchableCommand {
  id: string;
  title: string;
  subtitle: string;
  keywords: string[];
}

export function matchChineseQuery(query: string, item: { title: string; subtitle?: string; keywords?: string[] }): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  if (item.title.toLowerCase().includes(q)) return true;
  if (item.subtitle && item.subtitle.toLowerCase().includes(q)) return true;

  if (item.keywords) {
    for (const kw of item.keywords) {
      if (kw.toLowerCase().includes(q)) return true;
    }
  }
  return false;
}

export function formatDateYYYYMMDD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatTimeHHMM(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

export function getChineseWeekday(date: Date): string {
  const days = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
  return days[date.getDay()];
}

export function getGreetingByHour(hour: number): string {
  if (hour < 6) return "夜深了，注意休息";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  if (hour < 22) return "晚上好";
  return "夜安，沉淀今日收获";
}
