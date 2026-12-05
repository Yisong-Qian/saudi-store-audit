# 一键部署 Prompt

想在别人的 Muse 上部署这套巡店自动化，把下面整段复制发给对方，粘贴进他的 Muse 即可。方括号里换成他自己的信息：表格链接和巡店时间。Amazon 登录的验证码发到他手机，他把码发给他的 Muse 就行。

```text
请帮我把「沙特电商巡店」自动化部署到我的 Muse 里，仓库在这里：
https://github.com/Yisong-Qian/saudi-store-audit

背景：这套自动化每天按 Google Sheets 里的商品链接巡检沙特 Noon 和 Amazon.sa，
在原表右侧追加带日期的价格列组（划线价、售价、缺货、卖家、Buy Box），保留全部历史；
另有一个记录插件（Muse Space）看运行状态、改巡店时间。巡店的全部规则都在仓库的
技能里，你不需要自己发明规则，照技能执行即可。

我的信息：
- 我的巡店表格链接：
- 每天巡店时间：（北京时间 Asia/Shanghai，周末也跑；想改就改这里）
- Amazon 配送地：Riyadh, Saudi Arabia

请按顺序做完下面五步，每步做完确认成功再下一步；需要我提供信息或操作时停下来问我。

第一步：安装技能
clone 上面的仓库，运行 python3 scripts/skill_manager.py install，把
saudi-store-audit 技能装进我的 Muse（默认 ~/.agents/skills/saudi-store-audit），
确认技能列表里能看到它。

第二步：连接表格
在 Muse 里连接 Google Sheets 并完成授权。把技能里的
references/store-config.example.json 复制为同目录的 store-config.local.json，
填入我的表格链接。我的表格应有 Noon、Amazon 两个页签：Noon 的 LINK 列放商品链接，
Amazon 的 Note 列放商品超链接（Go!）；产品从第 3 行起，A 列是型号/ASIN。
如果我的表格结构对不上，先告诉我差在哪、帮我调整，不要猜。

第三步：登录 Amazon
在云端浏览器打开 Amazon.sa，用我的账号登录（验证码会发到我手机，我发给你），
把配送地设为 Riyadh，确认页眉显示我的名字。巡店取登录后页面默认选中的购买方式
的价格；登录过期时巡店会停下 Amazon 部分并报告，不要取匿名浏览器的默认档。
Noon 不需要登录。

第四步：建每日定时任务
创建一个每天（Asia/Shanghai）运行的定时任务，任务 id 用
daily-saudi-store-audit（后面的插件按这个 id 读状态）。任务内容照仓库
docs/automation.md 里的示例：调用 saudi-store-audit 技能巡检我已配置的
Noon 与 Amazon 工作表并更新原表，配送地 Riyadh，汇报变动与异常；
汇报前做终检，把当天全部产品页面重开一遍核实再汇报。

第五步：构建记录插件
把仓库 plugin/ 文件夹放进我的工作区（~/workspace/ts-spaces/mei-ri-sha-te-dian-shang-xun-dian/），
把 server/src/actions.ts、server/src/schema.ts、drizzle/0002_audit_dashboard_tables.sql
三处占位符 YOUR_SPREADSHEET_ID 换成我的表格 ID，然后把它构建成一个 Space
（每日沙特电商巡店）。构建后打开插件点「刷新状态」，确认能读到定时任务的状态；
再把状态同步任务 saudi-audit-dashboard-refresh 的时间设在巡店跑完之后
（例如巡店 07:30 开始，同步设 08:30）。

全部做完后告诉我：技能装好没有、表格连上没有、Amazon 登录和配送地对不对、
定时任务几点跑、插件能不能打开并显示状态。最后问我要不要现在手动跑一次巡店验证，
我确认后再跑。
```
