import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
const version = manifest.version || "1.0.0";

const releaseRoot = path.join(root, "release");
const outDir = path.join(releaseRoot, "zhinan-workbench");
fs.mkdirSync(outDir, { recursive: true });

for (const file of ["main.js", "manifest.json", "styles.css"]) {
  const src = path.join(root, file);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing build artifact: ${file}. Run npm run build first.`);
  }
  fs.copyFileSync(src, path.join(outDir, file));
}

const guideText = `【指南工作台 v${version} · 30 秒离线安装说明（免翻墙）】

1. 解压本压缩包，得到「zhinan-workbench」整个文件夹（内含 main.js、manifest.json、styles.css）。
2. 打开你电脑上的 Obsidian 知识库文件夹，进入隐藏目录：.obsidian/plugins/（如没有 plugins 文件夹请手动新建）。
3. 将整个「zhinan-workbench」文件夹粘贴进 .obsidian/plugins/ 里。
4. 回到 Obsidian → 设置 (Settings) → 第三方插件 (Community plugins) → 刷新列表 → 打开「指南工作台」开关即可使用！
`;
fs.writeFileSync(path.join(releaseRoot, "国内读者30秒安装说明.txt"), guideText, "utf8");

const zipPath = path.join(releaseRoot, `zhinan-workbench-v${version}.zip`);
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

try {
  if (process.platform === "win32") {
    execSync(
      `powershell -NoProfile -Command "Compress-Archive -Path '${outDir}' -DestinationPath '${zipPath}' -Force"`,
      { stdio: "inherit" }
    );
  } else {
    execSync(`cd "${releaseRoot}" && zip -r "${zipPath}" zhinan-workbench`, { stdio: "inherit" });
  }
  const zipKb = (fs.statSync(zipPath).size / 1024).toFixed(2);
  console.log(`✅ 打包完成：${zipPath} (${zipKb} KB)`);
} catch {
  console.log(`⚠️ 已生成插件目录 ${outDir}，但未能自动调用系统压缩命令，请手动压缩该目录。`);
}
