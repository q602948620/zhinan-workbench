import { App, Modal, Notice } from "obsidian";
import type ZhinanWorkbenchPlugin from "../main";
import {
  ENABLE_LOCAL_DEMO_KEY,
  LOCAL_DEMO_LICENSE_KEY,
  verifyLicenseOnline,
} from "../services/license";

const PRO_HIGHLIGHTS: Array<{ icon: string; title: string; desc: string }> = [
  { icon: "📅", title: "全屏大挂历视图", desc: "像实体挂历一样按月展开，每天的笔记标题直接写在格子内一目了然" },
  { icon: "🗂️", title: "无代码拖拽项目看板", desc: "把任意文件夹秒变看板，拖拽卡片自动修改笔记 YAML 状态" },
  { icon: "📄", title: "全能 4 件套导出工坊", desc: "小红书 3:4 无水印卡片 + 公众号 8 套皮肤 + 精致 Word + 局部章节 PDF" },
  { icon: "✨", title: "1 秒整库换装魔法", desc: "一键同步切换高颜值首页皮肤、左侧彩虹文件夹图标与配色（支持恢复）" },
  { icon: "🤖", title: "WorkBuddy / AI 协作专栏", desc: "AI 改库自动备份与一键回滚、三层 Wiki 架构、审阅队列与上下文一键打包" },
  { icon: "☁️", title: "持续更新与云端新内容", desc: "插件长期维护迭代，定期新增功能、主题皮肤与精选场景模板，买断享 3 设备通用" },
];

export class ProUpgradeModal extends Modal {
  private plugin: ZhinanWorkbenchPlugin;
  private triggerFeature: string;
  private onActivated?: () => void;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin, triggerFeature = "", onActivated?: () => void) {
    super(app);
    this.plugin = plugin;
    this.triggerFeature = triggerFeature;
    this.onActivated = onActivated;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("zn-pro-upgrade-modal-shell");
    contentEl.addClass("zn-modal", "zn-pro-upgrade-modal");

    const hero = contentEl.createDiv({ cls: "zn-pro-hero" });
    hero.createDiv( { cls: "zn-pro-pill", text: "💎 指南工作台 Pro 专业版 · 一次买断 · 持续更新新增内容 · 3 设备通用" });
    hero.createEl("h2", {
      text: this.triggerFeature ? `解锁「${this.triggerFeature}」及全部 Pro 生产力` : "把毛坯房 Obsidian 升级为高颜值中文工作台",
    });
    hero.createEl("p", {
      cls: "zn-muted",
      text: "覆盖学生复习、职场办公、自媒体与 AI 协作全场景，不依赖 Dataview，100% 尊重本地纯 Markdown。本插件将持续更新优化，不断增加实用新功能与云端新内容！",
    });

    const grid = contentEl.createDiv({ cls: "zn-pro-feature-grid" });
    PRO_HIGHLIGHTS.forEach((item) => {
      const card = grid.createDiv({ cls: "zn-pro-feature-card" });
      card.createDiv({ cls: "zn-pro-feature-title", text: `${item.icon} ${item.title}` });
      card.createDiv({ cls: "zn-pro-feature-desc", text: item.desc });
    });

    const updateNote = contentEl.createDiv({ cls: "zn-pro-update-banner" });
    updateNote.setText(
      "🚀 长期更新承诺：本插件会持续优化体验并不断新增实用功能、高颜值主题与云端模板内容，后续更新无需重复付费！"
    );

    this.renderActivationBox(contentEl);
  }

  private renderActivationBox(contentEl: HTMLElement): void {
    const box = contentEl.createDiv({ cls: "zn-pro-activate-box" });
    box.createDiv( {
      cls: "zn-preview-title",
      text: "已有激活码？直接在此粘贴立即解锁（无需退出当前页面）：",
    });

    const row = box.createDiv({ cls: "zn-pro-input-row" });
    const input = row.createEl("input", {
      cls: "zn-input",
      attr: {
        type: "text",
        placeholder: ENABLE_LOCAL_DEMO_KEY
          ? `输入激活码（内测体验码：${LOCAL_DEMO_LICENSE_KEY}）`
          : "请输入 ZNWB-XXXX-XXXX-XXXX",
      },
      value: this.plugin.settings.licenseKey || "",
    });

    const activateBtn = row.createEl("button", { cls: "zn-btn zn-btn-primary", text: "立即激活" });
    activateBtn.addEventListener("click", () => { void (async () => {
      activateBtn.disabled = true;
      activateBtn.setText("校验中...");
      const res = await verifyLicenseOnline(this.plugin.settings, input.value, this.plugin.manifest.version);
      if (res.ok) {
        this.plugin.settings.licenseKey = input.value.trim().toUpperCase();
        this.plugin.settings.licensePlan = res.plan;
        this.plugin.settings.licenseVerifiedAt = Date.now();
        this.plugin.settings.licenseExpiry = res.expiresAt || "";
        this.plugin.settings.licenseMaxDevices = res.maxDevices ?? 3;
        this.plugin.settings.licenseUsedDevices = res.usedDevices ?? 1;
        await this.plugin.saveSettings();
        new Notice(res.message, 5000);
        this.plugin.refreshHomeViews();
        this.onActivated?.();
        this.close();
      } else {
        new Notice(res.message, 5500);
        activateBtn.disabled = false;
        activateBtn.setText("立即激活");
      }
    })(); });

    contentEl.createDiv({
      cls: "zn-muted zn-pro-support-line",
      text: "💬 购买、激活或换电脑解绑遇到问题？公众号「obsidian指南」 · 微信 q602948620（备注：指南工作台）· 邮箱 602948620@qq.com",
    });

    const footer = contentEl.createDiv({ cls: "zn-modal-footer" });
    const closeBtn = footer.createEl("button", { cls: "zn-btn zn-btn-ghost", text: "继续使用免费版" });
    closeBtn.addEventListener("click", () => this.close());

    const buyBtn = footer.createEl("button", { cls: "zn-btn zn-btn-pro", text: "💎 获取 Pro 永久买断激活码" });
    buyBtn.addEventListener("click", () => {
      window.open(this.plugin.settings.purchaseUrl || "https://afdian.com/a/obsidianzhinan", "_blank");
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
