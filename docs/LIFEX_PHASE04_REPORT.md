# LifeX Phase 04 — Avatar / 六维属性 / 技能树 / 成就收藏 / Journey 交付报告

> 范围：玩家角色外观（Avatar）、六维属性成长、技能树升级、成就收藏扩展、Journey 人生时间系统，并把上述数据统一集成到 Home 首页。
> 双轨推进：云端 Supabase / Postgres 写增量 migration + RPC + RLS 并在真实库验收；`web/` 纯静态前端用 IndexedDB 做单机闭环。本轮未修改 0001–0010 历史 migration、未引入新依赖、未部署生产、未提交 git。

## 1. 基线核对（上库前只读确认）

| 项 | 真实现状 |
|---|---|
| 玩家主档 | `profiles` 已有 `display_name / persona_title / persona_level / persona_xp / avatar_url / bio`；角色信息与认证信息分离，本轮不另建档案主表 |
| 头像/属性/装备（0009） | `avatar_configs`(1:1)、`player_stats`(六维 int/str/vit/cha/wis/cre，0–100 默认 5)、`player_stat_logs`(attribute/delta/balance_after/source_type/source_id/note/created_at)、`player_equipment`(槽位 avatar/title/badge/consumable) |
| 技能域（0001+0006） | `skills`(name/category/level/xp/mastery/state/parent_skill_id/…)、`skill_relations`(前置)、`skill_records`(change_type/amount/note/recorded_at)；`quests.skill_id` 关联技能 |
| 成就域（0007） | `achievements`(code/title/description/icon/tier/source_type/source_id/unlocked_at/status)，已扩 `image_url / condition / is_custom`；原本无唯一约束，靠资格函数幂等查重 |
| 事件域 | `life_events`(title/entry_type/content/reflection/mood/tags/occurred_at)、`game_events` 系统日志、`xp_transactions` 经验流水 |
| 既有内部能力 | `apply_gold_transaction`(DEFINER，不授 authenticated)、`ensure_player_assets`、`apply_owner_rls(tbl)`、`set_updated_at()`；`complete_quest` 单事务已含绑技能累加 XP + 写技能记录 + 成就资格判定 |

## 2. 改动文件清单

### 2.1 云端迁移与测试

| 文件 | 说明 |
|---|---|
| `supabase/migrations/0011_avatar_skills_achievements_journey.sql` | `avatar_configs` 扩 5 个外观列；`skill_records` 加幂等列与唯一部分索引；`achievements` 扩隐藏/稀有度/收藏/关联事件列 + rarity check + code 唯一部分索引；新表 `journey_entries` + 补记触发器 + 更新时间触发器；`save_avatar / record_custom_achievement / toggle_favorite_achievement` 三 RPC；Journey 表 owner RLS；RPC 授权 |
| `scripts/db-0011-avatar-journey.mjs` | 真实库 Avatar/属性/技能幂等/成就/Journey/RLS 隔离测试；显式事务、savepoint 隔离预期异常、结束 rollback 不残留 |

### 2.2 web/ 本地单机层（IndexedDB）

| 文件 | 说明 |
|---|---|
| `web/src/storage/db.ts` | DB_VERSION 2→3；新增 `player_stats / player_stat_logs / journey_entries` 三个 store；Profile 扩 7 个外观字段；成就/技能记录扩稀有度、隐藏、收藏、关联事件、幂等键等接口；新增 `PlayerStatRecord / PlayerStatLogRecord / JourneyEntryRecord` 类型 |
| `web/src/lib/avatar/domain.ts` | 发型/发色/服装/配饰/背景五组预设选项、`AvatarLook`、空外观、外观组合描述 |
| `web/src/lib/stats/domain.ts` | 六维元数据（INT/STR/VIT/CHA/WIS/CRE）、关联技能类别、来源标签、日志/属性/看板 DTO、0–100 夹紧；含「非真实健康/智力/心理测量」口径注释 |
| `web/src/lib/journey/domain.ts` | 心情六态与表情、精力 1–5 标签、日键/今天键/解析/格式化、月历/周历网格、当日摘要、年度回顾聚合 |
| `web/src/lib/achievements/domain.ts` | 四档稀有度（common/rare/epic/legendary）与标签/配色；tier↔rarity 双向兼容映射；DTO 与自定义表单入参扩字段；预设目录补稀有度与条件文案 |
| `web/src/lib/skills/domain.ts` | 技能七大类目（学习/创造/事业/财富/健康/社交/自定义） |
| `web/src/storage/services.ts` | 外观保存/恢复；六维看板与成长记录；Journey 列表/保存/当日摘要/年度回顾；成就收藏翻转、自定义成就扩字段与事件校验；任务完成按绑定技能累加 XP 并以 `quest:<id>` 幂等键防重；Home 看板接真实钱包/财务摘要/六维 |
| `web/src/modules/profile/profile-board.tsx` | 外观组合 chips + 头像上传（500KB DataURL）+ 装备展示 + 六维属性与成长历史 + 基础信息/行为画像 |
| `web/src/modules/achievements/achievements-board.tsx` | 收藏置顶墙 / 已解锁 / 未解锁分组；稀有度徽章；收藏星标；详情 Dialog；隐藏成就；自定义表单（稀有度/关联事件/隐藏开关） |
| `web/src/modules/journey/journey-board.tsx` | 月历/周历切换；点日详情；心情/精力/日记表单；补记标记与记录时间；当日任务数/GOLD/事件统计；年度回顾四格 |
| `web/src/modules/skills/skill-form-dialog.tsx` | 分类由自由输入改为七类下拉；状态四态、父级技能、目标/条件 |
| `web/src/modules/home/home-board.tsx` | 接入真实 GOLD、钱包摘要卡、六维简览卡、Avatar 图片；人生日历热力纳入 Journey 记录日期 |
| `web/src/App.tsx` | Journey 懒加载 + `/journey` 路由 |
| `web/src/lib/navigation.ts` | 新增「人生旅程」入口；原「存档事件」更名 |

### 2.3 验收截图

| 文件 | 内容 |
|---|---|
| `docs/screenshots/07-home-phase04.png` | 移动端首页：Avatar/Lv/EXP/GOLD、六维、钱包摘要、技能与成就计数、人生日历 |
| `docs/screenshots/08-profile-avatar.png` | 档案页：头像、五组外观组合（选中态高亮 + 组合标签）、装备展示、六维属性 |
| `docs/screenshots/09-achievements.png` | 成就收藏墙：收藏置顶、已解锁/未解锁分组、稀有度徽章、锁定态与条件 |
| `docs/screenshots/10-journey.png` | 人生旅程：月历、当日心情/精力/日记、补记标记与记录时间、当日统计 |

## 3. 云端改动结构

### 3.1 Avatar 外观（扩 `avatar_configs`）

| 列 | 说明 |
|---|---|
| `hair_style / hair_color / outfit / accessory / background` | 五组 2D 预设外观组件键；可组合、可保存、可恢复；昵称/称号仍取 `profiles`，装备展示关联 `player_equipment` |

> 首版为 2D 预设外观，不开发 3D 编辑器。角色信息（外观/称号/等级）与 Supabase 认证信息分开管理。

### 3.2 六维属性（复用 0009 表）

| 表 | 关键字段 / 口径 |
|---|---|
| `player_stats` | `attr_int / attr_str / attr_vit / attr_cha / attr_wis / attr_cre`，0–100，默认 5 |
| `player_stat_logs` | `attribute / delta / balance_after / source_type`(quest/goal/skill/achievement/admin/manual) / `source_id / note / created_at` |

口径约束：属性只能由有效成长记录或明确的用户记录产生；**不存在任务完成后随机加属性的入口**；数值仅为游戏内成长记录口径，不构成对真实健康、智力或心理状态的测量。

### 3.3 技能树升级（扩 `skill_records`）

| 改动 | 说明 |
|---|---|
| `ref_id uuid` | 来源引用（如任务 id） |
| `idempotency_key text` | 幂等键；部分唯一索引 `skill_records_idem_uidx (user_id, idempotency_key) where idempotency_key is not null`，防止同一完成记录重复加技能经验 |
| `ref_id` 索引 | 按来源回溯成长记录 |

技能类别七类：学习 / 创造 / 事业 / 财富 / 健康 / 社交 / 自定义。完成绑定技能的任务后，按任务绑定技能累加 XP 并写技能记录；同一完成记录重复触发不重复加经验。

### 3.4 成就收藏（扩 `achievements`）

| 列 / 约束 | 说明 |
|---|---|
| `is_hidden boolean` | 隐藏成就 |
| `rarity text` | `common / rare / epic / legendary`，带 check 约束 |
| `is_favorite boolean` | 收藏星标 |
| `event_ref_id uuid → life_events on delete set null` | 关联人生事件 |
| `achievements_user_code_uidx` | 部分唯一索引 `(user_id, code) where code is not null`，防同一成就重复解锁 |
| 收藏索引 | `(user_id, is_favorite)` 便于收藏墙查询 |

### 3.5 Journey 人生旅程（新表 `journey_entries`）

| 字段 | 约束 / 说明 |
|---|---|
| `entry_date date` | 自然日；`unique(user_id, entry_date)` 同日仅一条 |
| `mood` | check：happy / calm / tired / anxious / sad / angry，可空 |
| `energy integer` | check 1–5，可空；不自动填充 |
| `diary text` | 日记，可空；**不自动生成虚假心情与日记** |
| `is_backfilled boolean` | 补记标记；触发器在 insert 时由服务端判定 `entry_date < current_date` 自动置真 |
| `recorded_at timestamptz` | 实际记录时间，与发生日区分，补记时可见 |
| `note jsonb / status / created_at / updated_at` | 备注、状态、时间戳 |

## 4. 云端 RPC

| RPC | 职责 | 关键校验 |
|---|---|---|
| `save_avatar` | 更新昵称/称号并 upsert 外观组合 | 归属 `profiles.id = auth.uid()`；空昵称不覆盖既有昵称/称号 |
| `record_custom_achievement` | 登记自定义成就（稀有度/隐藏/关联事件） | 归属校验；关联事件必须本人；空标题抛错；非法稀有度抛错；返回 `jsonb`；写系统事件 |
| `toggle_favorite_achievement(p_achievement_id uuid)` | 行锁翻转收藏 | 归属校验；他人不可操作 |

> 成就解锁条件由服务端资格判定校验，重复解锁由 code 唯一部分索引兜底；前端不得在调用前自行标记解锁。

## 5. RLS 与权限

- `journey_entries` 经 `apply_owner_rls` 开启本人读/写/改/删；跨账号不可见、不可写。
- 三个 RPC 一律以 `auth.uid()` 校验身份与归属，不信任客户端传入的归属 id；均 `grant execute to authenticated`。
- 内部记账/初始化函数不授予前端。

## 6. 真实库测试结果（`db-0011-avatar-journey.mjs`）

**结果：28 通过 / 0 失败**，结束 rollback，业务新表无测试残留。

| 分组 | 关键断言 |
|---|---|
| Avatar 保存恢复 | 保存返回成功；发型/发色/服装/配饰/背景落库；头像类型与 key 恢复；昵称/称号落主档且与认证信息分离；空昵称不覆盖既有值 |
| 六维属性 | 默认值全 5；成长记录可追溯（属性/增量/快照/来源/备注/时间） |
| 技能幂等 | 同一完成记录重复触发，技能成长记录仅 1 条，未重复加经验 |
| 自定义成就 | 登记成功；稀有度/关联事件/隐藏标记落库；解锁写系统事件；空标题、非法稀有度、关联他人事件被拦截；预设 code 唯一防重 |
| 收藏翻转 | 首次收藏为真，再次翻转为假；他人不可操作 |
| Journey | 当日记录非补记且记录时间落库；历史日期由服务端标记补记；同日唯一；心情/精力约束生效 |
| RLS 隔离 | A 读不到 B 的头像配置/成就/旅程记录；不能越权插入 |

## 7. web/ 本地单机层验收（真机浏览器）

预览视口 669×864（移动端），生产构建 `tsc -b && vite build` 通过；控制台无 error。

| 验收项 | 真机结果 |
|---|---|
| Avatar 保存/恢复 | 选「长发 / 金色 / 长袍」保存，刷新后本地库 `hairStyle=long / hairColor=blond / outfit=robe` 正确恢复；选中态高亮，头像下显示组合标签 |
| 装备关联 | 档案「已装备」区读取背包已装备物品；空态提示在背包设为已装备后展示 |
| 六维属性 | 六维默认 5/100；展示维度释义与关联类别；口径标注「游戏内成长记录，不代表真实健康/智力/心理测量」；成长历史按记录回溯 |
| 技能树 | 七类下拉；四态；父级技能；卡片展示等级/XP/记录数；创建「视频剪辑 · 创造」落库 `exploring / Lv1 / 0XP` |
| 技能成长防重 | 任务完成按绑定技能累加 XP，幂等键 `quest:<questId>`，重复完成不重复加经验（services 层；云端 28 项断言覆盖防重） |
| 成就收藏墙 | 收藏置顶；已解锁/未解锁分组；四档稀有度徽章；隐藏开关；详情 Dialog；自定义成就落库 epic / isCustom；收藏翻转 `isFavorite=true` 落库 |
| Journey 日历 | 月历/周历切换；点日查看当天全部真实记录；当日记录 `isBackfilled=false`；历史补记 `isBackfilled=true` 并记录实际 `recordedAt`；同日唯一；心情/精力可留空，不自动生成 |
| 当日统计 | 完成任务数、获得 GOLD、人生事件数取自真实记录；年度回顾四格（记录天数/日记条数/补记条数/平均精力）由真实条目聚合 |
| Home 集成 | Avatar、Lv、EXP、GOLD、钱包摘要、六维、今日任务、人生日历、技能、成就、最近事件均来自本地真实库；日历热力纳入 Journey 记录日期（点亮 2 格） |
| 视图适配 | 各页移动端单列布局；抽屉导航可达档案/旅程/技能/成就等模块 |

## 8. 双栈差异与边界（如实标注）

| 能力 | 云端（Supabase / Postgres） | web/ 本地单机（IndexedDB） |
|---|---|---|
| 鉴权与归属 | Supabase Auth + RLS，跨账号隔离 | 本地单用户，归属校验简化为「存在即本人」 |
| 属性成长 | 服务端记录来源/快照，受 RPC 与约束保护 | 本地记录来源与快照；无服务端鉴权与并发约束 |
| 成就解锁 | 服务端资格判定 + code 唯一索引防重 | 预设达标在本地判定；自定义成就直接落库；防重口径待回云端时由 RLS/RPC 接管 |
| 技能经验防重 | 幂等部分唯一索引兜底 | 本地以幂等键查重；IndexedDB 非跨表真事务 |
| 图片存储 | 待接对象存储 | 本地 DataURL（500KB 限制），不进云端对象存储 |
| 事务/并发 | 单事务、行锁、并发安全由云端保障 | 顺序写入；无行锁与并发双花防护 |
| 补记口径 | 触发器服务端判定 `entry_date < current_date` | 保存时按发生日与当天比较判定，记录实际时间 |

> 架构路线 A（纯静态单机）/ B（回云端 SaaS）/ C（单机 + 可替换存储层）尚未由产品拍板；本轮按既定双轨推进：云端表/RPC/RLS/事务在真实库验收，web/ 提供可离线闭环。

## 9. 未接入与待产品拍板

| 项 | 现状 | 待决 |
|---|---|---|
| 六维 ↔ 技能类别映射 | 首版按既有映射落地（INT→学习、STR/VIT→健康、CHA→社交、WIS→学习/事业、CRE→创造） | 映射细则是否调整 |
| 稀有度与旧 tier 并轨 | 保留 bronze/silver/gold/platinum 兼容展示，新增 common/rare/epic/legendary；创建时由 rarity 回写 tier 保持一致 | 两套体系最终是否合并为单一口径 |
| Journey 统计口径 | 年度回顾按记录天数/日记/补记/平均精力聚合 | 心情分布、周/月趋势、年度总结文案口径 |
| 3D 角色编辑器 | 首版 2D 预设外观组合 | 是否引入 3D 捏脸/换装 |
| 头像对象存储 | 本地 DataURL | 云端 Storage 上传与 CDN 接入 |
| 技能父子/前置编排 | 父子技能与前置关系字段就位 | 前置技能未达成时的解锁/锁定交互细则 |

## 10. 回滚说明

0011 为纯增量，回滚不影响 0001–0010。建议顺序：

```sql
-- 1. 收回 RPC 授权并删除函数
drop function if exists public.toggle_favorite_achievement(uuid);
drop function if exists public.record_custom_achievement(text, text, text, text, text, uuid, boolean);
drop function if exists public.save_avatar(text, text, text, text, text, text, text, text, text);

-- 2. 删除 Journey 表（级联索引/触发器/约束）
drop table if exists public.journey_entries cascade;

-- 3. 回退 achievements / skill_records / avatar_configs 扩列（按需）
--    移除本轮新增列、唯一部分索引与 check 约束；历史行数据保留与否按迁移策略决定。
```

web/ 本地层回滚：移除 `App.tsx` 的 `/journey` 路由与懒加载、`navigation.ts` 旅程项、`modules/journey`、`lib/avatar|stats|journey`，并将 `db.ts` 的 DB_VERSION 与 store 列表还原（注意：降版本后旧本地库需清 IndexedDB 重建）。

## 11. 验收对照（任务书第七节）

- Avatar 能保存和恢复：五组外观组合落库并刷新恢复，头像上传本地 DataURL。
- 角色装备能正确关联：档案装备区读取背包已装备物品。
- 技能成长有真实记录：技能 XP 与成长记录来自绑定任务，幂等键防重复累加。
- 成就只能合法解锁：服务端资格判定 + code 唯一索引；自定义成就校验归属/标题/稀有度/关联事件。
- 日历数据正确：月/周日历、当日心情/精力/日记/统计、年度回顾均由真实条目聚合。
- 历史记录能查询：点日查看当天记录；补记标注发生日与实际记录时间。
- RLS 隔离：云端三表本人策略，跨账号读写拒绝（28 项断言覆盖）。
- 移动端适配：各页单列响应式，669 视口验收通过。
- 生产构建通过：`npm run build`（`tsc -b && vite build`）exit 0。

完成后停止；未部署生产、未提交 git。
