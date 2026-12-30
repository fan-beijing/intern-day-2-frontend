# 雪庐日常 · 前端（intern-day-2-frontend）

登录鉴权 + 个人记账 + 久坐活动助手的 React 前端。登录后默认进入「工作间隙活动」页，可以设置时间段、生成当天安排、完成/推迟/跳过活动、查看周统计；顶栏可切回记账页。

页面风格为水墨 + 宣纸 + 朱砂，背景的远山、雪坡、茅庐与落雪全部用 SVG 和 CSS 绘制，没有引入 UI 组件库。

## 功能范围

**必做流程**：打开登录页 → 输入账号密码 → 后端验证 → 进入记账页 → 展示后端返回的当前用户 → 记账 → 退出登录。

**自选功能**：个人记账本。

| 操作 | 说明 |
| --- | --- |
| 记一笔 | 选择收入/支出、填金额、日期、分类、备注，提交到 `POST /ledger/entries` |
| 看明细 | 按月读取 `GET /ledger/entries?month=YYYY-MM`，按日期从近到远排列 |
| 看汇总 | 读取 `GET /ledger/summary?month=YYYY-MM`，显示本月收入、支出、结余与笔数 |
| 删一笔 | 调用 `DELETE /ledger/entries/{id}`，后端只允许删除本人账目 |

**第五天功能**：久坐活动助手（`/assistant`）。设置工作与免打扰时段 → 生成当天安排 → 完成 / 推迟 / 今天不方便 → 查看周统计；页面下方有活动助手对话面板。

**不包含**（按任务说明不做）：注册、找回密码、短信/第三方登录、复杂角色权限；系统通知与推送。

### 验收条件

- 未登录访问 `/ledger` 会被送回登录页，看不到任何账目内容。
- 账号或密码错误时，页面显示后端返回的统一提示「账号或密码错误」，不区分账号是否存在。
- 登录成功后顶栏显示后端 `/auth/me` 返回的用户名。
- 所有账目与汇总数据都来自后端接口，前端不做 Mock，也没有在前端判断账号密码。
- 接口返回 `401`（凭证过期、已退出、伪造）时清理本地登录态并回到登录页，并提示「登录状态已失效，请重新登录」。
- 刷新页面保持登录，但会重新向后端校验，不凭本地令牌直接认定已登录。
- 登录、加载、空数据、请求失败、提交中都有对应界面状态。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 框架 | React 19 + TypeScript（严格模式） |
| 构建 | Vite 8 |
| 路由 | react-router-dom 7 |
| 包管理 | pnpm 12（`package.json` 的 `packageManager` 固定版本） |
| 风格检查 | oxlint |
| 容器 | Docker + Docker Compose |

## 目录结构

```
src/
  App.tsx                 路由与全局装配
  api/client.ts           fetch 封装、令牌读写、401 统一处理
  api/types.ts            账目相关类型
  api/activity.ts         活动助手接口封装与类型
  auth/                   登录态：context、Provider、useAuth
  components/             场景背景、顶栏、汇总卡、记账表单、账目列表、轻提示、页面保护
  pages/LoginPage.tsx     登录页
  pages/LedgerPage.tsx    记账页
  pages/AssistantPage.tsx 活动助手页（状态容器）
  activity/               活动列表、设置面板、周统计、建议面板、助手对话
  styles/theme.css        主题变量与背景场景样式
  styles/app.css          组件样式
  styles/activity.css     活动助手样式
  utils/                  金额与日期格式化、记账分类
```

## 快速开始（Docker Compose）

```bash
cp .env.example .env          # 可选：默认 API 地址就是 http://localhost:8000
docker compose config         # 检查配置
docker compose up --build -d  # 首次构建约 1 分钟
docker compose ps             # 期待 web 状态为 Up
docker compose logs --tail=100
```

- 前端地址：<http://localhost:5173>
- 后端文档：<http://localhost:8000/docs>（由配套后端仓库提供）

> 本次练习用 **Vite 开发服务器**演示，`compose.yaml` 里的启动命令就是 `pnpm dev`，
> 不是生产构建产物。真正的生产部署应当 `pnpm build` 后用静态服务器托管，本次不涉及。

停止服务：`docker compose down`。重新创建容器后再打开页面，登录态会丢失（令牌存在浏览器本地，未持久化到服务端）。

## 与后端联调

后端仓库：<https://github.com/fan-beijing/intern-day-2-backend>

两个仓库是**两个独立的 Compose 项目**，容器之间没有服务发现。联调方式是浏览器直连宿主机映射的端口：

```
浏览器 → http://localhost:5173（前端容器）
       → http://localhost:8000（后端容器）  ← 由 VITE_API_BASE_URL 指定
```

因此后端必须允许 `http://localhost:5173` 这个来源的 CORS（后端 `.env` 的 `CORS_ORIGINS`），并处理预检请求。

启动顺序建议：

```bash
# 1. 先起后端（需要先在 .env 里设置 SEED_PASSWORD）
cd intern-day-2-backend && docker compose up --build -d

# 2. 再起前端
cd intern-day-2-frontend && docker compose up --build -d
```

练习账号由**后端**在启动时按 `SEED_USERNAME` / `SEED_PASSWORD` 自动创建，前端没有内置账号，也没有注册页。

## 登录状态方案

采用「不透明令牌 + Bearer 头」，与后端 README 中的方案对应：

1. 登录成功后，后端返回一次性明文令牌，前端存到 `localStorage` 的 `xuelu.token`。
2. 之后每次请求由 `api/client.ts` 统一附加 `Authorization: Bearer <token>`。
3. 刷新页面时**不**直接认定已登录：先用 `/auth/me` 向后端校验，通过才渲染记账页，否则回到登录页。
4. 任意受保护接口返回 `401` 时，`AuthProvider` 注册的回调会清理令牌与用户信息，跳回登录页并给出提示。
5. 退出登录调用 `POST /auth/logout`，后端删除会话记录后前端清理本地状态；旧令牌立即失效。

选择 `localStorage` 而不是 Cookie，是为了避开两个独立 Compose 项目跨端口的 Cookie 与 `SameSite` 配置问题；代价是令牌可被同源脚本读取，练习场景可接受，生产环境更稳妥的做法是 HttpOnly Cookie 或短时令牌 + 刷新令牌。

## 接口约定

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| POST | `/auth/login` | 账号密码登录，返回令牌与用户信息 |
| GET | `/auth/me` | 获取当前用户（刷新页面时用于校验） |
| POST | `/auth/logout` | 退出登录，作废当前令牌 |
| GET | `/ledger/entries?month=YYYY-MM` | 按月读取本人账目 |
| POST | `/ledger/entries` | 新增账目 |
| GET / PUT | `/activity/settings` | 读取、保存活动设置 |
| GET | `/activity/day?date=YYYY-MM-DD` | 当天安排、统计与提醒 |
| POST | `/activity/day/generate` | 按设置生成当天安排 |
| GET | `/activity/suggestion?date=&target=` | 生成建议（不落库） |
| POST | `/activity/plans` | 保存一批安排 |
| POST | `/activity/plans/{id}/complete` \| `postpone` \| `skip` | 三个状态操作 |
| GET | `/activity/week?date=YYYY-MM-DD` | 本周统计 |
| DELETE | `/ledger/entries/{id}` | 删除本人账目 |
| GET | `/ledger/summary?month=YYYY-MM` | 月度收入 / 支出 / 结余 |

金额对外统一用「元」，后端落库用「分」，前端只负责展示两位小数。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8000` | 浏览器访问后端的基地址 |

`.env.example` 只有占位值，真实的 `.env` 不进仓库。Vite 只能在启动/构建时读取该变量，改动后需要重启容器。

## 第三天：CopilotKit 聊天面板 + Runtime 服务

登录后的记账页下方多了一个「雪庐小账房」面板，用 CopilotKit 接后端的 AG-UI Agent。

### 三个服务，三个地址

| 服务 | 位置 | 浏览器访问 | 容器内 | 作用 |
| --- | --- | --- | --- | --- |
| web（Vite） | 本仓库 `Dockerfile` | `http://localhost:5173` | `web:5173` | 页面；把 `/api/copilotkit` 代理到 Runtime |
| runtime（Express） | 本仓库 `server/` | 经 5173 代理；也可直连 `http://localhost:4000` | `runtime:4000` | 把 AG-UI 请求转给 Python（记账 `/agent`、活动 `/agent/activity`） |
| api（FastAPI） | 另一个仓库 | `http://localhost:8000` | `api:8000` | Agent 与账目接口 |

web 与 runtime 在同一个 Compose 项目里，可以用服务名互访；**api 在另一个 Compose 项目**，
两个项目各有默认网络、互不可见，所以这里用**显式共享网络**把它们接起来：

```bash
# 只需执行一次：创建共享网络（两个仓库的 compose 都以 external 方式引用它）
docker network create intern-day-shared
```

```bash
# 后端仓库
cd intern-day-2-backend && docker compose up -d --build

# 前端仓库
cd intern-day-2-frontend && docker compose up -d --build
```

共享网络里后端容器带别名 `api`，因此 runtime 用 `http://api:8000/agent` 直接访问，
中文服务名可解析、不经过宿主机端口。

> **为什么不用 `host.docker.internal`**：本机 Win + Docker Desktop 环境下，
> 经它转发的请求会被本机代理改写，实测会出现 **Authorization 头丢失**：
> 同一个合法令牌，走 `host.docker.internal:8000` 得到 `401`，
> 走 Docker 网关 `172.19.0.1:8000` 得到 `200`，两者响应体完全不同。
> 换成共享网络后 `GET /auth/me` 与 `POST /agent` 均恢复正常。
> 这是今天排查最久的一个问题，定位方法是「同一令牌、两种网络路径，对照响应」。

Vite 本身不是 Runtime：`vite.config.ts` 里只有 `proxy`，把请求转给真正的 Runtime 服务。

### 认证怎么传

- 浏览器：`<CopilotKitProvider headers={...}>` 每次请求现取 localStorage 里的令牌，加 `Authorization: Bearer ...`。
- Runtime：按**该请求**的 Authorization 建 `HttpAgent`，原样转发；它不持有、也不缓存任何用户凭证。
- 后端：校验令牌，失败 401。Runtime 那层先挡一次只是减少无意义的连接，真正的信任边界在 Python。
- 模型密钥完全不经过前端与 Runtime。

### 环境变量

| 变量 | 服务 | 说明 | 默认 |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | web | 浏览器访问后端地址 | `http://localhost:8000` |
| `RUNTIME_URL` | web | Vite 代理目标 | `http://localhost:4000`（容器内 `http://runtime:4000`） |
| `BACKEND_AGENT_URL` | runtime | Python AG-UI 地址 | `http://host.docker.internal:8000/agent` |
| `ALLOWED_ORIGINS` | runtime | CORS 白名单 | `http://localhost:5173` |
| `AGENT_ID` | runtime | 记账助手标识，必须与后端一致 | `xuelu-ledger-assistant` |
| `ACTIVITY_AGENT_ID` | runtime | 活动助手标识，必须与后端一致 | `sedentary-activity-assistant` |
| `BACKEND_ACTIVITY_AGENT_URL` | runtime | 活动助手 AG-UI 地址 | `http://host.docker.internal:8000/agent/activity` |
| `RUNTIME_HOST` | runtime | 监听地址，容器内固定 `0.0.0.0` | `0.0.0.0` |

### 会话行为

- 历史消息由浏览器持有，后端不落库；**刷新页面会清空对话**。
- 「新建对话」按钮换一个 `threadId`，等于开一段新会话，旧会话不再显示。
- 退出登录时组件卸载、令牌清除；旧令牌请求 `/agent` 返回 401。

### 版本

CopilotKit `@copilotkit/react-core` / `react-ui` / `runtime` 均为 **1.90.2**，接入用的是 v2 API
（`CopilotKitProvider` + `createCopilotExpressHandler`），因为 v1 的 `CopilotRuntime` 组合自 1.68.2 起已被标记弃用。
前后端都用了 single-route 模式（前端 `useSingleEndpoint`、Runtime `mode: "single-route"`），两边必须一致。

原理说明与交互图在后端仓库：`docs/day-3-agent-learning.md`、`docs/diagrams/day-3-agent-interaction.png`。

## 第四天：Agent 失败状态与重试

`src/agent/AgentPanel.tsx` 的错误处理做了针对性优化（后端评测与改动全记录见后端仓库
`docs/day-4-agent-optimization.md`）：

- **两条失败路径分开处理**：登录失效（请求阶段 HTTP 401）与运行期失败
  （AG-UI `RUN_ERROR` 在 SSE 流内到达，HTTP 仍是 200）走不同文案。
- **错误分类**：`auth` / `runtime` / `network` 三类，各自给出可操作的下一步。
  `onError` 本身只在运行期失败时触发，所以兜底按 `runtime` 处理，不再用笼统的 `unknown`。
- **不泄露敏感信息**：只渲染分类后的固定文案，不把 `error.message`（可能含堆栈或服务端细节）写进 DOM。
- **重试入口**：非登录类错误提供「重试」按钮，换一个新 `threadId` 重开会话，避免失败运行的残留状态。

验证：`pnpm exec tsc -b` 0 错误、`pnpm run lint` 0 警告；并在本地完整链路
（Mock 模型 + 后端 + Runtime + Vite）做浏览器实测，用 Mock 的受控失败模式触发
`RUN_ERROR`，页面显示安全文案与「重试」按钮，点击后错误消失、可继续提问，全程无 console error。

| 文件 | 内容 |
| --- | --- |
| `08-agent-loading.png` | 提问后等待流式回复的加载态 |
| `09-agent-normal.png` | 正常回答（Mock 链路可用，作对照） |
| `10-agent-error-state.png` | `RUN_ERROR` 触发后的错误条与「重试」按钮 |
| `11-agent-after-retry.png` | 点「重试」后错误消失、可继续输入 |

## 第五天：久坐活动助手页面

新增路由 `/assistant`，登录后默认进入。页面结构：

```
顶栏（活动助手 / 账本）
页面标题 +「生成今日安排」
提醒条（有到期未处理的活动时出现，可点「知道了」关闭）
左栏：今日安排（每条三个操作）+ 安排建议（生成 → 确认保存；手动补一条）
右栏：本周完成情况 + 时间与提醒设置
底部：和助手聊聊今天怎么安排
```

### 几个处理

- **状态只认后端**：页面不缓存安排，任何操作成功后重新拉 `/activity/day` 与 `/activity/week`，刷新后状态与操作前一致。
- **按钮可用性由后端给**：每条安排的 `can_complete / can_postpone / can_skip` 直接来自接口，前端不重复实现状态机，终态按钮自动置灰。
- **错误直接显示原因**：后端 409 的 `detail` 原样进提示条，例如「12:30 落在免打扰时段（12:00—13:30）内」，不用笼统的「操作失败」。
- **加载、空、失败三态**：列表与周统计有骨架行；无安排时给引导文案；请求失败时显示错误条与「重试」。
- **时间显示**：直接从 ISO 字符串取 `HH:MM`，不经过 `new Date()` 的时区换算，跨时区打开也不会显示成别的时间。
- **Agent 不写库**：对话面板只调用只读工具；建议要么来自页面的「生成建议」按钮（纯规则计算），要么来自助手回答，都要用户点「采用建议」才保存。
- **无模型密钥也能演示**：未配置 `MODEL_API_KEY` 时只有对话面板不可用，设置、生成、三个操作、周统计照常工作。

### 截图

| 文件 | 内容 |
| --- | --- |
| `12-assistant-initial.png` | 登录后的初始空态 |
| `13-plans-generated.png` | 生成 3 条安排 |
| `14-after-complete.png` | 标记完成，统计与进度条同步 |
| `15-after-postpone.png` | 推迟，14:50 → 15:05 |
| `16-after-skip.png` | 今天不方便 |
| `17-after-reload.png` | 刷新后三种状态仍在 |
| `18-suggestion.png` | 生成建议（未保存） |
| `19-suggestion-saved.png` | 采用建议后列表增加 |
| `20-quiet-hours-rejected.png` | 免打扰时段的安排被后端拒绝 |
| `21-settings-panel.png` | 设置面板 |
| `22-agent-advice.png` | 助手按「下午比较忙，只安排两次」给建议 |
| `23-docker-container.png` | 容器环境（web/runtime/api 三个容器）完成操作与对话 |

页面细节与组件职责见 `docs/day-5-assistant-ui.md`。

## 第二周第一天：每日总结展示

`/assistant` 右栏最上方新增「每日活动总结」面板。日报由后台 Worker 自动生成，页面只读取后端保存好的结果，不在浏览器里等模型。

- 默认展示最近一个已结束的自然日（上海时间昨天），可用日期输入框切换。
- 展示计划、完成、跳过、未完成和推迟操作次数，并注明推迟是操作次数、不与活动数相加。
- 展示 Agent 写的回顾和调整建议。没有自报久坐记录时显示「未记录久坐时长，无法判断实际久坐情况」，不是「久坐 0 分钟」。
- 状态区分加载中、尚未生成、生成中、生成失败、数据陈旧和已就绪。未生成或生成中时每 4 秒轮询一次，成功或失败后停止。
- 未生成或失败时可点「生成总结」补跑指定日期；入队后立即返回，不等待模型。Redis 不可用时后端返回 503，页面显示明确错误。
- 刷新页面后从服务端重新读取，不依赖浏览器内存。

截图：`docs/screenshots/24-daily-report-ready.png`、`25-assistant-with-report.png`、`26-daily-report-missing.png`。页面状态与组件职责见 `docs/day-6-assistant-report.md`。

## 第二周第二天：Capacitor 8 Android App

前端已接入 Capacitor 8（`@capacitor/core` / `@capacitor/android` / `@capacitor/cli` 8.7.2，`@capacitor/app` 8.1.3），应用 ID `com.xuelu.daily`，应用名「雪庐日常」，`webDir` 指向 `dist`，Android 工程位于 `android/`。

- **构建**：复制 `.env.android.example` 为 `.env.android`（模拟器后端 `http://10.0.2.2:8000`），执行 `pnpm run build:android`，再用 `CAPACITOR_ALLOW_CLEARTEXT=1 pnpm exec cap sync android`，最后在 `android/` 目录用 **JDK 21** 执行 `gradlew assembleDebug`（Windows 为 `gradlew.bat`）。
- **后端**：`CORS_ORIGINS` 需允许 App 页面来源 `https://localhost`。App 内对话还需在 `.env.android` 设置 `VITE_RUNTIME_URL=http://10.0.2.2:4000/api/copilotkit`，并让 Runtime 的 `ALLOWED_ORIGINS` 允许 `https://localhost`；未配置时对话面板显示说明文字。
- **调试与正式的差异**：Debug 包访问本地 http 后端依赖仅 debug 构建合并的 `network_security_config.xml` 与 `CAPACITOR_ALLOW_CLEARTEXT=1`；提交的 `capacitor.config.ts` 保持正式默认（无明文、无 `server.url`）。`.env.android` 不提交。
- **移动端修复**：窄屏顶栏两行、软键盘不遮登录按钮、网络错误不误清登录态、Android 返回键（账本页返回活动页，顶层最小化）、安全区变量、账本“月份”与“新建对话”不换行；输入变化清除旧校验提示。
- **测试**：`pnpm test`（vitest，6 个文件 16 条）覆盖启动校验网络错误/401、登录表单校验与聚焦滚动、返回键路由决策、活动模板面板、旧 WebView 的 UUID 降级与 polyfill。
- **旧版 WebView**：构建目标降到 `chrome87` 并补充 `Array/String.prototype.at`、`Object.hasOwn`、`findLast/findLastIndex`、`structuredClone` 与 `crypto.randomUUID` 降级，已在 Android 12（API 31，WebView 91）模拟器验证登录、活动、模板与对话（对话控件样式在 WebView 91 下降级为原生外观，功能正常；建议真机保持系统 WebView 更新）。

详细设计与问题记录见 `docs/day-7-android.md`，设备信息、七个端到端场景与未验证项见 `docs/day-7-verification.md`，截图 `docs/screenshots/27`–`45`。Debug APK 约 11 MB，不提交进仓库，可按上述命令复现构建。

## 第二周第三天：自定义活动模板

`/assistant` 左侧栏在「安排建议」下方新增「我的活动模板」：

- 可新增、编辑、归档自己的模板（活动名称、类型、可选建议时长、简短说明）；建议时长仅作参考、可留空，用户可自行调整。
- 选择未归档模板并指定日期与时间后点「添加到安排」，生成的是普通活动记录（来源标记「来自模板」），可继续完成 / 推迟 / 跳过。
- 归档后模板从列表和下拉框消失；已创建的活动与历史统计保留（活动保存创建时的副本）。
- 保存或添加失败时在表单内显示后端原因（免打扰、时段已占用、模板已归档、格式错误），不产生半条活动。
- 模板保存在后端 `activity_templates` 表，按登录身份隔离；刷新或重装 App 后仍在。
- 窄屏下表单与列表自动堆叠为单列，触控按钮与输入框可用。

接口、数据表与后端测试说明见后端仓库 README「第二周第二天：自定义活动模板」。前端 `src/activity/TemplatePanel.test.tsx` 覆盖加载展示、编辑回填、新增校验、归档与从模板添加成功/失败；设计说明见 `docs/day-8-templates.md`，模拟器矩阵验证见 `docs/day-8-verification.md`，实体手机（一加 Ace 5 / Android 17 / WebView 144）验证见 `docs/day-8-real-device.md`，截图 `docs/screenshots/46`–`72`。

## 本地开发（不使用容器）

```bash
pnpm install --frozen-lockfile
pnpm dev          # http://localhost:5173
pnpm lint         # oxlint
pnpm build        # tsc -b && vite build（含类型检查）
```

## 开发容器

仓库带 `.devcontainer/`（Node 22 + git + pnpm）。在 VS Code 里打开本仓库，执行 `Dev Containers: Reopen in Container`，
容器会根据 `devcontainer.json` 自动执行 `pnpm install --frozen-lockfile`，之后在容器终端里 `pnpm dev` 即可。

开发容器的命令级实测记录（`@devcontainers/cli` 构建、容器内工具版本、`pnpm install / lint / build`，
含本机代理拦截 npm 官方源时的绕行说明）见 [`docs/devcontainer-check.md`](docs/devcontainer-check.md)。

## 自测记录

在开发容器与 Compose 两种启动方式下都用浏览器实际操作过，结果如下。

| 检查项 | 操作 | 实际结果 |
| --- | --- | --- |
| 开发容器 | 构建 `.devcontainer` 镜像，容器内执行 `pnpm install --frozen-lockfile`、`pnpm build` | 依赖安装成功，类型检查与构建通过 |
| 容器启动 | 两个仓库分别 `docker compose up --build -d` | 前端 5173、后端 8000 同时运行，页面可访问 |
| 正常登录 | 用后端 `.env` 里的练习账号登录 | 进入记账页，顶栏显示后端返回的用户名 |
| 无效登录 | 空值提交、错误密码 | 空值被前端拦下；错误密码显示「账号或密码错误」 |
| 页面保护 | 未登录直接访问 `/ledger` | 被送回 `/login` |
| 接口保护 | 不带令牌、伪造令牌调 `/auth/me`、`/ledger/entries` | 均返回 `401` |
| 刷新页面 | 登录后刷新浏览器 | 保持登录，重新调用 `/auth/me` 校验通过 |
| 凭证失效 | 把 `localStorage` 的令牌改成伪造值后刷新 | 回到登录页并提示「登录状态已失效，请重新登录」 |
| 退出登录 | 点击顶栏退出，再用退出前的令牌调接口 | 回到登录页，旧令牌访问 `/auth/me` 返回 `401` |
| 自选功能 | 记一笔支出、记一笔收入、删除一笔 | 列表与汇总同步刷新，金额与后端返回一致 |
| 网络异常 | 停掉后端容器后登录 / 刷新 | 提示「网络异常，请确认后端服务已启动」，恢复后可重新操作 |
| 重启验证 | `docker compose down` 后重新 `up --build -d` | 服务正常启动，账目数据仍在（后端命名卷） |
| 活动助手空态 | 登录后进入 `/assistant` | 显示「今天还没有安排」与生成引导，无骨架残留 |
| 生成与操作 | 生成 3 条 → 完成 → 推迟 → 跳过 | 状态为 completed / postponed（14:50→15:05）/ skipped，统计与进度条同步 |
| 刷新保持 | 操作后刷新页面 | 三种状态与周统计数字不变 |
| 建议与保存 | 生成 2 条建议 → 采用 | 采用前列表不变，采用后增加 2 条，来源标记为「采纳助手建议」 |
| 免打扰拒绝 | 手动添加 12:30 | 提示条显示「12:30 落在免打扰时段（12:00—13:30）内」，列表不变 |
| 助手对话 | 问「下午比较忙，今天只安排两次」 | 助手调用只读工具，给出 16:05 建议并说明只排出 1 条，未自动保存 |
| 容器内操作 | 三个容器启动后登录并完成一条活动、对话一次 | 全部成功，页面无 JS 错误 |

截图见 [`docs/screenshots/`](docs/screenshots)：

| 文件 | 内容 |
| --- | --- |
| `01-login.png` | 登录页 |
| `02-login-error.png` | 错误密码提示 |
| `03-ledger-empty.png` | 登录后的空状态 |
| `04-ledger.png` | 记入两笔后的列表与汇总 |
| `05-after-logout.png` | 退出后回到登录页 |

## 数据保存与已知限制

- 前端不保存业务数据，只保存登录令牌（`localStorage`）。
- 账目数据存在后端的 SQLite 命名卷里，`docker compose down` 不丢，`down -v` 才会清空。
- 刷新页面保持登录，令牌有效期由后端配置（默认 120 分钟）；过期后下一次请求返回 `401`。
- 网页端用 Vite 开发服务器运行，未做生产构建与静态托管；Android 端使用 `vite build` 的离线资源打包进 Debug APK。
- 未做国际化、暗色主题、分页与搜索；账目按月加载，单月数据量对练习场景足够。
- 删除操作使用浏览器原生 `confirm`，没有做自定义确认弹窗。
- 网页端仍以桌面浏览器为主；Android App 已针对窄屏、安全区和软键盘做适配（见第二周第二天章节）。小屏（360×640dp）键盘弹出时登录按钮不在首屏，需要在页面区域上滑。
- 提醒只存在于页面内，依赖后端返回的 `reminder_due`，不接系统通知。
