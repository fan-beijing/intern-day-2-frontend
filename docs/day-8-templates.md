# 自定义活动模板功能说明

第二周第二天的产品功能：用户维护自己的轻量活动模板，并在安排当天活动时复用。前后端闭环，不依赖浏览器内存或假数据。

## 范围与行为

- **查看**：`/assistant` 左侧栏「我的活动模板」列出当前登录用户未归档的模板（名称、类型、建议时长、说明）。
- **新增 / 编辑**：名称必填（≤40 字，去首尾空格）；类型沿用现有四类（走动 / 接水 / 拉伸 / 站立）；建议时长可选，整数 1–120 分钟，仅作参考、不解释为健康标准；说明 ≤200 字。
- **归档**：打 `archived_at` 标记，不物理删除；归档后从默认列表与「用模板添加活动」下拉框移除。已归档模板不能编辑、不能再次归档、不能再用于创建活动（均返回 409 与明确文案）。
- **从模板添加活动**：选择未归档模板、日期、时间后提交；后端把模板内容复制成一条普通 `ActivityPlan`，`source='template'`，后续完成 / 推迟 / 跳过与其它活动完全一致。归档或编辑模板不会改动已创建的活动与日报统计。
- **错误处理**：空名称、非法时长在前端拦截并提示；后端返回 409/422（免打扰、时段外、时间已占用、模板已归档/不存在）时在表单内显示原因，且不创建半条活动；加载列表失败显示重试。

## 后端

- 表 `activity_templates`：`id`、`user_id`、`activity_type`、`title`、`description`、`duration_minutes`（可空）、`archived_at`、`created_at`、`updated_at`。启动时 `create_all` 自动建新表，不改活动表结构，可重复部署。
- 归属：owner 只取登录身份（`get_current_user`），请求体里的 `user_id` 被忽略；他人的模板在编辑 / 归档 / 创建活动时统一返回 404，不暴露是否存在。
- 接口：
  - `GET /activity/templates`、`POST /activity/templates`、`PUT /activity/templates/{id}`、`POST /activity/templates/{id}/archive`
  - `POST /activity/plans/from-template`（`{template_id, scheduled_at}`，201 返回 `PlanOut`）
- 从模板创建复用了 `create_plans` 的全套规则：时间解析、日期归属、可活动时段、免打扰、同时间冲突，校验失败整批拒绝不写入。

## 前端

- `src/api/activity.ts`：`ActivityTemplate` / `TemplateInput` 类型与 5 个模板方法；`PlanSource` 增加 `template`。
- `src/activity/TemplatePanel.tsx`：新增/编辑表单、模板列表、归档、从模板添加活动；与 `AssistantPage` 的 Toast 和 `load()` 刷新衔接。
- `src/activity/PlanList.tsx`：来源标签增加「来自模板」。
- `src/styles/activity.css`：模板面板样式，≤640px 时表单、卡片操作、添加栏改为单列/等宽按钮。
- 日期时间拼接与现有手动补一条一致：`${date}T${time}:00+08:00`，后端按统一偏移解析。

## 测试

后端 `tests/test_templates.py` 6 条：

1. 新增（去空格）、列表、编辑、归档持久化与归档后 409。
2. 入参校验：空/空白/超长名称、超长说明、时长 0/121、非法类型 → 422。
3. 两账号隔离：列表互不可见，编辑/归档/从模板创建他人模板 404；请求体注入 `user_id` 不影响归属；未登录 401。
4. 从模板创建普通活动：来源 `template`、完成流程、编辑/归档模板后既有活动与 `collect_stats` 统计不变。
5. 失败不落半条：模板不存在 404、时间格式 422、免打扰 409、时段外 409、重复时间 409、模板已归档 409，逐项核对当天安排数量。
6. 模板活动可推迟与跳过，状态与后端一致。

前端 `src/activity/TemplatePanel.test.tsx` 5 条：加载展示与编辑回填、空名称/非法时长校验与正常保存、归档后列表刷新与按钮禁用、从模板添加提交 `template_id` 与 `+08:00` 时间并刷新、后端 409 原因展示且不刷新。

模拟器验证（Pixel 7 API 36、小屏 720×1280 与 Android 12 API 31）见 `docs/day-8-verification.md`，截图 `docs/screenshots/46`–`62`。
