"use server";

import { createSupabaseServer } from "@/server/supabase/server";
import { removeStorageObjects } from "@/server/supabase/storage";
import { EVENT_TYPES, type EventFormInput, type EventType } from "@/lib/archive/domain";

type ActionResult = { ok: boolean; error?: string };

const RELATED_TYPES = ["goal", "skill", "quest", "achievement", "life_event"] as const;
type RelatedType = (typeof RELATED_TYPES)[number];

interface NormalizedEventInput {
  title: string;
  entryType: EventType;
  reflection: string;
  mood: string;
  occurredAt: string;
  tags: string[];
  imagePaths: string[];
  linked: Record<RelatedType, string[]>;
}

function parseOccurredAt(raw: string): { value: string | null; error?: string } {
  if (!raw || !raw.trim()) return { value: null };
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return { value: null, error: "发生时间不是有效日期。" };
  return { value: date.toISOString() };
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

function validateInput(input: EventFormInput, owned: OwnedIds) {
  const title = input.title.trim();
  if (!title) return { error: "事件标题不能为空。" };
  if (title.length > 120) return { error: "事件标题不能超过 120 字。" };
  if (!EVENT_TYPES.includes(input.entryType)) return { error: "事件分类无效。" };

  const occurred = parseOccurredAt(input.occurredAt);
  if (occurred.error) return { error: occurred.error };

  const linked = {} as NormalizedEventInput["linked"];
  for (const type of RELATED_TYPES) {
    linked[type] = (input.linked[type] ?? []).filter((id) => owned[type].has(id));
  }

  return {
    normalized: {
      title,
      entryType: input.entryType,
      reflection: input.reflection.trim(),
      mood: input.mood.trim(),
      occurredAt: occurred.value,
      tags: input.tags
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      imagePaths: input.imagePaths,
      linked,
    },
  };
}

async function syncEventRelations(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  userId: string,
  eventId: string,
  linked: NormalizedEventInput["linked"],
) {
  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", userId)
    .eq("source_type", "life_event")
    .eq("source_id", eventId);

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
        source_type: "life_event",
        source_id: eventId,
        target_type: type,
        target_id: targetId,
        relation: "relates_to",
      });
    }
  }
  if (rows.length > 0) await supabase.from("entity_relations").insert(rows);
}

/** 记录一条存档事件。 */
export async function createEventAction(input: EventFormInput): Promise<ActionResult & { id?: string }> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const owned = await loadOwnedIds(supabase, user.id);
  const { error, normalized } = validateInput(input, owned);
  if (error || !normalized) return { ok: false, error };

  const { data: created, error: insertError } = await supabase
    .from("life_events")
    .insert({
      user_id: user.id,
      title: normalized.title,
      entry_type: normalized.entryType,
      reflection: normalized.reflection || null,
      mood: normalized.mood || null,
      occurred_at: normalized.occurredAt,
      tags: normalized.tags,
      status: "active",
    })
    .select("id")
    .single();

  if (insertError || !created) return { ok: false, error: `事件创建失败：${insertError?.message ?? "未知错误"}` };

  if (normalized.imagePaths.length > 0) {
    await supabase.from("attachments").insert(
      normalized.imagePaths.map((path) => ({
        user_id: user.id,
        owner_type: "life_event",
        owner_id: created.id,
        storage_path: path,
        media_type: "image",
      })),
    );
  }

  await syncEventRelations(supabase, user.id, created.id as string, normalized.linked);
  return { ok: true, id: created.id as string };
}

/** 编辑存档事件。 */
export async function updateEventAction(eventId: string, input: EventFormInput): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase
    .from("life_events")
    .select("id, user_id")
    .eq("id", eventId)
    .single();
  if (!existing || existing.user_id !== user.id) return { ok: false, error: "事件不存在或无权修改。" };

  const owned = await loadOwnedIds(supabase, user.id);
  const { error, normalized } = validateInput(input, owned);
  if (error || !normalized) return { ok: false, error };

  const { error: updateError } = await supabase
    .from("life_events")
    .update({
      title: normalized.title,
      entry_type: normalized.entryType,
      reflection: normalized.reflection || null,
      mood: normalized.mood || null,
      occurred_at: normalized.occurredAt,
      tags: normalized.tags,
    })
    .eq("id", eventId)
    .eq("user_id", user.id);

  if (updateError) return { ok: false, error: `事件更新失败：${updateError.message}` };

  // 附件：先取旧路径，清空记录后按表单回传路径重建；被移除的图片级联删除桶内对象
  const { data: oldAttachmentRows } = await supabase
    .from("attachments")
    .select("storage_path")
    .eq("user_id", user.id)
    .eq("owner_type", "life_event")
    .eq("owner_id", eventId);
  const oldPaths = (oldAttachmentRows ?? []).map((r) => r.storage_path as string);
  const removedPaths = oldPaths.filter((p) => !normalized.imagePaths.includes(p));

  await supabase
    .from("attachments")
    .delete()
    .eq("user_id", user.id)
    .eq("owner_type", "life_event")
    .eq("owner_id", eventId);
  if (normalized.imagePaths.length > 0) {
    await supabase.from("attachments").insert(
      normalized.imagePaths.map((path) => ({
        user_id: user.id,
        owner_type: "life_event",
        owner_id: eventId,
        storage_path: path,
        media_type: "image",
      })),
    );
  }
  await removeStorageObjects(supabase, removedPaths);

  await syncEventRelations(supabase, user.id, eventId, normalized.linked);
  return { ok: true };
}

/** 删除存档事件：清理关联与附件记录后删除事件行。 */
export async function deleteEventAction(eventId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase
    .from("life_events")
    .select("id, user_id")
    .eq("id", eventId)
    .single();
  if (!existing || existing.user_id !== user.id) return { ok: false, error: "事件不存在或无权删除。" };

  // 删行前先取附件存储路径，供级联回收私有桶对象
  const { data: attachmentRows } = await supabase
    .from("attachments")
    .select("storage_path")
    .eq("user_id", user.id)
    .eq("owner_type", "life_event")
    .eq("owner_id", eventId);
  const attachmentPaths = (attachmentRows ?? []).map((r) => r.storage_path as string);

  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", user.id)
    .eq("source_type", "life_event")
    .eq("source_id", eventId);
  await supabase
    .from("attachments")
    .delete()
    .eq("user_id", user.id)
    .eq("owner_type", "life_event")
    .eq("owner_id", eventId);

  const { error: deleteError } = await supabase
    .from("life_events")
    .delete()
    .eq("id", eventId)
    .eq("user_id", user.id);

  if (deleteError) return { ok: false, error: `事件删除失败：${deleteError.message}` };

  await removeStorageObjects(supabase, attachmentPaths);
  return { ok: true };
}
