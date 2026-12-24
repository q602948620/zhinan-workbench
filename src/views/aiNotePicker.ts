import { TFile } from "obsidian";

export interface NotePickerOptions {
  allFiles: TFile[];
  selectedPaths: Set<string>;
  defaultHint: string;
}

export function renderTargetNotePicker(parent: HTMLElement, opts: NotePickerOptions): void {
  const { allFiles, selectedPaths } = opts;
  const folders = Array.from(
    new Set(allFiles.map((f) => (f.parent?.path && f.parent.path !== "/" ? f.parent.path : "根目录")))
  ).sort();

  const wrap = parent.createDiv({ cls: "zn-picker-wrap" });
  const toolbar = wrap.createDiv({ cls: "zn-picker-toolbar" });

  // 1. 全库关键词搜索框
  const searchBox = toolbar.createDiv({ cls: "zn-picker-search-box" });
  const searchInput = searchBox.createEl("input", {
    cls: "zn-input zn-picker-input",
    attr: { type: "text", placeholder: "🔍 搜索全库任意笔记标题或路径，点击加入目标……" },
  });
  const dropdown = searchBox.createDiv({ cls: "zn-picker-dropdown" });
  dropdown.hide();

  // 2. 按目录一键导入最新 5 篇
  const folderSel = toolbar.createEl("select", { cls: "zn-select zn-picker-folder" });
  folderSel.createEl("option", { value: "", text: "📁 按目录批量选入..." });
  folders.forEach((f) => folderSel.createEl("option", { value: f, text: `📁 ${f}` }));

  const recentBtn = toolbar.createEl("button", { cls: "zn-btn zn-btn-secondary zn-btn-sm", text: "⚡ 最近 3 篇" });
  const clearBtn = toolbar.createEl("button", { cls: "zn-btn zn-btn-ghost zn-btn-sm", text: "清空" });

  const pillsHeader = wrap.createDiv({ cls: "zn-muted-small zn-picker-status" });
  const pillsWrap = wrap.createDiv({ cls: "zn-selected-pills" });

  const renderPills = () => {
    pillsWrap.empty();
    pillsHeader.setText(
      selectedPaths.size > 0
        ? `已精准选定 ${selectedPaths.size} 篇目标笔记（复制指令时会自动填入它们的完整路径）：`
        : opts.defaultHint
    );
    Array.from(selectedPaths).forEach((p) => {
      const f = allFiles.find((x) => x.path === p);
      const pill = pillsWrap.createSpan({ cls: "zn-selected-pill", attr: { title: p } });
      pill.createSpan({ cls: "zn-selected-pill-text", text: `📄 ${f ? f.basename : p}` });
      const rm = pill.createSpan({ cls: "zn-selected-pill-rm", text: "✕" });
      rm.addEventListener("click", () => { selectedPaths.delete(p); renderPills(); });
    });
  };

  searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    dropdown.empty();
    if (!q) { dropdown.hide(); return; }
    const hits = allFiles
      .filter((f) => !selectedPaths.has(f.path) && (f.basename.toLowerCase().includes(q) || f.path.toLowerCase().includes(q)))
      .slice(0, 8);
    dropdown.show();
    if (hits.length === 0) {
      dropdown.createDiv({ cls: "zn-search-empty", text: `未找到未选中的「${searchInput.value}」` });
      return;
    }
    hits.forEach((f) => {
      const row = dropdown.createDiv({ cls: "zn-search-row" });
      row.createSpan({ cls: "zn-search-title", text: `📄 ${f.basename}` });
      row.createSpan({ cls: "zn-search-path", text: f.parent?.path && f.parent.path !== "/" ? f.parent.path : "根目录" });
      row.addEventListener("click", () => {
        selectedPaths.add(f.path);
        searchInput.value = "";
        dropdown.hide();
        renderPills();
      });
    });
  });

  folderSel.addEventListener("change", () => {
    if (!folderSel.value) return;
    const inDir = allFiles.filter((f) => (f.parent?.path && f.parent.path !== "/" ? f.parent.path : "根目录") === folderSel.value);
    inDir.slice(0, 5).forEach((f) => selectedPaths.add(f.path));
    folderSel.value = "";
    renderPills();
  });

  recentBtn.addEventListener("click", () => {
    allFiles.slice(0, 3).forEach((f) => selectedPaths.add(f.path));
    renderPills();
  });

  clearBtn.addEventListener("click", () => {
    selectedPaths.clear();
    renderPills();
  });

  renderPills();
}
