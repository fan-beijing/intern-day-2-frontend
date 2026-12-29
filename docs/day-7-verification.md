# 第七天（第二周第二天）验证记录

测试日期：2026-12-29（设备时间以模拟器为准）。链路：Android App（Capacitor 8 WebView）→ 宿主机 Docker 后端 `http://10.0.2.2:8000` → Python API；助手对话另经宿主机 Runtime `http://10.0.2.2:4000/api/copilotkit`。

## 一、设备与环境

| 设备 | 系统 | 分辨率 / 密度 | 逻辑尺寸 | 用途 |
| --- | --- | --- | --- | --- |
| `intern_pixel7`（Android Studio 模拟器） | Android 16 / API 36，WebView 133.0.6943.137 | 1080×2400，420dpi | 约 411×914dp | 主要流程、横屏、对话、错误恢复 |
| `intern_small`（Android Studio 模拟器） | Android 16 / API 36 | 720×1280，320dpi | 约 360×640dp | 小屏登录/键盘/卡片布局 |

本机环境：Windows 11、Node v22.23.4、pnpm 12.21.0、JDK 21（Temurin 21.0.13.1，构建用）、Android SDK Platform 36 / Build-Tools 36.0.0 / Platform-Tools 37.0.3 / Emulator 37.3.10。后端与 Runtime 在 Docker 中运行；后端 CORS 与 Runtime `ALLOWED_ORIGINS` 的本地覆盖里加入了 `https://localhost`。

## 二、自动化结果

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| 前端单元测试 | `pnpm test`（vitest） | **7 passed**（3 个文件） |
| 类型检查 | `pnpm exec tsc -b` | 0 错误 |
| Lint | `pnpm lint`（oxlint） | 0 warning、0 error |
| Android 构建 | `gradlew assembleDebug`（JDK 21） | **BUILD SUCCESSFUL** |
| Debug APK | `android/app/build/outputs/apk/debug/app-debug.apk` | 约 11 MB，SHA-256 `bfe21cf2471954fd71aee521203f3b15e69ae4b3dd6a2d4eae815c61b2c87c97` |

测试日期与 APK 构建在同一天，APK 内含最终代码（含输入清错、返回键、离线校验修复）。

## 三、端到端联调场景（对应任务说明第六节）

| # | 场景 | 操作与证据 | 结果 |
| --- | --- | --- | --- |
| 1 | 冷启动登录页、输入校验、键盘遮挡 | 清除应用数据后启动：登录页排版正常（`30-android-login-pixel7.png`）；点击输入框弹出 Gboard，收紧布局后账号、密码、登录按钮、错误提示都在键盘上方可见（`31-android-login-keyboard-after.png`）；空表单提交显示「请输入账号和密码」（单元测试）；输入后旧错误自动清除 | 通过（修复前见 `27`、`28`） |
| 2 | 登录后读取安排、完成一项、状态刷新 | 用练习账号 `demo` 登录 → 进入活动页 → 点「生成今日安排」生成 3 条 → 点第一条「完成」：后端 `POST /activity/plans/10/complete 200`，卡片变绿、进度 0/3→1/3、按钮禁用（`33-android-plans-pixel7.png`、`34-android-completed-pixel7.png`） | 通过 |
| 3 | 查看前一天每日总结；未生成状态不伪造 | 2026-12-28 的日报由 Worker 当日 00:05 自动生成，App 显示统计 3/1/0/2、回顾、建议与「未记录久坐时长，无法判断实际久坐情况」（`35-android-daily-report-pixel7.png`）；无记录时显示「当天没有活动记录，数据不足」；日期未生成时显示「这一天的总结尚未生成」（前一日 `26-daily-report-missing.png`，逻辑未改动） | 通过 |
| 4 | 触发受保护补跑并检查等待/成功/失败 | 在 Pixel 7 App 内点「生成总结」，后端 `POST /summary/daily/trigger 200`，Worker 日志 `daily-report:1:2026-12-27` 生成并保存成功，页面随后显示完整日报（`22-report-ready.png`）；此前的失败/重试场景见第一天验证记录 | 通过 |
| 5 | 后端不可达时明确错误、恢复后可重新加载 | 停止 `intern-day-2-backend` 后冷启动 App：不再误报登录失效，而是显示「暂时连不上服务 / 网络异常，请确认后端服务已启动。登录状态已保留，后端恢复后点『重试』即可继续。」（`36-android-offline-state.png`）；启动后端后点「重试」直接回到活动页，无需重新登录（`37-android-recovered.png`） | 通过（修复前见 `29`） |
| 6 | 关闭 App 重开，登录与数据持久化 | 强停进程后重新打开（后端在线）：直接进入活动页，登录态来自 `localStorage` 并经 `/auth/me` 校验，活动与日报从服务端重新读取（完成状态与统计保持一致）；再次强停并停掉前端 Vite 容器后重开，依然正常（`44-android-packaged-reopen.png`） | 通过 |
| 7 | 断开 Live Reload 后使用打包资源 | 本次 APK 从未配置 `server.url`（`android/app/src/main/assets/capacitor.config.json` 中只有 `androidScheme` 与调试用的 `cleartext`）；停止前端 `intern-day-2-frontend` 容器（Vite 开发服务器）后强停并重启 App，页面与接口全部正常（`44-android-packaged-reopen.png`），证明不依赖开发服务器 | 通过 |

## 四、移动端适配检查（对应任务说明第五节）

| 检查项 | 设备 | 证据 / 结果 |
| --- | --- | --- |
| 窄屏布局不溢出 | Pixel 7 411dp、小屏 360dp | 顶栏改两行后无竖排（`30`、`42`）；活动卡片、周统计、日报面板在 360dp 下单列排布，按钮不换行（`43-android-small-plans.png`）；账本页汇总卡、记一笔表单正常（`38-android-ledger-pixel7.png`） |
| 横屏 | Pixel 7 2400×1080 | 横屏下顶栏单行、内容不重叠（`40-android-landscape.png`） |
| 触屏点击与滚动 | Pixel 7、小屏 | 主要按钮最小高度 44px（移动端媒体查询），活动三项按钮、生成、登录均可点；滚动正常；小屏登录键盘弹出时需在页面区域上滑才能看到登录按钮（可滚动，已实测，`50-small-scrolled.png` 记录） |
| 软键盘遮挡 | Pixel 7、小屏 | 修复后键盘弹出时登录按钮在 Pixel 7 直接可见；小屏（640dp 高）收紧装饰后密码与按钮可通过滚动触达，键盘收起视图恢复 |
| 安全区 | Pixel 7 竖屏/横屏 | 系统栏不遮挡内容（WebView 133 由 Capacitor 原生留白）；CSS 变量已按 WebView 140+ 的交互方式预留，但本机 WebView 133 未走到该分支（见未验证项） |
| 加载 / 错误状态 | 两设备 | 活动页有骨架屏；启动校验网络错误有独立错误页与重试；问答/登录失败均有文字提示，不显示假成功 |
| 登录态与密钥 | 全流程 | 令牌存于 WebView `localStorage`，退出清除；APK 内无 `MODEL_API_KEY` 等后端密钥；`.env.android` 不提交 |
| 返回键 | Pixel 7 | 账本页按返回 → 回到活动页（`45-android-back-to-assistant.png`）；活动页按返回 → 最小化到桌面，进程仍在，再点开恢复；不再直接退出 |
| 助手对话 | Pixel 7 | 配置 `VITE_RUNTIME_URL` 后，App 内向活动助手发消息收到真实回复（`39-android-agent-chat.png`），后端日志 `POST /agent/activity 200`；未配置 Runtime 时两个助手面板显示说明文字而非报错聊天框 |

## 五、日志与问题定位

- WebView 控制台：`adb logcat | grep Capacitor/Console`。修复后仍有 `Mixed Content ... was loaded over HTTPS, but requested an insecure resource 'http://10.0.2.2:8000/...'` 的警告，这是 `allowMixedContent` 调试开关下的提示，请求实际已放行（后端日志有对应 200）；正式构建不开启该开关。
- 首次构建失败记录（已解决，不是 App 问题）：
  - `Unsupported class file major version 69`：Gradle 8.14.3 跑在 Android Studio 2026.2 自带 JBR 25 上 → 改用 JDK 21。
  - `无效的源发行版：21`：用 JDK 17 编译 Capacitor 8 → 改用 JDK 21。
  - 访问 `dl.google.com` Maven 时 TLS 握手中断 → 本机 Gradle 镜像脚本。

## 六、未验证 / 已知限制

- 未使用实体 Android 手机，也未测试局域网 IP 访问（只验证了模拟器 `10.0.2.2`）。
- 只构建 Debug APK；未做 Release 构建、正式签名与混淆。
- 未实际使用 Live Reload（`CAPACITOR_SERVER_URL`）；最终 APK 未包含 `server.url`，验收时 Vite 已停止。
- 仅使用 Android 16（API 36）镜像，未测 Android 7–15；未测实体机的预测性返回手势。
- 本机模拟器 WebView 为 133，Capacitor 在此版本走原生安全区留白；WebView ≥140 时改由 CSS `safe-area` 处理的分支未在真机验证。
- 小屏（360×640dp）在键盘弹出时登录按钮不在首屏，需要在页面区域上滑；已确认可操作，未进一步压缩到“一屏全见”。
- 横屏只验证了 Pixel 7，小屏横屏未测。
- App 内置的对话面板依赖宿主机 Runtime（4000 端口）与 CORS 放行 `https://localhost`，不随 APK 打包；不配置时显示说明文字。
- 应用图标、启动图为 Capacitor 默认模板。
