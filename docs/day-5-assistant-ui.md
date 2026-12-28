# 第五天：活动助手前端页面说明

## 一、页面结构

新增路由 `/assistant`，登录后默认进入该页；`/ledger` 保留为原来的记账页，顶栏可以互相切换。

```
顶栏（品牌 / 活动助手 / 账本 / 当前用户）
页面标题 +「生成今日安排」
提醒条（有到期未处理的活动时出现，可关闭）
左右两栏：
  左：今日安排（每条三个操作）
      安排建议（按规则生成 → 确认保存；手动补一条）
  右：本周完成情况（四个数字 + 每天进度条）
      时间与提醒设置（工作时段、可活动时段、免打扰、次数、提醒、推迟偏好）
底部：和助手聊聊今天怎么安排（CopilotKit 对话）
```

## 二、组件与职责

| 文件 | 职责 |
| --- | --- |
| `src/api/activity.ts` | 活动相关接口封装，复用 `api/client.ts` 的 request、令牌注入和错误信息提取 |
| `src/pages/AssistantPage.tsx` | 页面状态容器：加载、操作、保存设置、建议、提示条 |
| `src/activity/PlanList.tsx` | 今日安排列表与三个操作按钮 |
| `src/activity/SettingsPanel.tsx` | 设置表单，保存前不请求后端 |
| `src/activity/WeekPanel.tsx` | 周统计数字卡与每天进度条 |
| `src/activity/SuggestionPanel.tsx` | 生成建议、采用建议、手动补一条 |
| `src/activity/AssistantAgent.tsx` | 活动助手对话面板（CopilotKit） |
| `src/activity/constants.ts` | 活动类型文案、时间截取工具 |
| `src/styles/activity.css` | 上述组件的样式，沿用现有水墨主题变量 |

## 三、状态处理

加载中：安排列表与周统计显示骨架行，设置区显示骨架行，不会先闪一下「暂无数据」。

空数据：当天没有安排时显示引导文案，提示可以点「生成今日安排」或手动补一条。

操作失败：后端 409 的 `detail` 原样显示在页面右下角的提示条里，例如「12:30 落在免打扰时段（12:00—13:30）内」。不做统一的「操作失败」笼统文案，用户需要知道该改哪里。

Agent 失败：与第四天的记账助手同一套原则，只输出稳定文案，不回显框架原始错误；提供「重试」按钮，点一下换新的 threadId 重开对话。

刷新保持：所有状态都来自后端，页面本身不缓存安排数据，刷新即重新读取。

提醒开关：`reminders_enabled` 关闭后，后端返回的 `reminder_due` 就是 false，页面不再显示提醒条；页面上的「知道了」只关闭本次显示。

## 四、Agent 交互

- Agent id：`sedentary-activity-assistant`，由 `server/runtime.mjs` 注册，指向后端 `POST /agent/activity`。
- Runtime 现在同时挂两个 Agent（记账助手与活动助手），浏览器按 `agentId` 选择，Authorization 头按请求透传。
- 面板只负责对话。助手给出的建议不会自动落库；页面上的「生成 N 条建议」按钮走 `GET /activity/suggestion`（纯规则计算），确认后走 `POST /activity/plans` 保存。
- 即使后端没有配置模型密钥，页面上的规则建议、手动添加、三个操作、周统计依然可用；只有对话面板不可用。

## 五、截图

| 文件 | 内容 |
| --- | --- |
| 12-assistant-initial.png | 登录后的初始空态 |
| 13-plans-generated.png | 按设置生成 3 条安排 |
| 14-after-complete.png | 第一条标记完成，统计与进度条同步 |
| 15-after-postpone.png | 第二条推迟，时间从 14:50 变为 15:05 |
| 16-after-skip.png | 第三条标记今天不方便 |
| 17-after-reload.png | 刷新后三种状态仍然保留 |
| 18-suggestion.png | 生成 2 条建议（未保存） |
| 19-suggestion-saved.png | 采用建议后列表增加到 5 条 |
| 20-quiet-hours-rejected.png | 手动添加 12:30 被后端拒绝并给出原因 |
| 21-settings-panel.png | 设置面板完整样式 |
| 22-agent-advice.png | 助手按「下午比较忙，只安排两次」给出建议 |

截图使用真实链路：Vite（5173）→ 后端（8000，SQLite）与 Runtime（4001）→ 真实模型。图中只有练习账号 demo 的虚构数据。

## 六、已知限制

- 页面没有做移动端适配，只保证常见桌面浏览器可用。
- 建议面板一次只展示一批，采用后需要重新点「生成建议」。
- 手动添加只支持四种预设活动类型，标题可以改，描述由前端按「手动安排在 HH:MM」生成。
- 对话面板依赖模型服务；未配置密钥时只影响这一块，其余功能不受影响。
