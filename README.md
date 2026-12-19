# Inkwell Studio（墨井工坊）

一个本地优先（Local-First）的长篇小说与文章写作工作室，支持中文/双语字数统计、设定集管理、大纲编排、文中批注与一键导出。

## 核心特性

- **自由写作与卡片跳写**：左侧自由新建写作片段，支持「写作卡片」独立排布写作/跳写顺序，不破坏故事目录结构。
- **设定集（Story Bible）**：分栏管理人物角色、地点场景、道具物品、世界观设定与剧情线索，支持自定义排序与本地图片上传预览（可直接复制 Markdown 图片语法 `![名称](...)`）。
- **大纲编排**：自动同步写作区文档，自由调整先后顺序、章节分组层次、梗概与状态（草稿 / 修改中 / 定稿）。
- **文中批注与按需检查**：在正文中用 `[[note: …]]` 插入高亮批注，左侧面板支持点击直达对应段落；右侧「检查提醒」可按需排查未入文设定、文中批注与空白片段。
- **跨天进度跟踪**：自动记录每日净增字数与近 7 天趋势（`data/inkwell.db`）。
- **纯净导出**：支持导出纯净 Markdown（自动剥离 `[[note: …]]` 与随手笔记）、含批注 Markdown 及完整 JSON 备份。

## 技术栈

- **前端**：React 19 + Vite + TypeScript + Tailwind CSS v4 + Lucide Icons
- **后端**：Express + Node.js 内置 `node:sqlite`（数据本地持久化于 `data/inkwell.db`，图片保存在 `data/uploads/`）

## 快速开始

```bash
pnpm install
pnpm dev
```

启动后访问：
- 本地：`http://localhost:5180`
- 局域网：`http://<你的局域网IP>:5180`

## 常用命令

```bash
pnpm typecheck     # TypeScript 类型检查
pnpm build         # 生产构建
pnpm check:novel   # 命令行核查设定集覆盖率与每日写作进度
```
