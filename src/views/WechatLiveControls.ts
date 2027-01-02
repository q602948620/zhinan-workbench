import {
  WECHAT_COLOR_SWATCHES, WECHAT_FONT_OPTIONS, WECHAT_LAYOUT_OPTIONS, WechatFontSize, WechatStyleConfig,
} from "../services/wechatPresetTypes";

export interface LiveControlHooks {
  cfg: WechatStyleConfig;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onChange: () => void;
  onCopyTitle: () => void;
  onCopyBody: () => void;
  onOpenStudio: () => void;
}

export function renderWechatLiveControls(parent: HTMLElement, h: LiveControlHooks): void {
  const bar = parent.createDiv({ cls: "zn-wl-bar" });
  const layouts = bar.createDiv({ cls: "zn-wl-group" });
  for (const opt of WECHAT_LAYOUT_OPTIONS) {
    const b = layouts.createEl("button", { cls: `zn-wl-pill ${h.cfg.layout === opt.id ? "is-active" : ""}`, text: opt.name, attr: { title: opt.tip } });
    b.addEventListener("click", () => { h.cfg.layout = opt.id; h.onChange(); });
  }
  const actions = bar.createDiv({ cls: "zn-wl-group" });
  const styleBtn = actions.createEl("button", { cls: `zn-wl-pill ${h.drawerOpen ? "is-active" : ""}`, text: "⚙️", attr: { title: "展开/收起字号、字体与细节微调" } });
  styleBtn.addEventListener("click", h.onToggleDrawer);
  const titleBtn = actions.createEl("button", { cls: "zn-wl-title-btn", text: "复制标题", attr: { title: "复制纯净标题，直接粘贴到公众号标题栏" } });
  titleBtn.addEventListener("click", h.onCopyTitle);
  const copyBtn = actions.createEl("button", { cls: "zn-wl-copy-btn", text: "复制正文", attr: { title: "复制公众号排版正文（自动不含重复主标题）" } });
  copyBtn.addEventListener("click", h.onCopyBody);

  const sub = parent.createDiv({ cls: "zn-wl-subbar" });
  const dots = sub.createDiv({ cls: "zn-wl-dots" });
  for (const sw of WECHAT_COLOR_SWATCHES) {
    const d = dots.createEl("button", { cls: `zn-wl-dot ${h.cfg.primaryColor.toLowerCase() === sw.color ? "is-active" : ""}`, attr: { title: `主题色：${sw.name}` } });
    d.style.setProperty("--zn-dot-c", sw.color);
    d.addEventListener("click", () => { h.cfg.primaryColor = sw.color; h.onChange(); });
  }
  const moreBtn = sub.createEl("button", { cls: "zn-wl-link-btn", text: "🎨 卡片/Word", attr: { title: "导出小红书卡片、Word 或 PDF" } });
  moreBtn.addEventListener("click", h.onOpenStudio);

  if (!h.drawerOpen) return;
  const drawer = parent.createDiv({ cls: "zn-wl-drawer" });
  const rowS = drawer.createDiv({ cls: "zn-wl-row" });
  rowS.createSpan({ cls: "zn-wl-lbl", text: "字号" });
  const sg = rowS.createDiv({ cls: "zn-wl-group" });
  ([14, 15, 16, 17, 18] as WechatFontSize[]).forEach((sz) => {
    const b = sg.createEl("button", { cls: `zn-wl-pill ${h.cfg.fontSize === sz ? "is-active" : ""}`, text: `${sz}px` });
    b.addEventListener("click", () => { h.cfg.fontSize = sz; h.onChange(); });
  });
  const rowFont = drawer.createDiv({ cls: "zn-wl-row" });
  rowFont.createSpan({ cls: "zn-wl-lbl", text: "字体" });
  const fg = rowFont.createDiv({ cls: "zn-wl-group" });
  WECHAT_FONT_OPTIONS.forEach((f) => {
    const b = fg.createEl("button", { cls: `zn-wl-pill ${h.cfg.fontFamily === f.id ? "is-active" : ""}`, text: f.name });
    b.addEventListener("click", () => { h.cfg.fontFamily = f.id; h.onChange(); });
  });
  const rowF = drawer.createDiv({ cls: "zn-wl-checks" });
  const flags: Array<[keyof WechatStyleConfig, string]> = [
    ["hideFirstH1", "藏首行#标题"], ["firstLineIndent", "首行缩进"], ["justifyAlign", "两端对齐"],
    ["imagePlaceholder", "补图占位"], ["externalLinksAsFootnotes", "外链脚注"], ["macCodeDots", "Mac代码点"],
  ];
  for (const [k, lbl] of flags) {
    const lab = rowF.createEl("label", { cls: "zn-wl-chk" });
    const cb = lab.createEl("input", { attr: { type: "checkbox" } });
    cb.checked = Boolean(h.cfg[k]);
    lab.createSpan({ text: lbl });
    cb.addEventListener("change", () => { (h.cfg as unknown as Record<string, boolean>)[k] = cb.checked; h.onChange(); });
  }
}
