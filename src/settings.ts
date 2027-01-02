import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type ZhinanWorkbenchPlugin from "./main";
import { HOME_THEMES, HomeThemeId } from "./types";
import {
  deactivateDeviceOnline,
  ENABLE_LOCAL_DEMO_KEY,
  ensureDeviceId,
  isProActive,
  LOCAL_DEMO_LICENSE_KEY,
  verifyLicenseOnline,
} from "./services/license";
import { cleanupWizardArtifacts } from "./services/wizardSafety";

export class ZhinanSettingTab extends PluginSettingTab {
  plugin: ZhinanWorkbenchPlugin;

  constructor(app: App, plugin: ZhinanWorkbenchPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("zn-settings-container");

    const proActive = isProActive(this.plugin.settings);
    const deviceId = ensureDeviceId(this.plugin.settings);

    // 顶部暖黄 GitHub Star 卡片
    const starBar = containerEl.createDiv({ cls: "zn-star-banner" });
    const starLeft = starBar.createDiv({ cls: "zn-star-left" });
    starLeft.createSpan({ cls: "zn-star-ico", text: "☆" });
    const starTxt = starLeft.createDiv();
    starTxt.createDiv({ cls: "zn-star-title", text: "喜欢指南工作台？" });
    starTxt.createDiv({ cls: "zn-star-desc", text: "在 GitHub 上点个 Star，可以帮更多 Obsidian 创作者发现它。" });
    const starBtn = starBar.createEl("button", { cls: "zn-star-btn", text: "Star on GitHub" });
    starBtn.addEventListener("click", () => {
      window.open("https://github.com/q602948620/zhinan-workbench", "_blank");
    });

    // 顶部品牌卡 + Pro 授权状态
    const banner = containerEl.createDiv({ cls: `zn-settings-banner ${proActive ? "is-pro" : ""}` });
    const bannerLeft = banner.createDiv();
    bannerLeft.createDiv({ cls: "zn-settings-title", text: "指南工作台 (Zhinan Workbench)" });
    bannerLeft.createEl("p", {
      text: proActive
        ? `✨ Pro 专业版已激活 · 已解锁全部首页皮肤、导出工坊、整库换装、AI 协作专栏与云端模板库`
        : `免费基础版使用中 · 已包含智能首页、挂历、全库待办、中文 / 菜单与公众号基础复制`,
    });
    bannerLeft.createEl("p", {
      cls: "zn-settings-update-note",
      text: `🚀 持续进化中（v${this.plugin.manifest.version}）：本插件会不断更新优化，持续新增实用功能、主题皮肤与云端模板内容，欢迎持续关注「obsidian指南」。`,
    });
    const statusBadge = banner.createDiv({
      cls: `zn-status-pill ${proActive ? "pro" : "free"}`,
      text: proActive ? "PRO 已激活" : "FREE 免费版",
    });
    void statusBadge;

    // ========== 一、Pro 专业版激活与云端配置 ==========
    new Setting(containerEl).setName("💎 Pro 专业版授权管理").setHeading();

    new Setting(containerEl)
      .setName("Pro 激活码（License Key）")
      .setDesc(
        ENABLE_LOCAL_DEMO_KEY
          ? `输入购买后获取的激活码（内测体验可输入演示码：${LOCAL_DEMO_LICENSE_KEY}）。本机设备码：${deviceId}`
          : `输入在公众号/店铺获取的 Pro 激活码（标准格式 ZNWB-XXXX-XXXX-XXXX）。本机设备码：${deviceId}`
      )
      .addText((text) =>
        text
          .setPlaceholder("ZNWB-XXXX-XXXX-XXXX")
          .setValue(this.plugin.settings.licenseKey)
          .onChange((value) => { void (async () => {
            this.plugin.settings.licenseKey = value.trim();
            await this.plugin.saveSettings();
          })(); })
      )
      .addButton((btn) =>
        btn
          .setButtonText(proActive ? "重新校验" : "立即激活 Pro")
          .setCta()
          .onClick(() => { void (async () => {
            btn.setDisabled(true);
            btn.setButtonText("校验中...");
            const res = await verifyLicenseOnline(
              this.plugin.settings,
              this.plugin.settings.licenseKey,
              this.plugin.manifest.version
            );
            if (res.ok) {
              this.plugin.settings.licensePlan = res.plan;
              this.plugin.settings.licenseVerifiedAt = Date.now();
              this.plugin.settings.licenseExpiry = res.expiresAt || "";
              this.plugin.settings.licenseMaxDevices = res.maxDevices ?? 3;
              this.plugin.settings.licenseUsedDevices = res.usedDevices ?? 1;
              await this.plugin.saveSettings();
              new Notice(res.message, 5000);
              this.plugin.refreshHomeViews();
              this.display();
            } else {
              new Notice(res.message, 6000);
              btn.setDisabled(false);
              btn.setButtonText("立即激活 Pro");
            }
          })(); })
      );

    if (proActive) {
      new Setting(containerEl)
        .setName("当前授权状态与设备解绑")
        .setDesc(
          `授权版本：Pro 专业版 | 绑定设备：${this.plugin.settings.licenseUsedDevices || 1}/${
            this.plugin.settings.licenseMaxDevices || 3
          }${this.plugin.settings.licenseExpiry ? ` | 有效期至：${this.plugin.settings.licenseExpiry}` : " | 永久买断授权"}`
        )
        .addButton((btn) =>
          btn
            .setButtonText("解绑当前设备 / 退出 Pro")
            .setWarning()
            .onClick(() => { void (async () => {
              const res = await deactivateDeviceOnline(this.plugin.settings);
              this.plugin.settings.licensePlan = "free";
              this.plugin.settings.licenseVerifiedAt = 0;
              await this.plugin.saveSettings();
              new Notice(res.message);
              this.plugin.refreshHomeViews();
              this.display();
            })(); })
        );
    } else {
      const promo = containerEl.createDiv({ cls: "zn-promo-card" });
      const promoTop = promo.createDiv({ cls: "zn-promo-row" });
      promoTop.createSpan({ cls: "zn-promo-badge", text: "🔥 早鸟限时特惠" });
      promoTop.createSpan({ cls: "zn-promo-top-sub", text: "原价 ¥199 · 含以后永久更新服务" });

      const promoMid = promo.createDiv({ cls: "zn-promo-mid" });
      const midLeft = promoMid.createDiv();
      midLeft.createDiv({ cls: "zn-promo-title", text: "指南工作台 Pro 终身买断" });
      midLeft.createDiv({
        cls: "zn-promo-desc",
        text: "早鸟特惠期间直降 ¥120，一次开通享多端通用与多设备支持（电脑/手机皆可）及永久功能更新，支持支付宝与微信扫码开通。",
      });
      const priceBox = promoMid.createDiv({ cls: "zn-promo-price" });
      priceBox.createSpan({ cls: "zn-promo-now", text: "¥79" });
      priceBox.createSpan({ cls: "zn-promo-old", text: "¥199" });

      const promoFoot = promo.createDiv({ cls: "zn-promo-foot" });
      promoFoot.createSpan({ cls: "zn-promo-note", text: "⚡ 直降 ¥120 · 一次开通终身有效 · 含以后永久更新服务" });
      const goBtn = promoFoot.createEl("button", { cls: "zn-promo-cta", text: "🚀 去开通 →" });
      goBtn.addEventListener("click", () => {
        const raw = this.plugin.settings.purchaseUrl;
        const url = raw && !raw.includes("afdian.com") ? raw : "https://602948620.xyz";
        window.open(url, "_blank");
      });
    }

    // ========== 二、智能首页与视觉风格 ==========
    new Setting(containerEl).setName("🏠 智能首页与视觉美化").setHeading();

    new Setting(containerEl)
      .setName("启动 Obsidian 时自动打开指南智能首页")
      .setDesc("每次打开知识库直接看到今日日历、待办与最近笔记，一目了然。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.openHomeOnStartup).onChange((value) => { void (async () => {
          this.plugin.settings.openHomeOnStartup = value;
          await this.plugin.saveSettings();
        })(); })
      );

    new Setting(containerEl)
      .setName("首页主题皮肤")
      .setDesc("免费版含 2 套高颜值皮肤，Pro 版解锁奶油书房、暗黑毛玻璃、森林禅意与自定义壁纸。")
      .addDropdown((dd) => {
        HOME_THEMES.forEach((t) => {
          const suffix = t.proOnly && !proActive ? " [Pro]" : "";
          dd.addOption(t.id, `${t.name}${suffix} - ${t.description}`);
        });
        dd.setValue(this.plugin.settings.homeTheme);
        dd.onChange((value) => { void (async () => {
          const chosen = HOME_THEMES.find((t) => t.id === value);
          if (chosen?.proOnly && !proActive) {
            new Notice("该皮肤为 Pro 专业版专属，激活 Pro 后即可一键切换！");
            dd.setValue(this.plugin.settings.homeTheme);
            return;
          }
          this.plugin.settings.homeTheme = value as HomeThemeId;
          await this.plugin.saveSettings();
          this.plugin.refreshHomeViews();
        })(); });
      });

    new Setting(containerEl)
      .setName("自定义壁纸图片 URL（Pro「自定义壁纸毛玻璃」主题）")
      .setDesc("填入高清图片链接，在「自定义壁纸毛玻璃」主题下自动应用为顶部视觉背景。")
      .addText((text) =>
        text
          .setPlaceholder("https://images.unsplash.com/...")
          .setValue(this.plugin.settings.customWallpaperUrl)
          .onChange((value) => { void (async () => {
            this.plugin.settings.customWallpaperUrl = value.trim();
            await this.plugin.saveSettings();
            this.plugin.refreshHomeViews();
          })(); })
      );

    new Setting(containerEl)
      .setName("首页问候称呼")
      .setDesc("显示在智能首页顶部的专属问候语中，例如“上午好，小宅”。")
      .addText((text) =>
        text
          .setPlaceholder("探索者")
          .setValue(this.plugin.settings.userGreetingName)
          .onChange((value) => { void (async () => {
            this.plugin.settings.userGreetingName = value.trim() || "探索者";
            await this.plugin.saveSettings();
            this.plugin.refreshHomeViews();
          })(); })
      );

    new Setting(containerEl)
      .setName("每日日记存放文件夹")
      .setDesc("点击首页「新建今日日记」或极速闪念写入日记时使用的目录。")
      .addText((text) =>
        text
          .setPlaceholder("10-每日日记")
          .setValue(this.plugin.settings.dailyNotesFolder)
          .onChange((value) => { void (async () => {
            this.plugin.settings.dailyNotesFolder = value.trim() || "10-每日日记";
            await this.plugin.saveSettings();
          })(); })
      );

    new Setting(containerEl)
      .setName("极速闪念收件箱文件路径")
      .setDesc("像 flomo 一样随手记录的灵感会自动追加到该笔记。")
      .addText((text) =>
        text
          .setPlaceholder("00-收件箱/闪念记录.md")
          .setValue(this.plugin.settings.inboxFilePath)
          .onChange((value) => { void (async () => {
            this.plugin.settings.inboxFilePath = value.trim() || "00-收件箱/闪念记录.md";
            await this.plugin.saveSettings();
          })(); })
      );

    new Setting(containerEl)
      .setName("卡片墙（Gallery）默认展示目录（Pro）")
      .setDesc("留空则展示全库最新笔记；也可指定如 20-项目与目标 或 30-知识卡片。")
      .addText((text) =>
        text
          .setPlaceholder("留空代表全库")
          .setValue(this.plugin.settings.galleryFolder)
          .onChange((value) => { void (async () => {
            this.plugin.settings.galleryFolder = value.trim();
            await this.plugin.saveSettings();
            this.plugin.refreshHomeViews();
          })(); })
      );

    // 模块开关
    new Setting(containerEl).setName("首页显示模块开关").setHeading();
    const widgetDefs: Array<[keyof typeof this.plugin.settings.showWidgets, string, string]> = [
      ["tasks", "全库待办任务中心", "自动穿透普通笔记与 Callout 提示框扫描待办，支持首页直接勾选"],
      ["calendar", "笔记挂历（月历视图）", "按日期清晰呈现每天创建的笔记，修改文件名也不会丢失"],
      ["recent", "最近编辑记录", "快速续写最近打开和修改的笔记"],
      ["pinned", "置顶常用笔记", "固定你的核心入口文档，一键直达"],
      ["heatmap", "年度创作热力图 [Pro]", "GitHub 风格活跃度热力图，持续记录更有成就感"],
      ["gallery", "高颜值卡片墙 [Pro]", "像 Apple Notes / Notion 画廊一样浏览笔记摘要卡片"],
    ];

    widgetDefs.forEach(([key, name, desc]) => {
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addToggle((toggle) =>
          toggle.setValue(this.plugin.settings.showWidgets[key]).onChange((val) => { void (async () => {
            this.plugin.settings.showWidgets[key] = val;
            await this.plugin.saveSettings();
            this.plugin.refreshHomeViews();
          })(); })
        );
    });

    // ========== 三、侧边栏图标美化与零语法写作 ==========
    new Setting(containerEl).setName("✍️ 侧边栏美化与零语法中文写作").setHeading();

    new Setting(containerEl)
      .setName("启用左侧文件/文件夹图标与彩虹配色")
      .setDesc("右键左侧任意文件夹或笔记，选择「设置图标与颜色（指南工作台）」即可个性化装扮，不改动原文件。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enableFileStyles !== false).onChange((value) => { void (async () => {
          this.plugin.settings.enableFileStyles = value;
          await this.plugin.saveSettings();
          this.plugin.refreshFileExplorerStyles();
        })(); })
      );

    const styledCount = Object.keys(this.plugin.settings.itemStyles || {}).length;
    if (styledCount > 0) {
      new Setting(containerEl)
        .setName("清空全部自定义图标与颜色")
        .setDesc(`当前已美化 ${styledCount} 个文件/文件夹。`)
        .addButton((btn) =>
          btn
            .setButtonText("全部恢复默认")
            .setWarning()
            .onClick(() => { void (async () => {
              this.plugin.settings.itemStyles = {};
              await this.plugin.saveSettings();
              this.plugin.refreshFileExplorerStyles();
              new Notice("已清除全部侧边栏自定义图标与颜色。");
              this.display();
            })(); })
        );
    }

    new Setting(containerEl)
      .setName("启用左侧文件夹与笔记自由拖动排序（免费功能）")
      .setDesc("同级拖动时：拖在左半边（蓝色横线）= 自由上下排序；拖到文件夹右半边（亮起「📥 迁入」徽标）= 迁入该文件夹，全程绝不自动展开干扰！也支持右键置顶/上移/下移。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enableCustomSort !== false).onChange((value) => { void (async () => {
          this.plugin.settings.enableCustomSort = value;
          await this.plugin.saveSettings();
          this.plugin.refreshFileExplorerStyles();
        })(); })
      );

    const sortedDirCount = Object.keys(this.plugin.settings.customSortOrder || {}).length;
    if (sortedDirCount > 0) {
      new Setting(containerEl)
        .setName("恢复全部目录默认排序")
        .setDesc(`当前已自定义排序 ${sortedDirCount} 个目录层级，点击可一键恢复 Obsidian 默认排序。`)
        .addButton((btn) =>
          btn
            .setButtonText("全部恢复默认排序")
            .setWarning()
            .onClick(() => { void (async () => {
              this.plugin.settings.customSortOrder = {};
              await this.plugin.saveSettings();
              this.plugin.refreshFileExplorerStyles();
              new Notice("已恢复全部目录的默认排序。");
              this.display();
            })(); })
        );
    }

    new Setting(containerEl)
      .setName("启用全中文 `/` 斜杠快捷菜单")
      .setDesc("在编辑区输入 `/` 呼出中文命令菜单，支持拼音首字母过滤（如 `/ts` 提示框、`/bg` 表格、`/db` 待办）。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enableSlashMenu).onChange((value) => { void (async () => {
          this.plugin.settings.enableSlashMenu = value;
          await this.plugin.saveSettings();
        })(); })
      );

    new Setting(containerEl)
      .setName("启用编辑格式工具栏（含撤回/重做）")
      .setDesc("提供类似飞书/Word 的快捷格式栏，支持一键撤回、重做、加粗、高亮、转待办、插提示框与双链。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enableFloatingToolbar).onChange((value) => { void (async () => {
          this.plugin.settings.enableFloatingToolbar = value;
          await this.plugin.saveSettings();
          this.plugin.refreshFileExplorerStyles();
        })(); })
      );

    new Setting(containerEl)
      .setName("固定格式工具栏在编辑区顶部")
      .setDesc("默认开启：工具栏始终固定停靠在当前笔记编辑区上方；关闭后改为仅在划选文字时浮动弹出（也可点工具栏最右侧 📌 随时切换）。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.pinFloatingToolbar !== false).onChange((value) => { void (async () => {
          this.plugin.settings.pinFloatingToolbar = value;
          await this.plugin.saveSettings();
          this.plugin.refreshFileExplorerStyles();
        })(); })
      );

    new Setting(containerEl)
      .setName("启用图片无极缩放看图灯箱（免费功能）")
      .setDesc("点击笔记或画廊中的任意图片即可全屏放大，支持滚轮缩放、拖拽平移、旋转翻转、多图切换、一键复制原图与手机双指捏合。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enableImageViewer !== false).onChange((value) => { void (async () => {
          this.plugin.settings.enableImageViewer = value;
          await this.plugin.saveSettings();
          this.plugin.refreshFileExplorerStyles();
        })(); })
      );

    // ========== 四、公众号与小红书卡片导出工坊 ==========
    new Setting(containerEl).setName("🎨 多端导出工坊设置").setHeading();

    new Setting(containerEl)
      .setName("卡片底部作者/公众号署名（Pro 自定义名片）")
      .setDesc("导出小红书 3:4 卡片时显示在底部的个人品牌名称。")
      .addText((text) =>
        text
          .setPlaceholder("obsidian指南")
          .setValue(this.plugin.settings.exportAuthorName)
          .onChange((value) => { void (async () => {
            this.plugin.settings.exportAuthorName = value.trim() || "obsidian指南";
            await this.plugin.saveSettings();
          })(); })
      );

    new Setting(containerEl)
      .setName("卡片底部副标题 / Slogan（Pro）")
      .setDesc("展示在作者名下方的一句话简介。")
      .addText((text) =>
        text
          .setPlaceholder("用 Obsidian 打造个人知识库")
          .setValue(this.plugin.settings.exportAuthorSubtitle)
          .onChange((value) => { void (async () => {
            this.plugin.settings.exportAuthorSubtitle = value.trim();
            await this.plugin.saveSettings();
          })(); })
      );

    new Setting(containerEl)
      .setName("导出图片卡片在仓库中的保存目录")
      .setDesc("点击「保存到知识库」时自动输出到该目录，电脑和手机端都方便直接保存发小红书。")
      .addText((text) =>
        text
          .setPlaceholder("99-导出卡片")
          .setValue(this.plugin.settings.exportCardFolder)
          .onChange((value) => { void (async () => {
            this.plugin.settings.exportCardFolder = value.trim() || "99-导出卡片";
            await this.plugin.saveSettings();
          })(); })
      );

    new Setting(containerEl)
      .setName("去除导出卡片角标水印 [Pro]")
      .setDesc("免费版卡片右下角带有轻量「由 指南工作台 生成」小字；Pro 版可开启纯净无水印模式。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.removeWatermark && proActive).onChange((value) => { void (async () => {
          if (value && !proActive) {
            new Notice("去水印为 Pro 专业版功能，激活 Pro 后即可开启。");
            toggle.setValue(false);
            return;
          }
          this.plugin.settings.removeWatermark = value;
          await this.plugin.saveSettings();
        })(); })
      );

    // 重新打开新手向导与安全后悔药
    new Setting(containerEl).setName("🚀 开箱向导与目录安全管理").setHeading();

    new Setting(containerEl)
      .setName("场景模板统一收纳父目录")
      .setDesc("独立收纳模式与云端模板包会统一放到该文件夹下，根目录最多只多 1 个文件夹。")
      .addText((text) =>
        text
          .setPlaceholder("指南工作台空间")
          .setValue(this.plugin.settings.templateInstallRoot || "指南工作台空间")
          .onChange((value) => { void (async () => {
            this.plugin.settings.templateInstallRoot = value.trim();
            await this.plugin.saveSettings();
          })(); })
      );

    new Setting(containerEl)
      .setName("重新运行「开箱场景向导」")
      .setDesc("老库默认零侵入模式，仅切换场景不建目录；也可按需在独立父目录中试玩。")
      .addButton((btn) =>
        btn.setButtonText("打开向导").onClick(() => {
          this.plugin.openOnboardingWizard();
        })
      );

    const trackedCount =
      (this.plugin.settings.wizardArtifacts?.folders?.length || 0) +
      (this.plugin.settings.wizardArtifacts?.files?.length || 0);
    new Setting(containerEl)
      .setName("一键撤销 / 清理未修改的示例目录与文件")
      .setDesc(
        trackedCount > 0
          ? `当前已跟踪 ${trackedCount} 条由向导创建的记录。仅清理未改动的示例笔记与空目录，你编辑过的内容绝对保留。`
          : "当前没有可清理的向导示例记录。"
      )
      .addButton((btn) =>
        btn
          .setButtonText("安全清理示例")
          .setWarning()
          .onClick(() => { void (async () => {
            const res = await cleanupWizardArtifacts(this.app, this.plugin.settings.wizardArtifacts);
            await this.plugin.saveSettings();
            new Notice(
              `安全清理完成：移除 ${res.deletedFiles.length} 个未改动示例、${res.deletedFolders.length} 个空目录（保留 ${res.keptModifiedFiles.length} 个你修改过的文件）。`,
              5500
            );
            this.plugin.refreshHomeViews();
            this.display();
          })(); })
      );

    // ========== 六、联系作者、公众号与售后支持 ==========
    new Setting(containerEl).setName("💬 联系作者、公众号与售后支持").setHeading();

    const copyText = (val: string, label: string) => {
      void navigator.clipboard.writeText(val).then(() => new Notice(`已复制${label}：${val}`));
    };

    new Setting(containerEl)
      .setName("微信公众号：obsidian指南")
      .setDesc("微信搜索关注「obsidian指南」，获取完整中文图文教程、持续更新动态与精选模板。")
      .addButton((btn) => btn.setButtonText("复制公众号名").onClick(() => copyText("obsidian指南", "公众号名")));

    new Setting(containerEl)
      .setName("有问题或更多功能定制：微信 q602948620")
      .setDesc("使用中遇到任何问题，或需要专属功能定制开发，欢迎添加微信联系（备注：指南工作台）。")
      .addButton((btn) => btn.setButtonText("复制微信号").onClick(() => copyText("q602948620", "微信号")));

    new Setting(containerEl)
      .setName("联系邮箱：602948620@qq.com")
      .setDesc("也可通过邮件或 GitHub Issues 提交 Bug 反馈与合作交流。")
      .addButton((btn) => btn.setButtonText("复制邮箱").onClick(() => copyText("602948620@qq.com", "邮箱")))
      .addButton((btn) =>
        btn.setButtonText("GitHub 反馈").onClick(() => {
          window.open("https://github.com/q602948620/zhinan-workbench/issues", "_blank");
        })
      );
  }
}
