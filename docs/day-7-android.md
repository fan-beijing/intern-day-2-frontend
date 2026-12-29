# 第二周第二天：Capacitor 8 Android 打包与移动端联调

把现有 React 前端用 Capacitor 8 打包成 Android Debug App，连接本地运行的 Python 后端，并在模拟器上完成登录、活动操作、每日总结、对话与错误恢复的端到端验证。本文记录实现方式、移动端问题与修复、构建与联调步骤。

## 依赖与工程版本

| 组件 | 版本 | 说明 |
| --- | --- | --- |
| `@capacitor/core` | 8.7.2 | 运行时与原生桥 |
| `@capacitor/android` | 8.7.2 | Android 平台工程模板 |
| `@capacitor/cli` | 8.7.2 | 构建同步 CLI |
| `@capacitor/app` | 8.1.3 | 监听 Android 返回键 |
| Android Gradle Plugin | 8.13.0 | Capacitor 模板自带 |
| Gradle | 8.14.3 | `gradlew` 自动下载 |
| compileSdk / targetSdk | 36 | Android 16 |
| minSdk | 24 | Capacitor 8 最低支持 |
| 应用 ID / 名称 | `com.xuelu.daily` / 雪庐日常 | `capacitor.config.ts` |

## 环境要求

- Node.js 22+（本机 v22.23.4）与项目指定的 pnpm 12.21.0（`corepack pnpm@12.21.0`）。
- Android Studio **2025.2.1 或更高**，Android SDK Platform 36、Build-Tools 36.0.0、Platform-Tools、Emulator 与 Android 16 系统镜像。
- **Gradle 使用的 JDK 必须是 21**（Capacitor 8 的 Java 源码级别为 21）。Android Studio 2025.2.1 自带的 JBR 21 可以直接用；本机安装的 Android Studio 2026.2.3.7 自带 JBR 25，Gradle 8.14.3 无法运行在 Java 25 上（报 `Unsupported class file major version 69`），因此构建时改用单独的 JDK 21：设置 `JAVA_HOME` 指向 JDK 21，或在 Android Studio 的 *Settings → Build Tools → Gradle → Gradle JDK* 选择 JDK 21。
- 本机网络如经代理访问 `dl.google.com` 不稳定，可把 Maven 仓库指向镜像（本机用的是用户级 `~/.gradle/init.d/mirrors.gradle`，未进入仓库）。

## 目录变化

```text
capacitor.config.ts              Capacitor 配置（appId、webDir=dist、开发开关）
.env.android.example             Android 构建专用环境变量示例（复制为 .env.android）
android/                         Capacitor 生成的 Android 工程（只提交配置与源码）
  app/src/debug/AndroidManifest.xml             仅 debug 构建合并
  app/src/debug/res/xml/network_security_config.xml  仅 debug 允许明文 HTTP
  app/src/main/...                              主工程、图标、MainActivity
vitest.config.ts                 前端测试配置
src/api/runtime.ts               API/Runtime 地址与原生环境判断
src/native/back.ts               Android 返回键路由决策
```

以下内容不提交，由 `.gitignore` 排除：`node_modules`、`dist`、`.env.*`（`.env.android.example` 除外）、`android/local.properties`、`android/**/build/`、`android/app/src/main/assets/public`、`android/app/src/main/assets/capacitor.config.json`。

## 构建步骤

```bash
# 1. 安装依赖
corepack pnpm@12.21.0 install --frozen-lockfile

# 2. 配置 Android 构建的后端地址（不提交）
cp .env.android.example .env.android
#  模拟器：VITE_API_BASE_URL=http://10.0.2.2:8000
#  实体手机：改为开发机局域网 IP，例如 http://192.168.1.20:8000
#  可选：VITE_RUNTIME_URL=http://10.0.2.2:4000/api/copilotkit

# 3. 构建 Web 资源（读取 .env.android）并同步
corepack pnpm@12.21.0 run build:android
# Android 访问本地 http 后端需要放开 WebView 混合内容，仅调试时加这个变量
CAPACITOR_ALLOW_CLEARTEXT=1 corepack pnpm@12.21.0 exec cap sync android

# 4. 编译 Debug APK（JAVA_HOME 指向 JDK 21）
cd android
JAVA_HOME=<JDK21路径> ./gradlew assembleDebug          # Windows: gradlew.bat assembleDebug
# 产物：android/app/build/outputs/apk/debug/app-debug.apk

# 5. 安装到模拟器/真机
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.xuelu.daily/.MainActivity
```

也可以在 Android Studio 打开 `android/` 目录，选择设备后点 Run（同样需把 Gradle JDK 设为 21）。

## 连接本地后端

App 里的 `localhost` 指手机/模拟器自身，不是开发电脑：

| 运行设备 | 后端地址配置 | 说明 |
| --- | --- | --- |
| Android Studio 模拟器 | `http://10.0.2.2:8000` | `10.0.2.2` 是模拟器访问宿主机的固定别名 |
| 实体手机（同一 Wi-Fi） | `http://<开发机局域网 IP>:8000` | 防火墙放行 8000，手机与电脑同一网段 |
| 后端在 Docker | 需发布到宿主机端口 | `compose` 已发布 `8000:8000`；容器名 `api` 手机无法解析 |

需要同时满足：

1. 后端 CORS 允许 App 页面来源 `https://localhost`（Capacitor 默认 `androidScheme: 'https'`）：
   `CORS_ORIGINS=http://localhost:5173,...,https://localhost`
2. 若要在 App 里使用 Agent 对话，需能访问宿主机的 Runtime（4000 端口），并在 Runtime 的 `ALLOWED_ORIGINS` 里加入 `https://localhost`；同时 `VITE_RUNTIME_URL=http://10.0.2.2:4000/api/copilotkit`。没有配置时 App 的对话面板会显示说明文字，不会假装可用。
3. Debug 包访问 `http://` 需要两处调试配置：debug 专用 `network_security_config.xml`（允许明文）与同步时 `CAPACITOR_ALLOW_CLEARTEXT=1`（生成 `android.allowMixedContent=true`）。正式同步不设该变量，保持 WebView 默认的禁止混合内容策略。

## 调试配置与正式配置的差异

| 配置 | Debug 联调 | 正式/默认（提交的 `capacitor.config.ts`） |
| --- | --- | --- |
| `server.url`（Live Reload） | 可临时用 `CAPACITOR_SERVER_URL=http://<IP>:5173` 后重新 `cap sync` | 无，只加载打包进 APK 的 `dist` |
| 明文 HTTP / 混合内容 | `CAPACITOR_ALLOW_CLEARTEXT=1` + debug-only `network_security_config.xml` | 不开启，保持系统默认禁止明文 |
| 后端地址 | `.env.android` 指向 `10.0.2.2:8000`，不提交 | 正式构建用 `VITE_API_BASE_URL=https://...` 走 `pnpm build` |
| 签名 | Debug 自动签名 | 未配置正式签名（本次不要求发布） |

Live Reload 用完后执行 `CAPACITOR_ALLOW_CLEARTEXT=1 cap sync android`（不设 `CAPACITOR_SERVER_URL`）即可清除 `server.url`；也可直接检查 `android/app/src/main/assets/capacitor.config.json` 里没有 `server.url`。本次验收的 APK 就没有配置 Live Reload。

## 移动端问题与修复

| # | 问题 | 复现设备 | 修复 |
| --- | --- | --- | --- |
| 1 | 顶栏在窄屏上被挤成竖排：“雪庐日常”逐字换行，导航和退出按钮竖排 | Pixel 7（411×914dp） | `TopBar.tsx` 拆分标签；`app.css` 窄屏两行布局、隐藏副标题、按钮最小 44px |
| 2 | 软键盘弹出后登录按钮被挡住，无法提交 | Pixel 7、小屏 360×640dp | `index.html` 加 `viewport-fit=cover`；`login-stage` 可滚动并在剩余空间居中；`max-height: 560px` 时收紧装饰；输入框聚焦后滚动到可见区；输入变化清掉旧错误 |
| 3 | 后端不可达时启动校验把网络错误当 401，清掉令牌并提示“登录状态已失效” | Pixel 7（停掉 api 容器后冷启动） | `AuthProvider` 区分 `status === 0` 网络错误：保留令牌、进入 `offline` 状态，`ProtectedRoute` 显示原因与「重试」，恢复后无需重新登录 |
| 4 | 账本页按系统返回键直接退出 App | Pixel 7 | 引入 `@capacitor/app`，`App.tsx` + `native/back.ts`：`/ledger` 返回 `/assistant`，顶层页面调用 `minimizeApp()` 最小化 |
| 5 | App 内助手对话无法连接（`/api/copilotkit` 是 Vite 代理路径；Runtime 预检还被鉴权中间件 401） | Pixel 7 | 新增 `VITE_RUNTIME_URL` 配置与 `api/runtime.ts`；`AssistantAgent`/`AgentPanel` 支持绝对地址，未配置时在 App 内给出明确说明；`server/runtime.mjs` 放行 `OPTIONS` 预检 |
| 6 | 安全区适配 | Pixel 7 / 小屏 | `--safe-top/right/bottom/left` 变量（`env()` 与 Capacitor 注入变量取大者），顶栏、页面、登录页、Toast 使用；WebView 133 走 Capacitor 原生留白，WebView 140+ 走 CSS |
| 7 | 账本页“月份”标签竖排；“新建对话”按钮折成两行 | Pixel 7 | `.month-picker .field-label`、`.agent-panel-head .btn` 禁止换行 |

记录：问题 1 修复前 `docs/screenshots/28-android-topbar-before.png`、修复后 `30/32`；问题 2 修复前 `27-android-login-keyboard-before.png`、修复后 `31-android-login-keyboard-after.png`；问题 3 修复前 `29-android-offline-before.png`、修复后 `36-android-offline-state.png`、`37-android-recovered.png`；问题 4 修复后 `45-android-back-to-assistant.png`；问题 5 修复后 `39-android-agent-chat.png`。

## 测试

```bash
corepack pnpm@12.21.0 run test    # vitest：3 个文件 7 条
corepack pnpm@12.21.0 run lint    # oxlint
corepack pnpm@12.21.0 exec tsc -b # 类型检查
```

- `src/auth/AuthProvider.test.tsx`：网络不可达保留令牌并可重试恢复；401 清令牌回登录页。
- `src/pages/LoginPage.test.tsx`：空表单校验不发请求；输入变化清旧错误；聚焦滚动到可见区。
- `src/native/back.test.ts`：返回键路由决策。

设备上的键盘、安全区、滚动、返回键等无法用 jsdom 覆盖的行为，用模拟器实测并以截图记录，见 `docs/day-7-verification.md`。

## 验证记录与已知限制

完整验收结果、设备信息与未验证项见 [`docs/day-7-verification.md`](docs/day-7-verification.md)。要点：

- 已验证：Pixel 7（Android 16 / API 36，1080×2400，420dpi）与小屏模拟器（720×1280，320dpi）上的登录、活动生成/完成、日报查看与补跑、断网错误与恢复、冷启动持久化、账本页与返回键、横屏；停掉 Vite 开发服务器后 App 仍能从打包资源启动。
- 未验证：实体手机与局域网 IP 联调；Release 构建与签名；Live Reload 流程；Android 13/14 等旧系统；WebView 140+ 的 CSS 安全区分支；横屏小屏；系统级预测性返回手势。
