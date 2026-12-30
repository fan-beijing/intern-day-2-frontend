# 第八天补充：实体 Android 手机验证（一加 Ace 5）

验证日期：2026-12-30。被测 APK 由 `feat/activity-templates` HEAD `3cff1f1` 重新构建，仅 `.env.android`（未提交）改为真机可访问的开发机地址，其余代码与模拟器验证版本一致。

## 一、设备与网络

| 项目 | 值 |
| --- | --- |
| 机型 | 一加 Ace 5（型号 PKG110，ColorOS 17） |
| Android 版本 | Android 17（PKG110_17.0.0.105(CN01C20P01)，内核 6.1.157-android14） |
| 系统 WebView | 144.0.7559.132（`66-ace5-webview-version.jpg`、`65-ace5-android-version.jpg`） |
| 网络方式 | 手机与开发机连接同一热点，App 经开发机热点 IP 访问后端 8000 与 Runtime 4000 |
| 后端 / Runtime | 本地 Docker：`intern-day-2-backend`（8000）、`intern-day-2-frontend-runtime`（4000），CORS 与 `ALLOWED_ORIGINS` 均含 `https://localhost` |

- 真机 APK：10,576,644 字节（10.1 MiB），SHA-256 `a0c91263e52e3464ba920b65b95f2d9bf26fc67fb772286d000f95bde6ab9f15`，位于 `android/app/build/outputs/apk/debug/app-debug.apk`（已用真机地址覆盖本机构建产物；模拟器地址版交付 APK 为桌面 `雪庐日常-debug.apk`，SHA-256 `d2cb1591…de26c6`）。
- 构建命令与模拟器版相同：`pnpm run build:android` → `CAPACITOR_ALLOW_CLEARTEXT=1 pnpm exec cap sync android` → `gradlew assembleDebug`（JDK 21）。`.env.android` 仅在本机存在，不提交；文档不记录具体 IP。
- 构建注意：本次首次 `vite build` 因 Vite 8 的 `vite:prepare-out-dir` 清理旧 `dist` 时调用回收站超时失败（`[safe-delete] … ETIMEDOUT`），手动删除 `dist` 后构建成功；`cap sync` 首次未复制新资源，单独执行 `cap copy android` 后确认 `assets/public` 含新地址再打包。

## 二、验收流程（任务书第四节 8 项）

| # | 流程 | 结果与证据 |
| --- | --- | --- |
| 1 | 冷启动、登录、退出 / 重新打开 | 安装后冷启动进入登录页（`67-ace5-login.jpg`），`demo` 账号登录成功；退出登录后重新登录，数据仍在（用户确认，无单独截图） |
| 2 | 新建两个模板、编辑其中一个、刷新确认保存 | 新增「起身接水」「复习英语考试」，编辑「复习英语考试」并保存；活动页刷新 / 重开后模板仍在（`68-ace5-activity-page.jpg`） |
| 3 | 归档模板、从有效模板创建当天活动、完成 / 推迟 / 跳过、归档不影响既有活动 | 归档后模板从下拉框消失；用「起身接水」按日期时间添加到 15:00，来源标「来自模板」；完成 / 推迟 / 跳过各一条，进度 1/3、待执行 1、跳过 1（`70-ace5-archive-and-progress.jpg`）；既有活动与日报统计保留 |
| 4 | 每日总结各分支 | 已有总结：4 计划 / 2 完成 / 2 待处理及回顾、建议（`68`、`70`）；未生成、生成中、失败分支与接口返回一致沿用模拟器与后端测试记录 |
| 5 | Agent 对话真实响应；关闭 Runtime 显示明确错误 | 活动助手发送消息收到真实回复（`68`）；停掉 `intern-day-2-frontend-runtime` 后在对话面板发消息显示「连接中断，请检查网络后重试。」与「重试」按钮，用户消息保留（`72-ace5-runtime-down.jpg`）；恢复 Runtime 后重试恢复正常 |
| 6 | 断网 / 关闭后端提示可理解，恢复后可重试 | 停掉 `intern-day-2-backend` 后页面提示「网络异常，请确认后端服务已启动」，保留登录态并提供「重试」（`71-ace5-backend-down-toast.jpg`）；恢复后端后点重试回到正常页面，数据仍在 |
| 7 | 软键盘、安全区、返回键、横竖屏、窄屏 | 登录页软键盘不遮挡输入框与登录按钮（`67`）；挖孔 / 状态栏安全区正常；账本页返回键回到活动页；横屏布局正常（`69-ace5-landscape.jpg`） |
| 8 | 断开 Live Reload 后冷启动使用打包资源 | APK 无 `server.url`，真机安装后独立运行，不依赖开发服务器或 Vite 容器 |

## 三、真机结论与仍有限制

- 一加 Ace 5（Android 17 / WebView 144）上，模板功能、原有核心流程、Agent 对话、Runtime 与后端故障提示均通过，未发现新的移动端问题。
- 与旧 WebView 91 相比，现代 WebView 144 无样式降级；三台设备形成 Android 12（WebView 91）/ Android 16（WebView 133）/ Android 17（WebView 144）矩阵。
- 仍未验证：其他厂商 ROM 的 WebView 差异、Wi-Fi / 移动网络切换（仅验证了后端与 Runtime 进程中断）、Release 构建与签名、Runtime 返回 `200 + text/html` 的错误场景。
