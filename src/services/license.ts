import { Platform, requestUrl } from "obsidian";
import { CloudTemplatePack, ZhinanSettings } from "../types";

/**
 * 正式商用发布前请将此项改为 false，并部署 server/ 下的云端发码与校验后端！
 * 设为 true 时，可使用内置测试激活码 `ZNWB-DEMO-2026-PRO1` 在本地完整体验所有 Pro 功能。
 */
export const ENABLE_LOCAL_DEMO_KEY = false;
export const LOCAL_DEMO_LICENSE_KEY = "ZNWB-DEMO-2026-PRO1";
export const DEFAULT_LICENSE_SERVER_URL = "https://api.602948620.xyz";

const OFFLINE_GRACE_MS = 30 * 24 * 60 * 60 * 1000; // 30 天离线宽限期

export interface LicenseVerifyResult {
  ok: boolean;
  plan: "free" | "pro";
  message: string;
  expiresAt?: string;
  maxDevices?: number;
  usedDevices?: number;
}

export function ensureDeviceId(settings: ZhinanSettings): string {
  if (settings.deviceId && settings.deviceId.startsWith("ZN-")) {
    return settings.deviceId;
  }
  const plat = Platform.isMobile ? "MOB" : Platform.isMacOS ? "MAC" : Platform.isWin ? "WIN" : "DESK";
  const rand = Math.random().toString(36).substring(2, 10).toUpperCase();
  const ts = Date.now().toString(36).slice(-4).toUpperCase();
  const id = `ZN-${plat}-${rand}${ts}`;
  settings.deviceId = id;
  return id;
}

export function normalizeLicenseKey(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function isLicenseKeyFormatValid(key: string): boolean {
  return /^ZNWB-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalizeLicenseKey(key));
}

export function isProActive(settings: ZhinanSettings): boolean {
  if (settings.licensePlan !== "pro" || !settings.licenseKey) {
    return false;
  }
  if (settings.licenseExpiry) {
    const expTime = Date.parse(settings.licenseExpiry);
    if (!Number.isNaN(expTime) && Date.now() > expTime) {
      return false;
    }
  }
  if (ENABLE_LOCAL_DEMO_KEY && normalizeLicenseKey(settings.licenseKey) === LOCAL_DEMO_LICENSE_KEY) {
    return true;
  }
  if (settings.licenseVerifiedAt && Date.now() - settings.licenseVerifiedAt <= OFFLINE_GRACE_MS) {
    return true;
  }
  return Boolean(settings.licenseVerifiedAt);
}

export async function verifyLicenseOnline(
  settings: ZhinanSettings,
  inputKey: string,
  pluginVersion = "1.0.0"
): Promise<LicenseVerifyResult> {
  const key = normalizeLicenseKey(inputKey);
  if (!key) {
    return { ok: false, plan: "free", message: "请输入有效的 Pro 激活码。" };
  }

  if (!isLicenseKeyFormatValid(key)) {
    return {
      ok: false,
      plan: "free",
      message: "激活码格式不正确，标准格式为 ZNWB-XXXX-XXXX-XXXX。",
    };
  }

  // 本地演示体验模式（仅在开发/内测阶段启用）
  if (ENABLE_LOCAL_DEMO_KEY && key === LOCAL_DEMO_LICENSE_KEY) {
    return {
      ok: true,
      plan: "pro",
      message: "已进入 Pro 体验模式（内置演示激活码，正式发售前请在源码中关闭演示码并接入云端校验）。",
      expiresAt: "",
      maxDevices: 3,
      usedDevices: 1,
    };
  }

  const serverUrl = (settings.licenseServerUrl || DEFAULT_LICENSE_SERVER_URL).trim().replace(/\/+$/, "");
  if (!serverUrl) {
    return {
      ok: false,
      plan: "free",
      message: "尚未配置云端授权服务器地址。请先在设置中填写授权后端 URL，或使用内测体验码 ZNWB-DEMO-2026-PRO1 测试。",
    };
  }

  const deviceId = ensureDeviceId(settings);
  const platform = Platform.isMobile ? "mobile" : Platform.isMacOS ? "macos" : Platform.isWin ? "windows" : "linux";

  try {
    const res = await requestUrl({
      url: `${serverUrl}/api/license/verify`,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        licenseKey: key,
        deviceId,
        pluginVersion,
        platform,
      }),
      throw: false,
    });

    const data = res.json as {
      ok?: boolean;
      plan?: "free" | "pro";
      message?: string;
      expiresAt?: string;
      maxDevices?: number;
      usedDevices?: number;
    };

    if (res.status >= 200 && res.status < 300 && data?.ok) {
      return {
        ok: true,
        plan: data.plan || "pro",
        message: data.message || "Pro 激活成功！已解锁全部高级主题、卡片导出与云端模板。",
        expiresAt: data.expiresAt || "",
        maxDevices: data.maxDevices ?? 3,
        usedDevices: data.usedDevices ?? 1,
      };
    }

    return {
      ok: false,
      plan: "free",
      message: data?.message || `激活校验失败（HTTP ${res.status}），请检查激活码或设备数量上限。`,
    };
  } catch (err) {
    return {
      ok: false,
      plan: "free",
      message: `无法连接授权服务器：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

const SILENT_RECHECK_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export interface SilentRecheckResult {
  action: "keep" | "refresh" | "downgrade";
  message?: string;
  expiresAt?: string;
  maxDevices?: number;
  usedDevices?: number;
}

export async function recheckLicenseSilently(
  settings: ZhinanSettings,
  pluginVersion: string
): Promise<SilentRecheckResult> {
  if (!isProActive(settings)) return { action: "keep" };
  if (settings.licenseVerifiedAt && Date.now() - settings.licenseVerifiedAt < SILENT_RECHECK_INTERVAL_MS) {
    return { action: "keep" };
  }
  const key = normalizeLicenseKey(settings.licenseKey);
  const serverUrl = (settings.licenseServerUrl || DEFAULT_LICENSE_SERVER_URL).trim().replace(/\/+$/, "");
  if (!key || !serverUrl || (ENABLE_LOCAL_DEMO_KEY && key === LOCAL_DEMO_LICENSE_KEY)) return { action: "keep" };

  try {
    const res = await requestUrl({
      url: `${serverUrl}/api/license/verify`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ licenseKey: key, deviceId: ensureDeviceId(settings), pluginVersion }),
      throw: false,
    });
    const data = res.json as { ok?: boolean; message?: string; expiresAt?: string; maxDevices?: number; usedDevices?: number };
    if (res.status >= 200 && res.status < 300 && data?.ok) {
      return { action: "refresh", expiresAt: data.expiresAt || "", maxDevices: data.maxDevices ?? 3, usedDevices: data.usedDevices ?? 1 };
    }
    if (res.status === 403 || res.status === 404) {
      return { action: "downgrade", message: data?.message || "当前 Pro 激活码已失效或被作废，已自动恢复免费版。" };
    }
    return { action: "keep" };
  } catch {
    return { action: "keep" };
  }
}

export async function deactivateDeviceOnline(settings: ZhinanSettings): Promise<{ ok: boolean; message: string }> {
  const key = normalizeLicenseKey(settings.licenseKey);
  const serverUrl = (settings.licenseServerUrl || DEFAULT_LICENSE_SERVER_URL).trim().replace(/\/+$/, "");

  if (!key || (ENABLE_LOCAL_DEMO_KEY && key === LOCAL_DEMO_LICENSE_KEY) || !serverUrl) {
    return { ok: true, message: "已清除本机授权状态。" };
  }

  try {
    const res = await requestUrl({
      url: `${serverUrl}/api/license/deactivate`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        licenseKey: key,
        deviceId: ensureDeviceId(settings),
      }),
      throw: false,
    });
    const data = res.json as { ok?: boolean; message?: string };
    return {
      ok: res.status >= 200 && res.status < 300 && Boolean(data?.ok),
      message: data?.message || "已向服务器提交解绑请求并清除本地状态。",
    };
  } catch {
    return { ok: true, message: "网络不可达，已先行清除本地授权状态。" };
  }
}

export const BUILTIN_PRO_TEMPLATES: CloudTemplatePack[] = [
  {
    id: "pack-study-exam",
    name: "考研 / 考公高分复习库",
    badge: "学生党热推",
    description: "包含科目知识体系、错题本模板、每日复盘清单与艾宾浩斯复习表，开箱即用。",
    proOnly: true,
    recommendedTheme: "ocean-breeze",
    folders: ["00-收件箱", "10-每日打卡", "20-核心科目", "30-错题复盘", "90-模板库"],
    files: [
      {
        path: "90-模板库/错题复盘模板.md",
        content: `---
tags:
  - 错题本
  - 待复习
status: 未掌握
---

# 错题复盘：{{title}}

> [!warning] 原题与错误思路
> 在这里粘贴原题截图或题干，记录自己当时为什么选错。

> [!tip] 正确解法与底层考点
> 拆解核心公式、知识点或解题口诀。

## 复习打卡
- [ ] 第 1 天重做
- [ ] 第 3 天重做
- [ ] 第 7 天重做
`,
      },
      {
        path: "20-核心科目/学习总览.md",
        content: `---
tags:
  - 学习总览
---

# 核心科目复习进度

> [!info] 阶段目标
> 先打通基础框架，再通过错题本查漏补缺。

## 本周重点任务
- [ ] 整理英语高频错题与长难句 #重要
- [ ] 完成专业课第一章思维导图
- [ ] 复盘本周模拟测试得分
`,
      },
    ],
  },
  {
    id: "pack-reading-cards",
    name: "深度读书与卡片笔记库",
    badge: "书友必备",
    description: "内置书单卡片、书边批注笔记模板与主题阅读索引，告别“读完就忘”。",
    proOnly: true,
    recommendedTheme: "cream-study",
    folders: ["00-灵感速记", "10-正在阅读", "20-书摘卡片", "30-主题写作", "90-模板库"],
    files: [
      {
        path: "90-模板库/深度读书笔记模板.md",
        content: `---
tags:
  - 读书笔记
author: 
rating: ⭐⭐⭐⭐⭐
status: 在读
---

# 《书名》读书笔记

> [!quote] 一句话核心收获
> 用自己的话总结这本书最打动你的一点。

## 金句摘录与思考
- 原文摘录：
  - 我的联想：

## 行动清单（把书读薄、落地执行）
- [ ] 从本书中提炼 1 个本周就能用上的方法
`,
      },
    ],
  },
  {
    id: "pack-creator-studio",
    name: "公众号 / 小红书自媒体创作库",
    badge: "爆款创作者",
    description: "选题池、爆款拆解模板、公众号/小红书图文草稿结构，搭配卡片导出工坊一条龙出稿。",
    proOnly: true,
    recommendedTheme: "dark-glass",
    folders: ["00-爆款灵感池", "10-进行中草稿", "20-已发布归档", "30-读者痛点库", "90-模板库"],
    files: [
      {
        path: "90-模板库/爆款图文大纲模板.md",
        content: `---
tags:
  - 创作草稿
platform: 公众号 / 小红书
status: 构思中
---

# 备选标题：3分钟彻底解决……

> [!abstract] 核心痛点与情绪钩子
> 开头前 3 行直接点出读者最扎心的场景。

## 一、 为什么大家总是卡在这里？
写清楚真实痛点与误区。

## 二、 最省事的 3 步解决方案
1. 第一步：
2. 第二步：
3. 第三步：

> [!tip] 行动号召（CTA）
> 引导读者点赞、收藏或评论区交流。

## 发布前检查
- [ ] 导出小红书 3:4 封面与正文卡片
- [ ] 一键复制公众号富文本预览排版
`,
      },
    ],
  },
  {
    id: "pack-work-para",
    name: "职场 PARA 高效项目工作台",
    badge: "职场提效",
    description: "经典 PARA 四层目录 + 会议纪要与周报复盘模板，工作项目条理清晰。",
    proOnly: true,
    recommendedTheme: "forest-zen",
    folders: ["00-收件箱", "10-每日日记", "20-进行中项目", "30-职责领域", "40-参考资料", "50-历史归档", "90-模板库"],
    files: [
      {
        path: "90-模板库/高效会议纪要模板.md",
        content: `---
tags:
  - 会议纪要
participants: 
---

# 会议纪要：{{title}}

> [!info] 会议结论速览
> 1. 核心决议：
> 2. 风险与阻塞：

## 下一步行动项（Action Items）
- [ ] @负责人：明确交付物与截止日期 #重要
- [ ] 同步会议纪要给相关协作方
`,
      },
    ],
  },
];

export async function fetchCloudTemplates(settings: ZhinanSettings): Promise<{
  packs: CloudTemplatePack[];
  source: "cloud" | "builtin";
  error?: string;
}> {
  const serverUrl = (settings.licenseServerUrl || DEFAULT_LICENSE_SERVER_URL).trim().replace(/\/+$/, "");
  if (!serverUrl || !settings.licenseKey) {
    return { packs: BUILTIN_PRO_TEMPLATES, source: "builtin" };
  }

  try {
    const res = await requestUrl({
      url: `${serverUrl}/api/templates`,
      method: "GET",
      headers: {
        "X-License-Key": normalizeLicenseKey(settings.licenseKey),
        "X-Device-Id": ensureDeviceId(settings),
      },
      throw: false,
    });

    if (res.status >= 200 && res.status < 300) {
      const data = res.json as { ok?: boolean; templates?: CloudTemplatePack[] };
      if (data?.ok && Array.isArray(data.templates) && data.templates.length > 0) {
        return { packs: data.templates, source: "cloud" };
      }
    }
    return {
      packs: BUILTIN_PRO_TEMPLATES,
      source: "builtin",
      error: `云端模板拉取未就绪（HTTP ${res.status}），已自动展示内置精选包。`,
    };
  } catch (err) {
    return {
      packs: BUILTIN_PRO_TEMPLATES,
      source: "builtin",
      error: `暂无法连接云端模板服务，已展示本地内置精选包。`,
    };
  }
}
