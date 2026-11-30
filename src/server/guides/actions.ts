"use server";

import { createSupabaseServer } from "@/server/supabase/server";
import { removeStorageObjects } from "@/server/supabase/storage";
import {
  GUIDE_CATEGORIES,
  GUIDE_STATUSES,
  type GuideFormInput,
  type GuideCategory,
  type GuideStatus,
  type RelatedTargetType,
} from "@/lib/guides/domain";

type ActionResult = { ok: boolean; error?: string };

const RELATED_TYPES: RelatedTargetType[] = ["goal", "skill", "quest", "achievement", "life_event"];

interface NormalizedGuideInput {
  title: string;
  scenario: string;
  coreContent: Record<string, unknown> | null;
  steps: Record<string, unknown> | null;
  pitfalls: string;
  summary: string;
  resources: string[];
  category: GuideCategory;
  tags: string[];
  coverUrl: string;
  publishStatus: GuideStatus;
  linked: Record<RelatedTargetType, string[]>;
}

function splitCsv(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

interface OwnedIds {
  goal: Set<string>;
  skill: Set<string>;
  quest: Set<string>;
  achievement: Set<string>;
  life_event: Set<string>;
}

async function loadOwnedIds(supabase: Awaited<ReturnType<typeof createSupabaseServer>>, userId: string): Promise<OwnedIds> {
  const [
    { data: goals },
    { data: skills },
    { data: quests },
    { data: achievements },
    { data: events },
  ] = await Promise.all([
    supabase.from("goals").select("id").eq("user_id", userId),
    supabase.from("skills").select("id").eq("user_id", userId),
    supabase.from("quests").select("id").eq("user_id", userId),
    supabase.from("achievements").select("id").eq("user_id", userId),
    supabase.from("life_events").select("id").eq("user_id", userId),
  ]);
  return {
    goal: new Set((goals ?? []).map((g) => g.id as string)),
    skill: new Set((skills ?? []).map((s) => s.id as string)),
    quest: new Set((quests ?? []).map((q) => q.id as string)),
    achievement: new Set((achievements ?? []).map((a) => a.id as string)),
    life_event: new Set((events ?? []).map((e) => e.id as string)),
  };
}

function validateInput(input: GuideFormInput, owned: OwnedIds) {
  const title = input.title.trim();
  if (!title) return { error: "攻略标题不能为空。" };
  if (title.length > 120) return { error: "攻略标题不能超过 120 字。" };

  if (!GUIDE_CATEGORIES.includes(input.category)) return { error: "攻略分类无效。" };
  if (!GUIDE_STATUSES.includes(input.publishStatus)) return { error: "发布状态无效。" };

  const linked = {} as NormalizedGuideInput["linked"];
  for (const type of RELATED_TYPES) {
    const allowed = owned[type];
    linked[type] = (input.linked[type] ?? []).filter((id) => allowed.has(id));
  }

  return {
    normalized: {
      title,
      scenario: input.scenario.trim(),
      coreContent: input.coreContent,
      steps: input.steps,
      pitfalls: input.pitfalls.trim(),
      summary: input.summary.trim(),
      resources: splitCsv(input.resources),
      category: input.category,
      tags: splitCsv(input.tags),
      coverUrl: input.coverUrl,
      publishStatus: input.publishStatus,
      linked,
    },
  };
}

/** 同步攻略与目标 / 技能 / 任务 / 成就 / 事件的关联（先清后建，归属校验已在前置完成）。 */
async function syncGuideRelations(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  userId: string,
  guideId: string,
  linked: NormalizedGuideInput["linked"],
) {
  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", userId)
    .eq("source_type", "guide")
    .eq("source_id", guideId);

  const rows: {
    user_id: string;
    source_type: string;
    source_id: string;
    target_type: string;
    target_id: string;
    relation: string;
  }[] = [];
  for (const type of RELATED_TYPES) {
    for (const targetId of linked[type]) {
      rows.push({
        user_id: userId,
        source_type: "guide",
        source_id: guideId,
        target_type: type,
        target_id: targetId,
        relation: "referenced_in",
      });
    }
  }
  if (rows.length > 0) await supabase.from("entity_relations").insert(rows);
}

/** 创建攻略。 */
export async function createGuideAction(input: GuideFormInput): Promise<ActionResult & { id?: string }> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const owned = await loadOwnedIds(supabase, user.id);
  const { error, normalized } = validateInput(input, owned);
  if (error || !normalized) return { ok: false, error };

  const slug = `guide-${crypto.randomUUID()}`;
  const { data: created, error: insertError } = await supabase
    .from("guides")
    .insert({
      slug,
      title: normalized.title,
      scenario: normalized.scenario || null,
      core_content: normalized.coreContent,
      steps: normalized.steps,
      pitfalls: normalized.pitfalls || null,
      summary: normalized.summary || null,
      resources: normalized.resources,
      category: normalized.category,
      tags: normalized.tags,
      cover_url: normalized.coverUrl || null,
      publish_status: normalized.publishStatus,
      created_by: user.id,
      status: "active",
    })
    .select("id")
    .single();

  if (insertError || !created) return { ok: false, error: `攻略创建失败：${insertError?.message ?? "未知错误"}` };

  await syncGuideRelations(supabase, user.id, created.id as string, normalized.linked);
  return { ok: true, id: created.id as string };
}

/** 编辑攻略。 */
export async function updateGuideAction(guideId: string, input: GuideFormInput): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase
    .from("guides")
    .select("id, created_by, cover_url")
    .eq("id", guideId)
    .single();
  if (!existing || existing.created_by !== user.id) return { ok: false, error: "攻略不存在或无权修改。" };
  const previousCover = (existing.cover_url as string | null) ?? null;

  const owned = await loadOwnedIds(supabase, user.id);
  const { error, normalized } = validateInput(input, owned);
  if (error || !normalized) return { ok: false, error };

  const { error: updateError } = await supabase
    .from("guides")
    .update({
      title: normalized.title,
      scenario: normalized.scenario || null,
      core_content: normalized.coreContent,
      steps: normalized.steps,
      pitfalls: normalized.pitfalls || null,
      summary: normalized.summary || null,
      resources: normalized.resources,
      category: normalized.category,
      tags: normalized.tags,
      cover_url: normalized.coverUrl || null,
      publish_status: normalized.publishStatus,
    })
    .eq("id", guideId)
    .eq("created_by", user.id);

  if (updateError) return { ok: false, error: `攻略更新失败：${updateError.message}` };

  // 更换或移除封面时，回收被替换的旧封面对象
  if (previousCover && previousCover !== normalized.coverUrl) {
    await removeStorageObjects(supabase, [previousCover]);
  }

  await syncGuideRelations(supabase, user.id, guideId, normalized.linked);
  return { ok: true };
}

/** 删除攻略：清理关联、附件记录后删除攻略行（存储对象由后续维护回收）。 */
export async function deleteGuideAction(guideId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase
    .from("guides")
    .select("id, created_by, cover_url")
    .eq("id", guideId)
    .single();
  if (!existing || existing.created_by !== user.id) return { ok: false, error: "攻略不存在或无权删除。" };

  // 删行前取封面与附件存储路径，供级联回收私有桶对象
  const { data: attachmentRows } = await supabase
    .from("attachments")
    .select("storage_path")
    .eq("user_id", user.id)
    .eq("owner_type", "guide")
    .eq("owner_id", guideId);
  const storagePaths = [
    (existing.cover_url as string | null) ?? null,
    ...(attachmentRows ?? []).map((r) => r.storage_path as string),
  ].filter((p): p is string => Boolean(p));

  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", user.id)
    .eq("source_type", "guide")
    .eq("source_id", guideId);
  await supabase
    .from("attachments")
    .delete()
    .eq("user_id", user.id)
    .eq("owner_type", "guide")
    .eq("owner_id", guideId);

  const { error: deleteError } = await supabase
    .from("guides")
    .delete()
    .eq("id", guideId)
    .eq("created_by", user.id);

  if (deleteError) return { ok: false, error: `攻略删除失败：${deleteError.message}` };

  await removeStorageObjects(supabase, storagePaths);
  return { ok: true };
}
