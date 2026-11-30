-- =============================================================================
-- LIFEQUEST 阶段 4D · GUIDES 人生攻略 / ARCHIVE 人生存档
-- 说明：
--  - guides 补充适用场景、核心内容、操作步骤、踩坑记录、经验总结、相关资源、发布状态；
--  - 攻略关联目标 / 技能 / 任务 / 成就 / 事件走 entity_relations；
--  - 人生事件（life_events）作为存档时间线主体，图片附件走 attachments + 私有桶；
--  - 所有私人内容沿用阶段 2 owner RLS：服务端装配与动作均带 user_id / created_by 归属校验。
-- 规则口径：攻略草稿可先存后发；存档事件可编辑 / 删除；不引入任何扣减或降级逻辑。
-- =============================================================================

-- 1. 攻略表补充结构化字段 -------------------------------------------------------
alter table public.guides
  add column if not exists scenario       text,
  add column if not exists core_content   jsonb,
  add column if not exists steps          jsonb,
  add column if not exists pitfalls       text,
  add column if not exists summary        text,
  add column if not exists resources      jsonb,
  add column if not exists publish_status text not null default 'draft';

alter table public.guides drop constraint if exists guides_publish_status_check;
alter table public.guides add constraint guides_publish_status_check
  check (publish_status in ('draft', 'published'));

-- 2. 人生事件分类取值约束（存档时间线类型） ------------------------------------
alter table public.life_events drop constraint if exists life_events_entry_type_check;
alter table public.life_events add constraint life_events_entry_type_check
  check (entry_type in ('journal', 'event', 'experience', 'lesson'));

-- 3. 关系与附件归属说明 --------------------------------------------------------
-- entity_relations：
--   攻略关联：source_type='guide', source_id=guide.id,
--             target_type ∈ ('goal','skill','quest','achievement','life_event'), target_id=…
--   存档关联：source_type='life_event', source_id=event.id, 同上 target 类型集合。
-- attachments：owner_type='guide' | 'life_event'，owner_id 对应记录主键；
--   存储对象位于私有桶 'attachments'，读取时由服务端签发短时签名 URL。

-- 4. RLS 复核（0001 已为 attachments / life_events 开启 owner 策略；guides 私有 owner + 系统模板可读）
-- 本迁移不放开任何跨用户读写；系统模板仍仅对已认证用户只读可见。
