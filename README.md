# Zhinan Workbench (指南工作台)

An all-in-one, lightweight (~240 KB), Chinese-friendly productivity workbench for Obsidian — works seamlessly on Desktop & Mobile without requiring Dataview or altering your plain Markdown files.

**指南工作台** 是专为中文 Obsidian 用户打造的轻量级（仅约 240 KB）开箱精装工作台，兼容桌面端与移动端，零 Dataview 依赖，100% 尊重本地标准 Markdown 文件。

---

## ✨ Core Features / 核心功能

1. **Smart Home Dashboard (现代化中文智能首页)**
   - 4×2 Bento quick-launch dock, vault search, flomo-style Quick Capture, recent & pinned notes.
   - Vault-wide Task Center (scans tasks even inside nested Callouts `> - [ ]` and toggles directly back to source files).
   - Rename-safe Calendar (reads YAML date, filename date, and creation time).
2. **Big Wall Calendar & No-Code Kanban (全屏大挂历 & 无代码拖拽看板)**
   - Full-month wall calendar displaying daily note titles inside date cells.
   - Drag-and-drop Kanban board that cleanly updates standard YAML `status` frontmatter.
3. **Zero-Syntax Chinese Editing & Sidebar Power Tools (零语法中文写作 & 侧边栏效率工具)**
   - Chinese + Pinyin initials `/` Slash Menu, selection Floating Toolbar, visual nested Callout builder.
   - **Left-Sort / Right-Move Drag Reordering (独创「左排右迁」自由拖动排序)**: Drag along the left half to reorder folders & notes cleanly with green `↑/↓ 移动` badges (zero accidental auto-expand!); slide to the right half of any folder to move items inside with an `📥 迁入` badge. Also supports right-click Pin / Move Up / Move Down.
   - Right-click any folder/note to customize Emoji icon, text color, and rainbow tint; plus 1-Click Vault Makeover.
4. **4-in-1 Multi-Platform Export Studio (多端导出工坊)**
   - WeChat Official Account / Feishu / Zhihu inline-styled rich text copy (no official WeChat API required).
   - Xiaohongshu 3:4 / 1:1 / long auto-paginated crisp PNG cards (pure offline Canvas).
   - Editable Word (`.doc`) & print-grade PDF export with chapter-level partial selection.
5. **AI Collaboration Hub (🤖 AI 协作专栏 · WorkBuddy / Agent Guard)**
   - Vault baseline snapshots, line-by-line diff review, YAML health alert & 1-click single-file rollback.
   - Karpathy 3-layer LLM Wiki (`Raw / Wiki / Schema`) setup, prompt launcher, review queue & token-saving context bundler.

---

## 💎 Free vs. Optional Pro Tier (免费版与可选付费披露)

This plugin uses the **Optional Payments** model. All core features work **100% free, offline, and without any account or login**:
- **Free (完全免费)**: Smart Home Dashboard (2 themes & compact 5×2 launcher), Vault Task Center, Rename-safe Calendar, Quick Capture, Chinese `/` Slash Menu, Pinned/Floating Word-style Formatting Toolbar (Undo/Redo, H1–H3 heading menu & quick formatting), Right-Sidebar WeChat Live Formatter (Classic/Grace/Simple layouts, 8 colors, 4 fonts, 14–18px, split Copy Title / Copy Body & 1-click Copy Original Image), 4 Callout styles, Folder/Note Custom Drag-and-Drop Sorting (Left-Sort / Right-Move), Vault 1-Click Cleaner (orphan attachments with YAML/Canvas/HTML shield, empty notes & empty folders via trash), Vault Image Gallery & Zoom Lightbox (browse images by note folder, wheel/pinch zoom, pan, rotate & copy), Folder/Note Emoji icons & basic colors, WeChat/Feishu rich-text export (2 themes), Xiaohongshu card export (2 themes), AI change monitoring & Karpathy 3-layer Wiki setup, Safe Onboarding Wizard.
- **Optional Pro License (可选买断 Pro)**: Unlocks 6 Home themes & 1-Click Vault Makeover, full Big Wall Calendar & drag-and-drop Kanban editing, Word/PDF chapter export, 8 WeChat & 8 watermark-free card themes with custom author badge, nested Callouts, AI 1-click rollback & `_ai_context.md` export, SHA-256 Duplicate Attachment Dedup (with auto-link rewrite) & Broken Links / Top-20 Large Files Inspector, and cloud scene template packs (multi-platform & multi-device support).

---

## 🔒 Privacy & Network Usage Disclosure (隐私与联网说明)

- **Zero Telemetry / 零隐私采集**: The plugin does **not** collect analytics, telemetry, or read/upload any of your notes to external servers.
- **Offline by Default / 默认纯离线**: Free users trigger **zero** network requests.
- **When Network Requests Occur**: Only when a user explicitly enters a Pro license key and clicks "Activate" (plus a periodic 7-day offline-tolerant check for active Pro keys) or opens the Cloud Template Store does the plugin send `licenseKey`, an anonymous random `deviceId`, and `pluginVersion` to `https://api.602948620.xyz` via Obsidian's built-in `requestUrl`.

---

## 🚀 Installation / 安装方式

### Option 1: Obsidian Community Plugins (官方商店)
Search for **Zhinan Workbench (指南工作台)** in Settings → Community plugins.

### Option 2: Domestic Offline ZIP (国内免翻墙直连包)
1. Download and unzip `zhinan-workbench-v1.0.0.zip`.
2. Copy the `zhinan-workbench` folder into `<YourVault>/.obsidian/plugins/`.
3. Enable **指南工作台** in Settings → Community plugins.

---

## 🛠️ Build from Source & Continuous Updates / 源码构建与持续更新

```bash
npm install
npm run build
npm test
```

- **Continuous Updates / 持续更新**: This plugin is actively maintained with ongoing usability improvements, new themes, and cloud template packs.
- **Support & Optional Pro / 支持作者与 Pro 获取**: [https://602948620.xyz](https://602948620.xyz)

---

## 💬 Contact, Tutorials & Support / 公众号教程与联系作者

- **WeChat Official Account / 微信公众号**：**`obsidian指南`**（扫码关注获取中文使用教程、功能更新通知与精选模板）
- **Author WeChat / 作者微信**：`q602948620`（添加请备注：`指南工作台`）
- **Email / 联系邮箱**：`602948620@qq.com`
- **Issue Feedback / 问题反馈**：[GitHub Issues](https://github.com/q602948620/zhinan-workbench/issues)

![obsidian指南 公众号二维码](https://raw.githubusercontent.com/q602948620/zhinan-workbench/main/assets/wechat-oa-qr.png)
