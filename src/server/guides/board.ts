import { createSupabaseServer } from "@/server/supabase/server";
import { resolveSignedUrls } from "@/server/supabase/storage";
import {
  GUIDE_CATEGORIES,
  GUIDE_STATUSES,
  type GuideBoardDTO,
  type GuideCategory,
  type GuideDTO,
  type GuideStatus,
} from "@/lib/guides/domain";

/**
 * GUIDES 看板数据装配：读取当前用户的私人攻略、关联标题与附件签名链接，
 * 服务端组装后下发；正文、标签、状态、资源均来自真实行数据。
 */

type GuideRow = {
  id: string;
  title: string;
  scenario: string | null;
  core_content: Record<string, unknown> | null;
  steps: Record<string, unknown> | null;
  pitfalls: string | null;
  summary: string | null;
  resources: string[] | null;
  category: string;
  tags: string[] | null;
  cover_url: string | null;
  publish_status: string;
  created_at: string;
  updated_at: string;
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

function asCategory(value: string): GuideCategory {
  return (GUIDE_CATEGORIES as readonly string[]).includes(value) ? (value as GuideCategory) : "other";
}

function asStatus(value: string): GuideStatus {
  return (GUIDE_STATUSES as readonly string[]).includes(value) ? (value as GuideStatus) : "draft";
}

function splitCsv(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function getGuideBoard(): Promise<GuideBoardDTO | null> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [
    { data: guideRows },
    { data: goalRows },
    { data: skillRows },
    { data: questRows },
    { data: achievementRows },
    { data: eventRows },
    { data: relationRows },
    { data: attachmentRows },
  ] = await Promise.all([
    supabase.from("guides").select("*").eq("created_by", user.id).order("updated_at", { ascending: false }),
    supabase.from("goals").select("id, title").eq("user_id", user.id),
    supabase.from("skills").select("id, name").eq("user_id", user.id),
    supabase.from("quests").select("id, title").eq("user_id", user.id),
    supabase.from("achievements").select("id, title").eq("user_id", user.id),
    supabase.from("life_events").select("id, title").eq("user_id", user.id),
    supabase
      .from("entity_relations")
      .select("source_id, target_type, target_id")
      .eq("user_id", user.id)
      .eq("source_type", "guide"),
    supabase
      .from("attachments")
      .select("id, owner_id, storage_path, caption")
      .eq("user_id", user.id)
      .eq("owner_type", "guide"),
  ]);

  const optionMaps: Record<string, Map<string, string>> = {
    goal: new Map<string, string>((goalRows ?? []).map((g) => [g.id as string, g.title as string])),
    skill: new Map<string, string>((skillRows ?? []).map((s) => [s.id as string, s.name as string])),
    quest: new Map<string, string>((questRows ?? []).map((q) => [q.id as string, q.title as string])),
    achievement: new Map<string, string>((achievementRows ?? []).map((a) => [a.id as string, a.title as string])),
    life_event: new Map<string, string>((eventRows ?? []).map((e) => [e.id as string, e.title as string])),
  };

  const relationsByGuide = new Map<string, RelationRow[]>();
  for (const rel of relationRows ?? []) {
    const list = relationsByGuide.get(rel.source_id as string) ?? [];
    list.push(rel as RelationRow);
    relationsByGuide.set(rel.source_id as string, list);
  }

  const attachmentsByGuide = new Map<string, AttachmentRow[]>();
  for (const att of attachmentRows ?? []) {
    const list = attachmentsByGuide.get(att.owner_id as string) ?? [];
    list.push(att as AttachmentRow);
    attachmentsByGuide.set(att.owner_id as string, list);
  }

  const attachmentPaths = (attachmentRows ?? []).map((a) => a.storage_path as string);
  const signedUrls = await resolveSignedUrls(supabase, attachmentPaths);

  const guides: GuideDTO[] = (guideRows ?? []).map((row: GuideRow) => {
    const relations = (relationsByGuide.get(row.id) ?? []).map((rel) => ({
      type: rel.target_type as GuideDTO["relations"][number]["type"],
      id: rel.target_id,
      title: optionMaps[rel.target_type as keyof typeof optionMaps]?.get(rel.target_id) ?? "未关联对象",
    }));
    const attachments = (attachmentsByGuide.get(row.id) ?? []).map((att) => ({
      id: att.id,
      url: signedUrls.get(att.storage_path) ?? "",
      caption: att.caption,
    }));
    return {
      id: row.id,
      title: row.title,
      scenario: row.scenario,
      coreContent: row.core_content,
      steps: row.steps,
      pitfalls: row.pitfalls,
      summary: row.summary,
      resources: row.resources ?? [],
      category: asCategory(row.category),
      tags: row.tags ?? [],
      coverUrl: row.cover_url,
      publishStatus: asStatus(row.publish_status),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      relations,
      attachments,
    };
  });

  return {
    guides,
    goals: (goalRows ?? []).map((g) => ({ id: g.id as string, title: g.title as string })),
    skills: (skillRows ?? []).map((s) => ({ id: s.id as string, title: s.name as string })),
    quests: (questRows ?? []).map((q) => ({ id: q.id as string, title: q.title as string })),
    achievements: (achievementRows ?? []).map((a) => ({ id: a.id as string, title: a.title as string })),
    events: (eventRows ?? []).map((e) => ({ id: e.id as string, title: e.title as string })),
  };
}
