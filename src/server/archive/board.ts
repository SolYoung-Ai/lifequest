import { createSupabaseServer } from "@/server/supabase/server";
import { resolveSignedUrls } from "@/server/supabase/storage";
import {
  EVENT_TYPES,
  type ArchiveBoardDTO,
  type ArchiveEventDTO,
  type EventType,
} from "@/lib/archive/domain";

/**
 * ARCHIVE 看板数据装配：读取当前用户的人生事件、附件签名链接与关联对象，
 * 服务端组装后下发；时间线数据全部来自真实行记录。
 */

type EventRow = {
  id: string;
  title: string;
  entry_type: string;
  reflection: string | null;
  mood: string | null;
  occurred_at: string;
  tags: string[] | null;
};

type RelationRow = {
  source_id: string;
  target_type: string;
  target_id: string;
};

type AttachmentRow = {
  id: string;
  owner_id: string;
  storage_path: string;
  caption: string | null;
};

function asEventType(value: string): EventType {
  return (EVENT_TYPES as readonly string[]).includes(value) ? (value as EventType) : "journal";
}

export async function getArchiveBoard(): Promise<ArchiveBoardDTO | null> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [
    { data: eventRows },
    { data: goalRows },
    { data: skillRows },
    { data: questRows },
    { data: achievementRows },
    { data: selfEventRows },
    { data: relationRows },
    { data: attachmentRows },
  ] = await Promise.all([
    supabase
      .from("life_events")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("occurred_at", { ascending: false }),
    supabase.from("goals").select("id, title").eq("user_id", user.id),
    supabase.from("skills").select("id, name").eq("user_id", user.id),
    supabase.from("quests").select("id, title").eq("user_id", user.id),
    supabase.from("achievements").select("id, title").eq("user_id", user.id),
    supabase.from("life_events").select("id, title").eq("user_id", user.id),
    supabase
      .from("entity_relations")
      .select("source_id, target_type, target_id")
      .eq("user_id", user.id)
      .eq("source_type", "life_event"),
    supabase
      .from("attachments")
      .select("id, owner_id, storage_path, caption")
      .eq("user_id", user.id)
      .eq("owner_type", "life_event"),
  ]);

  const optionMaps: Record<string, Map<string, string>> = {
    goal: new Map<string, string>((goalRows ?? []).map((g) => [g.id as string, g.title as string])),
    skill: new Map<string, string>((skillRows ?? []).map((s) => [s.id as string, s.name as string])),
    quest: new Map<string, string>((questRows ?? []).map((q) => [q.id as string, q.title as string])),
    achievement: new Map<string, string>((achievementRows ?? []).map((a) => [a.id as string, a.title as string])),
    life_event: new Map<string, string>((selfEventRows ?? []).map((e) => [e.id as string, e.title as string])),
  };

  const relationsByEvent = new Map<string, RelationRow[]>();
  for (const rel of relationRows ?? []) {
    const list = relationsByEvent.get(rel.source_id as string) ?? [];
    list.push(rel as RelationRow);
    relationsByEvent.set(rel.source_id as string, list);
  }

  const attachmentsByEvent = new Map<string, AttachmentRow[]>();
  for (const att of attachmentRows ?? []) {
    const list = attachmentsByEvent.get(att.owner_id as string) ?? [];
    list.push(att as AttachmentRow);
    attachmentsByEvent.set(att.owner_id as string, list);
  }

  const signedUrls = await resolveSignedUrls(
    supabase,
    (attachmentRows ?? []).map((a) => a.storage_path as string),
  );

  const events: ArchiveEventDTO[] = (eventRows ?? []).map((row: EventRow) => ({
    id: row.id,
    title: row.title,
    entryType: asEventType(row.entry_type),
    reflection: row.reflection,
    mood: row.mood,
    occurredAt: row.occurred_at,
    tags: row.tags ?? [],
    relations: (relationsByEvent.get(row.id) ?? []).map((rel) => ({
      type: rel.target_type as ArchiveEventDTO["relations"][number]["type"],
      id: rel.target_id,
      title: optionMaps[rel.target_type]?.get(rel.target_id) ?? "未关联对象",
    })),
    attachments: (attachmentsByEvent.get(row.id) ?? []).map((att) => ({
      id: att.id,
      url: signedUrls.get(att.storage_path) ?? "",
      caption: att.caption,
    })),
  }));

  return {
    events,
    goals: (goalRows ?? []).map((g) => ({ id: g.id as string, title: g.title as string })),
    skills: (skillRows ?? []).map((s) => ({ id: s.id as string, title: s.name as string })),
    quests: (questRows ?? []).map((q) => ({ id: q.id as string, title: q.title as string })),
    achievements: (achievementRows ?? []).map((a) => ({ id: a.id as string, title: a.title as string })),
    eventOptions: (selfEventRows ?? []).map((e) => ({ id: e.id as string, title: e.title as string })),
  };
}
