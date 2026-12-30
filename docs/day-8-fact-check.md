# 第八天交付事实核对（唯一事实来源）

核对时间：2026-12-29 22:30（Asia/Shanghai）。数据来自实际 Git 仓库、GitHub PR 查询、本机构建产物与命令输出；不引用其它汇报结论。

## 一、仓库、分支与工作区

| 项目 | 前端仓库 | 后端仓库 |
| --- | --- | --- |
| 地址 | <https://github.com/fan-beijing/intern-day-2-frontend> | <https://github.com/fan-beijing/intern-day-2-backend> |
| `main` HEAD | `3aaabd197042d0d95636bb25649522e7c318ebfe`（初始脚手架，无功能代码） | `0b04e355bb3d9ee77743bdb233ef36f05e2a3b1f`（初始脚手架） |
| 上一阶段分支 HEAD | `feat/android-capacitor8` = `638b7250994e4a09ba3b68f596b87b5dc6e68214` | `feat/daily-summary-queue` = `5251c3267783efe1751239acd9b1973cdb03e872` |
| 本日功能分支 | `feat/activity-templates`，基于 `feat/android-capacitor8` | `feat/activity-templates`，基于 `feat/daily-summary-queue` |
| 本日功能提交 HEAD | `0e835334134cf0b0b51de320068e5323a8f71d28`（代码与测试；文档提交紧随其后） | `3a730323c0bc39011c498bc6ff957d9ad225577f` |
| 工作区 | 文档提交前仅剩 README/docs/截图改动，无运行数据与密钥 | 干净 |
| 本日新提交 | `20d340d` feat 面板、`5e559f5` 组件测试、`80b976f` 旧 WebView 兼容、`0e83533` 兼容测试、文档提交 | `0772663` feat 模板、`3a73032` docs |

## 二、PR 真实编号与合并状态（GitHub 实时查询）

**所有既有 PR 仍为 Open，均未合并，没有任何合并提交。** `main` 上只有脚手架，因此任务说明中“已合并版本”在当前仓库不成立，本次验证的对象是本日分支构建的 Debug APK。

| 仓库 | PR | 标题 | 状态 | base ← head |
| --- | --- | --- | --- | --- |
| 前端 | #1 | 完成登录页面与自选记账功能 | Open | `main` ← `feat/login-and-custom-feature` |
| 前端 | #2 | 增加 CopilotKit Agent 对话入口 | Open | `feat/login-and-custom-feature` ← `feat/agent-chat` |
| 前端 | #3 | 优化 Agent 失败状态与重试反馈 | Open | `feat/agent-chat` ← `feat/agent-error-feedback` |
| 前端 | #4 | implement sedentary activity assistant | Open | `feat/agent-error-feedback` ← `feat/sedentary-activity-assistant` |
| 前端 | #5 | display daily activity summary | Open | `feat/sedentary-activity-assistant` ← `feat/daily-summary-page` |
| 前端 | #6 | package frontend as Android app with Capacitor 8 | Open | `feat/daily-summary-page` ← `feat/android-capacitor8` |
| 后端 | #1 | 完成登录鉴权与自选记账接口 | Open | `main` ← `feat/login-and-custom-feature` |
| 后端 | #2 | 增加 Agent Framework 与 AG-UI 接入 | Open | `feat/login-and-custom-feature` ← `feat/agent-chat` |
| 后端 | #3 | 增加 Agent 评测基线并严格校验工具参数 | Open | `feat/agent-chat` ← `feat/agent-evaluation` |
| 后端 | #4 | implement sedentary activity assistant | Open | `feat/agent-evaluation` ← `feat/sedentary-activity-assistant` |
| 后端 | #5 | daily activity summary with Redis and ARQ | Open | `feat/sedentary-activity-assistant` ← `feat/daily-summary-queue` |

本日模板功能分支两仓均已推送；新 PR 需在网页创建（连接器令牌 403 无写权限），入口：

- 前端：`https://github.com/fan-beijing/intern-day-2-frontend/compare/feat/android-capacitor8...feat/activity-templates?expand=1`
- 后端：`https://github.com/fan-beijing/intern-day-2-backend/compare/feat/daily-summary-queue...feat/activity-templates?expand=1`

## 三、APK 产物核对

| 产物 | 来源 | 大小 | SHA-256 | 说明 |
| --- | --- | --- | --- | --- |
| 第七天中途构建 | `feat/android-capacitor8` 首次构建（尚未加入 `@capacitor/app`，移动端问题未修完） | 约 9.2 MiB（当时 `ls -lh` 记录 9.2M） | 已重建覆盖，**无法复核** | 中途产物，未交付 |
| 第七天交付 APK | `feat/android-capacitor8` 最终 HEAD `638b725` | 10,591,479 字节（10.1 MiB） | `bfe21cf2471954fd71aee521203f3b15e69ae4b3dd6a2d4eae815c61b2c87c97`（见第七天交付说明，文件已被今日构建覆盖，哈希来自当时记录） | 第七天交付 |
| 今日 APK | `feat/activity-templates` HEAD `0e83533`（含模板、旧 WebView 兼容） | 10,576,640 字节（10.1 MiB） | `d2cb159124f0840ab933ee4fa66c8b5f4c6ec360b282c4c07ce4889f9bde26c6` | 本日验证与交付，桌面与 `D:\Dev\...\雪庐日常-debug.apk` 已更新 |
| 真机验证 APK（2026-12-30） | 同一 HEAD `3cff1f1`，仅本机 `.env.android` 改为开发机热点地址（未提交） | 10,576,644 字节（10.1 MiB） | `a0c91263e52e3464ba920b65b95f2d9bf26fc67fb772286d000f95bde6ab9f15` | 一加 Ace 5（Android 17 / WebView 144）实机验证，见 `docs/day-8-real-device.md`；因 `.env.android` 不同，字节数与交付 APK 相差 4 字节，二者代码一致 |

- 构建命令（在 `intern-day-2-frontend`）：`pnpm run build:android` → `CAPACITOR_ALLOW_CLEARTEXT=1 pnpm exec cap sync android` → `android/` 下 `gradlew assembleDebug`（`JAVA_HOME` 指向 JDK 21）；产物 `android/app/build/outputs/apk/debug/app-debug.apk`。
- 关于“9.1 MB 与 10.1 MB 不一致”：在本次可核实的记录中，差异来自第七天中途构建（约 9.2 MiB，缺 `@capacitor/app` 插件与后续修复资源）与最终构建（10.1 MiB）。其它汇报中的 9.1 MB 具体文件**未能复核**——没有对应文件、哈希或构建日志。Release APK 未构建（无签名配置），无法对比。

## 四、交付物敏感信息检查

- 两个仓库已跟踪文件中未出现 `SEED_PASSWORD` 实际值或 `MODEL_API_KEY` 实际值（用实际值执行 `git grep -F`，无命中）。
- 已跟踪文件中未发现个人局域网 IP（`192.168.x.x`）或本机用户目录路径（`C:\Users\...`、`D:\Dev\...`、`D:\Android\...`）；出现的 `10.0.2.2` 是 Android 模拟器固定宿主机别名，不是个人地址。
- `.env`、`.env.local`、`.env.android` 均被 `.gitignore` 排除；仓库仅保留 `.env.example`、`.env.android.example` 占位示例。
- APK、`android/local.properties`、`android/**/build/`、`android/app/src/main/assets/public`、生成的 `capacitor.config.json` 均未跟踪。
- 截图与日志未包含密码、令牌或后端密钥；测试数据均为 `demo` 练习账号。后端 `docker logs` 记录仅在本机终端查看，未提交。

## 五、未能复核 / 不适用

| 事项 | 结论 | 原因 |
| --- | --- | --- |
| “已合并版本”可靠性 | 不成立 / 不存在 | GitHub 上两仓所有 PR 均 Open，无合并提交 |
| 报告的“9.1 MB”具体产物 | 未能复核 | 无对应文件、哈希或构建日志；仅能核实本仓库 9.2 MiB 中途构建与 10.1 MiB 最终构建的差异原因 |
| Agent 会话持久化依赖 Angular 内部符号 `ɵGLOBAL_STORE` | 不适用 | 本仓库是 React + CopilotKit，`package.json`/源码中无 Angular 依赖，`grep GLOBAL_STORE` 无命中；无可复核实现 |
| “Mermaid 语言包存在无用 chunk” | 已复核（确实存在） | `dist/assets` 共 395 个 JS、16.7 MB，其中 393 个语言/图表 chunk 共 12.6 MB，来自 `streamdown`（由 `@copilotkit/react-core` 引入）依赖的 `mermaid@11.17.2` 与 `shiki@3.23.0`；详见 `docs/day-8-verification.md` |
| APK 体积基线 | 已记录 | 本次 APK 10,576,640 字节，未做删除 Mermaid 语言的改造（风险高，仅给建议） |
