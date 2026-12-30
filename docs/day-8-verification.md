# 第八天（第二周第三天）验证记录

测试日期：2026-12-29（模拟器矩阵），2026-12-30 补测实体手机（见 `docs/day-8-real-device.md`）。被测 APK：`android/app/build/outputs/apk/debug/app-debug.apk`，10,576,640 字节（10.1 MiB），SHA-256 `d2cb159124f0840ab933ee4fa66c8b5f4c6ec360b282c4c07ce4889f9bde26c6`，来自前端分支 `feat/activity-templates` HEAD `0e83533`（含模板功能与旧 WebView 兼容）。后端为本地 Docker 中 `feat/activity-templates`（`3a73032`）。

## 一、设备矩阵

| 设备 | 系统 / API | 系统 WebView | 分辨率 / 密度 | 逻辑尺寸 | 本轮用途 |
| --- | --- | --- | --- | --- | --- |
| `intern_pixel7` | Android 16 / API 36 | 133.0.6943.137 | 1080×2400 / 420dpi | 411×914dp | 模板功能主流程、Runtime 故障、截图 |
| `intern_small` | Android 16 / API 36 | 133.x | 720×1280 / 320dpi | 360×640dp | 窄屏布局（第七天已测；本轮新增面板沿用同一移动端单列样式，未重跑全部用例） |
| `intern_api31`（本日新增） | Android 12 / API 31 | **91.0.4472.114** | 1080×2400 / 420dpi | 411×914dp | 旧系统 WebView 兼容矩阵：冷启动、登录、活动、模板、对话、离线重试、账本、退出 |
| 一加 Ace 5（PKG110，2026-12-30 补测） | Android 17 / ColorOS 17 | **144.0.7559.132** | 1.5K 屏 | — | 实体手机：模板全流程、完成/推迟/跳过、横竖屏、返回键、Agent 真实回复、后端与 Runtime 中断提示，详见 `docs/day-8-real-device.md` |

**实体 Android 手机验证**：2026-12-30 用一加 Ace 5（Android 17 / WebView 144）在同一热点下补测通过（截图 `65`–`72`），真机与模拟器结论分别记录，未混用。仍未验证：其他厂商 ROM 的 WebView 差异、Wi-Fi / 移动网络切换、Release 构建与签名。

## 二、自动化结果（本机实跑）

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| 后端全量 | `.venv/Scripts/python.exe -m pytest -q` | **87 passed**（新增 `tests/test_templates.py` 6 条） |
| 前端单测 | `pnpm test`（vitest） | **16 passed / 6 个文件**（新增 `TemplatePanel.test.tsx` 5 条、`id.test.ts` 2 条、`polyfills.test.ts` 2 条） |
| 类型检查 | `tsc -b` | 0 错误 |
| Lint | `oxlint` | 0 warning / 0 error |
| Android 构建 | `gradlew assembleDebug`（JDK 21） | BUILD SUCCESSFUL |

## 三、自定义活动模板端到端（Pixel 7 API 36）

| 步骤 | 操作 | 结果与证据 |
| --- | --- | --- |
| 1 | 在「我的活动模板」填写名称/说明/建议时长并保存 | `POST /activity/templates 201`，Toast「模板已保存」，列表出现模板与「建议 5 分钟」，下拉框同步（`46-day8-template-created.png`） |
| 2 | 编辑模板（改为 7 分钟）并保存 | 表单回填原值，`PUT /activity/templates/2 200`，列表显示「建议 7 分钟」，Toast「已更新」（`48-day8-template-edit.png`） |
| 3 | 重开 App / 刷新确认持久化 | 强停重开后 `GET /activity/templates` 仍返回模板；中文模板「起身接水」在重开后展示（`47-day8-template-persisted-cn.png`） |
| 4 | 用模板按默认日期 15:00 添加到安排 | `POST /activity/plans/from-template 201`，今日安排出现 15:00 条目、来源标签「来自模板」、进度 1/4（`50-day8-template-plan-added.png`） |
| 5 | 同一时间重复添加 | `POST ... 409`，表单内直接显示「这批安排没有保存：第 1 条：15:00 已经有其他安排了」，当天仍只有一条（`49-day8-template-add-error.png`） |
| 6 | 完成模板创建的活动 | `POST /activity/plans/14/complete 200`，卡片变「已完成」、进度 2/4，按钮禁用（`51-day8-template-plan-completed.png`） |
| 7 | 归档模板 | `POST /activity/templates/2/archive 200`，列表变为「还没有活动模板」，下拉框显示「暂无可用模板」且按钮禁用，Toast 提示已创建活动不受影响（`52-day8-template-archived.png`） |
| 8 | 归档后核对既有活动与重开 | 15:00「Eye rest break」仍存在且为已完成；强停重开后仍显示 2/4 与已完成状态（`53-day8-reopen-persisted.png`）；统计口径未变 |
| 9 | 后端权限与失败路径 | 由 `tests/test_templates.py` 覆盖：两账号互不可见/不可改/不可用他人模板创建（404）、请求体注入 `user_id` 无效、归档后 409、免打扰/时段外/重复/格式错误不产生半条活动、推迟与跳过可用 |

## 四、原有核心流程与 Runtime 故障（本轮复验）

- **冷启动 / 登录 / 账本 / 退出 / 重开**：API 31 模拟器完成冷启动、登录（`56-day8-api31-login.png`、`57-day8-api31-assistant.png`）、账本页（`64-day8-api31-ledger.png`）、退出登录（`POST /auth/logout 200`，回到登录页 `63-day8-api31-logout.png`）、强停重开恢复登录态与数据（`53`）。
- **每日总结**：API 31 页面可见「每日活动总结」面板（计划 3 / 完成 1 / 跳过 0 / 未完成 2 及推迟操作说明）；未生成、生成中、失败分支的 API 行为沿用第七天记录与后端 27 条测试，本日未重放真实模型失败场景。
- **Agent 对话与 Runtime 关闭**：Pixel 7 上停掉 `intern-day-2-frontend-runtime` 后发送消息，界面显示「连接中断，请检查网络后重试。」与「重试」按钮，用户消息保留、无伪造回复（`54-day8-runtime-down-chat-error.png`，日志 `Failed to fetch`、`runtime appears to be unreachable`）；未单独模拟“返回 200 + text/html”的地址。
- **后端不可达与恢复**：API 31 上停掉后端冷启动显示「暂时连不上服务…登录状态已保留」页（`61-day8-api31-offline.png`）；启动后端后点「重试」直接回到活动页（`62-day8-api31-recovered.png`）。
- **打包资源**：第七天已验证停掉 Vite 容器后 App 仍从 `dist` 运行；本日 APK 继续无 `server.url`，新增页面同样打包在 `assets/public` 中。

## 五、旧版 WebView（Android 12 / WebView 91）发现与修复

| 问题 | 复现 | 原因 | 修复 | 验证 |
| --- | --- | --- | --- | --- |
| 启动后整页空白 | `intern_api31` 首次安装启动，米色背景无内容（`55-day8-api31-blank-before.png`） | 日志 `SyntaxError: Unexpected token '{'`，Vite 默认构建目标偏新，Chromium 91 解析失败 | `vite.config.ts` 设 `build.target: ['chrome87','edge88','firefox78','safari14']` | 重新构建后登录页正常（`56`） |
| 对话面板挂载时缺 `crypto.randomUUID` | 旧 WebView 视频/日志推断，Chromium 91 无此 API（Chrome 92 起） | 会话 id 直接调用新 API | 新增 `src/utils/id.ts` 的 `newUuid()`，优先原生、否则 `getRandomValues` 生成 v4；两个 Agent 面板改用 | 单测 2 条 + API 31 对话可用（`60`） |
| 对话回复渲染整页白屏 | API 31 发送消息后整页空白，日志 `TypeError: t.at is not a function` | `streamdown`/CopilotKit 使用 `Array.prototype.at` 等 ES2022/2023 API | 新增 `src/polyfills.ts`（`at`、`Object.hasOwn`、`findLast/findLastIndex`、`structuredClone` 兜底），在 `main.tsx` 最先导入 | API 31 收到真实回复且无白屏（`60`），单测 2 条 |
| 旧 WebView 下对话控件无样式 | API 31 对话区显示原生输入框/按钮外观 | CopilotKit 样式依赖较新 CSS 特性，Chromium 91 忽略部分规则 | 不强行改写第三方样式，记录为已知限制；功能可用 | `60-day8-api31-chat.png` |

API 31 上同时验证：模板列表展示（`58-day8-api31-templates.png`）、用模板改日期到 12-30 添加活动 `POST /activity/plans/from-template 201`（`59-day8-api31-template-add.png`，接口核对 12-30 增加 `起身接水 15:00 source=template`）、离线与恢复、账本与退出。

## 六、加分项复核结论

### 1. 内部 API / 会话持久化（`ɵGLOBAL_STORE`）

本仓库为 React + CopilotKit 前端 + FastAPI 后端，**不存在 Angular 包与 `ɵGLOBAL_STORE`**（`grep` 无命中，`package.json` 无 `@angular/*`）。任务书描述的实现不在本仓库，无法复核其边界行为；不伪造结论。本仓库会话状态由 React 内存 + `localStorage` 令牌管理，未把对话正文写入调试日志。

### 2. APK 体积基线分析（仅分析，未改依赖）

- APK 10,576,640 字节（10.1 MiB）；解包后 `assets/public` 约 27.5 MB（901 个文件），其中 JS 395 个共 16.7 MB。
- 主包 `index-*.js` 约 2.9 MB、`dist-*.js` 约 1.1 MB；其余 393 个 chunk 共 **12.6 MB**，最大单个：`emacs-lisp` 780 KB、`cpp` 626 KB、`wasm` 622 KB、`cytoscape` 442 KB、`wolfram` 262 KB 等。
- 来源链：`@copilotkit/react-core` → `streamdown@1.6.11` → `mermaid@11.17.2` + `shiki@3.23.0`（图表语言包与代码高亮语法包，构建时全部被拆成独立 chunk 打进 APK）。
- 建议（未实施，避免破坏对话/Markdown 渲染）：升级或替换 streamdown 的 Mermaid/Shiki 配置以按需注册语言、或在构建期剔除未用语言包与 Mermaid 图表类型；量化目标可先尝试减少 100+ 个语言 chunk。当前基线保留，后续改动需复测对话、每日总结与端到端流程。

## 七、未覆盖 / 已知限制

- 实体手机已补测（一加 Ace 5 / Android 17 / WebView 144，见 `docs/day-8-real-device.md`）；仍未验证其他厂商 ROM 的 WebView 差异、Wi-Fi / 移动网络切换（真机仅验证了后端与 Runtime 进程中断）。
- 旧 WebView 91 下对话控件样式降级（功能正常）；更老 WebView（<87）未测；现代 WebView 133 正常。
- 未跑 Release 构建与签名；APK 仍为 Debug。
- 本轮未重新执行“模型失败重试”和“跨日顺延”等后端场景（有自动化测试覆盖，第七天有实测记录）。
- 模板建议时长仅作参考展示，不参与排程或任何健康判断。
