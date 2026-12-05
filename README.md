# 沙特电商巡店 · Saudi Store Audit

一个可安装到 Muse（或 Codex）的 Skill：按 Google Sheets 中的商品链接巡检沙特 Noon 与 Amazon.sa，每天追加带日期的价格列组，记录划线价、当前售价、缺货与实际卖家，保留历史。

本项目提供巡店 SOP、技能资源、安装/打包工具和离线验收样例。实际巡店由 Muse（或 Codex）使用已连接的 Google Sheets 工具与可交互浏览器执行。

## 主要规则

| 平台 | 每天新增的字段 | 日期位置 |
|---|---|---|
| Noon | MSRP / Price / Note | 第1行字段，第2行日期跨3列合并 |
| Amazon.sa | MSRP(SAR) / Offer Price / buy box / Note | 第1行日期跨4列合并，第2行字段 |

- 当天没有列组时在全部已用列右侧新增；当天已有唯一完整组则复用。日期重复或结构不明时报告，不覆盖历史。
- MSRP 只填对应商品页面的可见划线价，没有则留空；在售时售价填数字。
- 确认缺货时，Price／Offer Price 填文本 **OOS**；页面访问失败、没有默认报价或加载未完成不能直接当成缺货。
- Note 只填写 `sold by 实际非平台卖家名`，否则留空。失败原因、运费、成色与详细证据进入巡店报告。
- Price／Offer Price正文统一右对齐，数字和文本OOS显示一致。缺链接行的当天Note留空；已有自动Note按归属证据清理，人工/公式冲突保留并报告。
- 有内容的当天Note按完整文字自动列宽、单行显示；全空Note列保持宽度，不缩小字体、不增加行高，不调整历史列。
- Noon 显示 `This product is not available` 且同行 Status=EOL 时，当天 MSRP、Price、Note 均留空。Status 按表头定位；同日重跑仅清理当天自动结果，保留人工内容和历史。
- Amazon 先设配送地区为 Riyadh, Saudi Arabia。存在默认报价且发货方与卖家均为 Amazon.sa 时 buy box=1；明确不符合或没有当前可售/默认报价时为0；证据不足留空。
- 每行按原表超链接打开的沙特商品页和主报价取价。表内型号、编号或规格差异不阻止采价；缺链接不猜。通常5–15行一批写入，并逐格读回复核。
- Noon 首轮遇到 `Access Denied` 先入队。查完其他商品后按原链接逐个重开，按提示等待或延长间隔分轮重试。恢复后写回当天组；到时限或遇到明确权限阻塞时报告待核实行。

完整判断规则见 [SKILL.md](skills/saudi-store-audit/SKILL.md) 和 [回写规则](skills/saudi-store-audit/references/writeback.md)。

## 安装

### 在 Codex 中安装

将下面这句话发送给 Codex：

```text
使用 $skill-installer 从 https://github.com/Yisong-Qian/saudi-store-audit 安装 skills/saudi-store-audit。
```

### 从项目安装

需要 Python 3.9 或更新版本，不需要额外 Python 依赖。

```bash
git clone https://github.com/Yisong-Qian/saudi-store-audit.git
cd saudi-store-audit
python3 scripts/skill_manager.py install
```

安装器默认安装到当前用户的 `~/.agents/skills/saudi-store-audit`。Windows 可将 `python3` 换成 `python`。如果已有同名安装，安装器会保留原内容并退出；更新前自行备份原目录，或用 `--destination` 指定另一个技能目录。

安装器只复制公开技能资源，不复制本地配置、报告、截图或凭据。已安装技能未出现在列表时，重启 Codex 后再检查。

## 部署到你的 Muse

在别人的 Muse 上也能跑这套巡店自动化，需要四步：

1. **安装技能**：按上面「安装」把技能装进 Muse（默认 `~/.agents/skills/saudi-store-audit`）。巡店的全部规则都在技能里——默认档取价、价格变动标红、字体颜色、终检时把全部产品页面重开一遍核实等，不需要另外复制规则。
2. **准备自己的表格并连接 Google Sheets**：一张 Google Sheet，含 Noon、Amazon 两个页签，产品链接放好（Noon 的 LINK 列、Amazon 的 Note 列放商品超链接）。在 Muse 里连接 Google Sheets 并授权；把技能里的 `references/store-config.example.json` 复制为同目录的 `store-config.local.json`，填自己的表格链接。真实链接只存在本地配置，不进仓库、不随安装包分发。
3. **登录自己的 Amazon 账号**：在 Muse 的云端浏览器里登录自己的 Amazon.sa 账号（验证码发到手机，登录一次后会话保持），并把配送地设为 Riyadh, Saudi Arabia。巡店取登录后页面默认选中的购买方式的价格；登录过期时巡店会停下 Amazon 部分并报告，等重新登录后再补跑，不会改取匿名浏览器的默认档——匿名默认档与登录后看到的不一致。配送地也会变，巡店每次先确认配送地是 Riyadh，不是就先改回再核查。Noon 不需要登录。
4. **建每日定时任务**：让 Muse 每天固定时间调用这个技能巡店，例如「每天北京时间 07:30（Asia/Shanghai）用 saudi-store-audit 技能巡检我已配置的 Noon 与 Amazon 工作表并更新原表，配送地 Riyadh，汇报变动与异常」。时间、时区、是否周末运行按自己需要写清。详细示例见 [每日自动化](docs/automation.md)。

安装本仓库不会转移其他电脑的 Google 授权、浏览器登录或定时任务；这三样都要在自己的 Muse 里各自完成。

不想一步步手动来？把 [一键部署 Prompt](docs/deploy-prompt.md) 整段粘贴进对方的 Muse，它会照着做完上面四步加插件构建，对方只需要填自己的表格链接和巡店时间。

## 配置自己的表格

最简单的方式是在首次调用时提供已授权的 Google Sheets URL。也可以把已安装技能中的 `references/store-config.example.json` 复制为同目录的 `store-config.local.json`，填写自己的配置：

```json
{
  "spreadsheet_url": "https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID/edit",
  "sheets": {
    "noon": {"title": "Noon"},
    "amazon": {"title": "Amazon"}
  },
  "date_timezone": "Asia/Shanghai",
  "suggested_schedule": {"days": ["Mon", "Tue", "Wed", "Thu", "Fri"], "time": "10:00", "timezone": "Asia/Shanghai"},
  "amazon_delivery_location": "Riyadh, Saudi Arabia"
}
```

优先使用本次明确提供的表格和范围，其次使用技能内的本地配置。没有目标 URL 时先询问。工作表 ID、Status 位置和日期列组均从实时表格读取。

本地配置由 Codex 读取，安装/打包工具不连接表格，也不创建定时任务。仓库忽略 `store-config.local.json`；实际报告与截图建议保存到被忽略的 `reports/`、`screenshots/` 目录。

## 调用

```text
使用 $saudi-store-audit 巡检这份表格：<你的Google Sheets链接>，创建或复用今天的日期列组，保留历史，并分批回写复核。
```

配置好默认表格后，可以直接说：

```text
按沙特巡店SOP完成今日Noon和Amazon巡店，并更新原表。
```

也可以指定只查 Noon、只查 Amazon，或只复查上次失败行。仅安装或阅读技能不会发起巡店。

## 每日自动执行

向 Muse（或 Codex）明确要求设置或更新巡店任务，例如“每天北京时间 07:30（沙特 02:30）使用这个 Skill 巡检我的已配置表格，周末也运行”。星期、时刻和时区可按需要配置；漏跑只记录实际运行日期，不补造历史价。

调度由 Muse（或 Codex）应用管理，配置文件里的建议时刻不会自动启用任务。涉及本机技能和浏览器时，需要电脑与应用保持运行，并保持 Google Sheets 连接与 Amazon 登录可用。详细设置和可复制提示见 [每日自动化](docs/automation.md)。

GitHub Actions 仅校验技能包，不执行实际巡店，不持有你的 Google 授权，也不代替 Muse / Codex 定时任务。

## 记录插件（可选）

仓库 `plugin/` 里是巡店的记录/控制插件源码：一个 Muse Space，看运行状态与历史、改巡店时间、开关自动巡店、立即巡店一次。先把上面的巡店自动化跑起来（技能 + 表格 + Amazon 登录 + 每日定时任务，任务 id `daily-saudi-store-audit`），再按 [plugin/README.md](plugin/README.md) 把插件构建到你的 Muse 里。插件源码只有占位配置，不含任何真实表格链接或运行记录。

## 检查与打包

```bash
python3 scripts/skill_manager.py validate
python3 -m unittest discover -s tests -v
python3 scripts/skill_manager.py package
```

最后一条生成 `dist/saudi-store-audit.zip`。ZIP 仅包含五个公开技能资源，不包含本地配置或仓库测试数据。测试覆盖安装保留已有目录、私有文件排除、相对引用、公开配置和可重复打包。

另有 [19个合成标注场景](docs/acceptance.md) 及预期结果，可用于独立的技能行为验收。常规 CI 不自动证明模型会正确查价，也不代表实际网页或回写已通过验证。

## 项目结构

```text
skills/saudi-store-audit/  可独立安装的技能及参考文件
plugin/                    记录/控制插件源码（Muse Space，见 plugin/README.md）
scripts/skill_manager.py  校验、安装和打包工具
tests/                   工具测试及合成验收样例
docs/                    自动化和行为验收说明
.github/workflows/       安装包自动校验
```

技能中没有内置个人表格链接、账号凭据、会话信息或本机路径。只有已经明确授权的目标表格才能作为巡店回写对象。

参考：[OpenAI技能说明](https://learn.chatgpt.com/docs/build-skills)、[自动化说明](https://learn.chatgpt.com/docs/automations)。

卖家Note正文统一从左到右并左对齐（textDirection=LEFT_TO_RIGHT、horizontalAlignment=LEFT），视觉顺序为`sold by 店铺原名`。阿语店名保留原文和内部正常阅读顺序，不翻译、不倒序、不加入隐藏方向控制字符。只修改当天Note正文的单元格格式，不改变整张表的方向或历史日期组；新建组、同日重跑和写后复核均执行此规则。
