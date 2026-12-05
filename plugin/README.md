# 每日沙特电商巡店 · 记录插件（Muse Space）

这是巡店自动化的**记录/控制插件**：一个 Muse 全栈 Space（React 客户端 + 服务端 actions + SQLite），用来看每日巡店的运行状态和历史、改巡店时间、开关自动巡店、立即巡店一次、刷新状态。巡店本身由定时任务执行，插件只是它的控制面板，不重复实现巡店 SOP。

## 前置条件

先按仓库 README「部署到你的 Muse」把巡店自动化本身跑起来，再建这个插件：

1. 已安装 `saudi-store-audit` 技能；
2. 已连接 Google Sheets，自己的巡店表格已配置；
3. 云端浏览器已登录自己的 Amazon.sa 账号，配送地 Riyadh；
4. 已有一个每日巡店定时任务，**任务 id 为 `daily-saudi-store-audit`**（插件按这个 id 读取状态、改时间、触发立即巡店；id 不同的话改 `server/src/actions.ts` 里的 `CRON_ID`）。

## 在你的 Muse 里构建

1. 把本 `plugin/` 文件夹整个放进你的 Muse 工作区（例如 `~/workspace/ts-spaces/mei-ri-sha-te-dian-shang-xun-dian/`，与 `space.json` 里的 slug 一致；想改名就同步改 `space.json` 的 `name`/`slug` 和 `client/index.html` 的标题与 slug）。
2. 把表格链接换成你自己的：`server/src/actions.ts` 顶部的 `SHEET_URL`、`server/src/schema.ts` 的 `sheetUrl` 默认值、`drizzle/0002_audit_dashboard_tables.sql` 的 `sheet_url` 默认值，三处占位符 `YOUR_SPREADSHEET_ID` 都换成你的表格 ID。仓库里不含任何真实表格链接。
3. 让 Muse 把这个文件夹构建成一个 Space（例如对 Muse 说：「把这个文件夹构建成每日沙特电商巡店插件」）。构建、审计、发布都走 Muse 的 Space 构建流程，不要手工改构建产物。
4. 构建后打开插件，点「刷新状态」：运行历史从空开始，刷新会从 `daily-saudi-store-audit` 定时任务同步真实运行记录进来。
5. 状态同步任务 `saudi-audit-dashboard-refresh`（见 `space.json` 的 `managedCronJobs`）会在每天巡店结束后自动刷新插件状态；把它的运行时间设在你的巡店跑完之后（例如巡店 07:30 开始、约 25 分钟跑完，同步设 08:30 左右）。

## 配置点

| 位置 | 说明 |
|---|---|
| `server/src/actions.ts` 的 `SHEET_URL` | 你的巡店表格链接（插件里「打开 Google Sheet」跳这里） |
| `server/src/actions.ts` 的 `CRON_ID` | 巡店定时任务 id，默认 `daily-saudi-store-audit` |
| `server/src/actions.ts` 的 `ensureSettings` | 首次打开时的默认巡店时间（默认 `07:30`）、时区（默认 `Asia/Shanghai`） |
| `server/src/actions.ts` 的 `refreshStatus` | 刷新时可选读取运行详情文件 `~/workspace/goals/daily-saudi-store-audit/hidden_files/run-*.md`；你的巡店日志不在这个路径就改这里，文件不存在时只用定时任务的历史记录 |

## 目录结构

```text
plugin/
  client/        React 客户端（src/App.tsx 界面、src/api.ts 调用服务端）
  server/src/    服务端 actions 与数据库 schema
  drizzle/       SQLite 建表迁移
  space.json     Space 名称、slug、托管的同步任务
  package.json   依赖（@hatch/space-sdk 由 Muse 环境提供）
  icon.webp      插件图标
  AGENTS.md      给 Muse 构建器的说明
```

插件数据（设置与运行历史）存在构建后 Space 自己的 `app.db` 里，不随源码分发；仓库里只有源码和占位配置，没有任何人的表格链接、账号或运行记录。
