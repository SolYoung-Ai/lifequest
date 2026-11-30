# LIFEQUEST 阶段 4D · GUIDES 人生攻略 / ARCHIVE 人生存档

> 攻略以 TipTap 富文本沉淀方法与经验；存档以时间线记录重要经历。两类内容全部读写 Supabase 真实行数据，图片走私有 Storage 桶，私人内容按 owner 隔离。

## 1. 文件地图

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 攻略领域模型 | `src/lib/guides/domain.ts` | 分类 / 发布状态枚举、攻略 DTO、表单入参、看板 DTO |
| 存档领域模型 | `src/lib/archive/domain.ts` | 事件分类枚举、存档事件 DTO、表单入参、看板 DTO |
| 存储签名工具 | `src/server/supabase/storage.ts` | 为私有桶附件路径批量签发短时签名 URL |
| 攻略服务端装配 | `src/server/guides/board.ts` | 读取私人攻略、关联标题、附件签名链接并组装 DTO |
| 攻略服务端动作 | `src/server/guides/actions.ts` | 创建 / 编辑 / 删除攻略；关联对象同步；归属校验 |
| 存档服务端装配 | `src/server/archive/board.ts` | 读取人生事件、附件签名链接与关联对象 |
| 存档服务端动作 | `src/server/archive/actions.ts` | 创建 / 编辑 / 删除事件；附件记录与关联对象同步 |
| 富文本编辑器 | `src/components/ui/rich-text-editor.tsx` | TipTap 编辑器（可编辑 / 只读），工具栏含加粗、斜体、标题、有序 / 无序列表、引用、代码块、链接、图片 |
| 通用关联选择器 | `src/components/features/shared/relation-picker.tsx` | 按类型分组勾选目标 / 技能 / 任务 / 成就 / 事件，攻略与存档复用 |
| 攻略前端 | `src/components/features/guides/guides-board.tsx` | 搜索、分类 / 状态筛选、攻略卡片、删除确认 |
| 攻略编辑弹窗 | `src/components/features/guides/guide-editor-dialog.tsx` | 结构化字段 + 双富文本板块 + 封面上传 + 关联对象 |
| 存档前端 | `src/components/features/archive/archive-timeline.tsx` | 按年月归拢的时间线、年份 / 月份 / 类型筛选、搜索、删除确认 |
| 存档编辑弹窗 | `src/components/features/archive/event-editor-dialog.tsx` | 事件字段、多图上传、关联对象 |
| 数据层 | `supabase/migrations/0008_guides_archive.sql` | 攻略补列与发布状态约束；事件分类约束；关系与附件口径说明 |

## 2. 攻略数据结构

每份攻略落库字段与板块对应：

| 板块 / 属性 | 落库字段 |
| --- | --- |
| 标题 | `guides.title` |
| 适用场景 | `guides.scenario` |
| 核心内容 | `guides.core_content`（TipTap JSON） |
| 操作步骤 | `guides.steps`（TipTap JSON） |
| 踩坑记录 | `guides.pitfalls` |
| 经验总结 | `guides.summary` |
| 相关资源 | `guides.resources`（文本数组） |
| 标签 | `guides.tags`（文本数组） |
| 分类 | `guides.category`：职业成长 / 技能提升 / 财务健康 / 身心状态 / 关系联结 / 效率方法 / 生活方式 / 其他 |
| 搜索 | 服务端读取后前端按标题、场景、标签匹配 |
| 草稿 / 发布 | `guides.publish_status`：`draft` / `published` |
| 封面图 | `guides.cover_url`（Storage 对象路径） |
| 关联对象 | `entity_relations`：`source_type='guide'`，目标类型 goal / skill / quest / achievement / life_event |

## 3. 存档数据结构

| 属性 | 落库字段 |
| --- | --- |
| 事件标题 | `life_events.title` |
| 事件分类 | `life_events.entry_type`：日记 / 事件 / 经历 / 复盘 |
| 发生时间 | `life_events.occurred_at` |
| 文字记录 | `life_events.reflection` |
| 心情 | `life_events.mood`（可选） |
| 标签 | `life_events.tags`（文本数组） |
| 图片附件 | `attachments`：`owner_type='life_event'`，`storage_path` 指向私有桶对象 |
| 关联对象 | `entity_relations`：`source_type='life_event'`，目标类型同攻略 |

筛选：年份 / 月份由 `occurred_at` 派生；类型按 `entry_type`；搜索匹配标题、记录与标签。

## 4. 图片与权限口径

- **上传路径**：浏览器端经 Supabase 浏览器客户端上传到私有桶 `attachments`，路径形如 `<owner_type>/<uuid>.<ext>`；不落公开地址。
- **读取路径**：服务端装配时批量 `createSignedUrls` 签发 1 小时有效签名链接，前端只拿到临时 URL；刷新后重新装配，链接仍可访问。
- **归属校验**：服务端动作先 `auth.getUser()`，再按 `created_by`（攻略）或 `user_id`（事件）核对归属；RLS owner 策略兜底，跨用户读写被拒绝。
- **删除清理**：删除攻略 / 事件时同步清理 `entity_relations` 与 `attachments` 记录；私有桶内对象由后续维护回收，不影响库内一致性。

## 5. 验收对照

| 验收点 | 落地情况 |
| --- | --- |
| 创建攻略后能正常编辑 | 攻略行落库后进入编辑态回填全部字段与关联，保存走 `updateGuideAction` |
| 图片刷新后仍能显示 | 图片存私有桶，附件记录落库；读取时服务端签发签名 URL，刷新重渲染一致 |
| 时间线关联真实业务数据 | 事件关联目标 / 技能 / 任务 / 成就 / 事件，标题由服务端装配映射 |
| 搜索和筛选有效 | 攻略：标题 / 场景 / 标签搜索 + 分类 / 状态筛选；存档：标题 / 记录 / 标签搜索 + 年 / 月 / 类型筛选 |
| 用户之间不能访问彼此内容 | 服务端装配与动作均带归属过滤；RLS owner 策略兜底 |
| 富文本能力 | 标题、正文、段落、有序 / 无序列表、图片、代码块、引用、链接均由 TipTap 扩展支持 |

## 6. 验证与已知限制

- `tsc --noEmit` 通过；`next build` 生产构建通过（`/app/guides` 首载 316 kB、`/app/archive` 首载 181 kB，TipTap 体积集中在攻略页）。
- 迁移 0008 已应用远端库；攻略 7 个新列、两个 CHECK 约束、四张表 RLS 启用状态已远端核对。
- 真实登录态端到端落库仍受 Supabase 免费档发信限流与邮箱确认开关阻塞，未在真实会话下端到端实测；本阶段以类型检查、生产构建、远端 schema / RLS 核对作为验证兜底。
- 攻略正文 / 步骤以 TipTap JSON 存储；只读预览在前端用不可编辑编辑器重新渲染，未额外落 HTML 副本。
