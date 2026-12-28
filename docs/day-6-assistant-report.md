# 第二周第一天：每日总结页面

## 组件

| 文件 | 职责 |
| --- | --- |
| `src/api/summary.ts` | 日报查询与手动触发的接口封装，复用 `client.ts` 的令牌和错误提取 |
| `src/activity/DailyReportPanel.tsx` | 日报面板：日期选择、状态展示、统计、回顾、建议、轮询与补跑 |
| `src/styles/activity.css` | 日报面板样式 |

## 状态处理

面板把后端返回的 `state` 和 `report.status` 合成六种视图：

| 视图 | 触发条件 | 用户看到 |
| --- | --- | --- |
| `loading` | 还没拿到响应 | 读取中提示 |
| `missing` | `state=missing` | 尚未生成，可刷新或补跑 |
| `generating` | `status=generating` 或 `state=stale` | 生成中提示，自动轮询 |
| `failed` | `status=failed` | 失败提示，下方显示后端返回的简短失败原因，可补跑 |
| `ready` | `state=ready` 且有统计 | 完整日报；`stats.has_records=false` 时改为显示单独的「当天没有活动记录，数据不足」提示，不展示一排 0 统计 |
| `error` | 请求失败 | 错误提示，可刷新 |

未生成和生成中时每 4 秒轮询，成功或失败后停止。日期切换会先清空当前数据，避免出现「新日期配旧日报」。

## 与第五天的差别

第五天的助手对话面板仍在页面最下方，Agent 只给建议、不写库。第六天的日报由后台 Worker 生成，页面这是只读，不新增聊天交互。手动补跑按钮走 `POST /summary/daily/trigger`，入队后立即返回，页面随后轮询查询保存好的结果。

## 权限与错误

两个接口都带登录令牌，后端只按当前用户身份查询。修改 URL 里的日期参数读不到别人的日报。后端 503（Redis 不可用）和 422（未来日期）的错误原因会原样显示，不用笼统的「操作失败」。
