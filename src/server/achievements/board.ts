import { createSupabaseServer } from "@/server/supabase/server";
import {
  ACHIEVEMENT_TIERS,
  type AchievementBoardDTO,
  type AchievementDTO,
  type AchievementTier,
} from "@/lib/achievements/domain";

/**
 * ACHIEVEMENTS 数据装配：读取已解锁成就及其关联人生事件；
 * 预设成就中尚未解锁的部分不在库内落行，由前端结合预设目录合并展示为锁定态。
 */

type AchievementRow = {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  icon: string | null;
  image_url: string | null;
  tier: string;
  is_custom: boolean;
  unlocked_at: string | null;
  source_type: string | null;
  source_id: string | null;
};

function asTier(value: string): AchievementTier {
  return (ACHIEVEMENT_TIERS as readonly string[]).includes(value) ? (value as AchievementTier) : "bronze";
}

export async function getAchievementBoard(): Promise<AchievementBoardDTO | null> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: achievementRows }, { data: relationRows }, { data: eventRows }] = await Promise.all([
    supabase.from("achievements").select("*").eq("user_id", user.id).order("unlocked_at", { ascending: false }),
    supabase
      .from("entity_relations")
      .select("source_id, target_id")
      .eq("user_id", user.id)
      .eq("source_type", "achievement")
      .eq("target_type", "life_event"),
    supabase.from("life_events").select("id, title").eq("user_id", user.id).eq("status", "active"),
  ]);

  const eventMap = new Map<string, string>((eventRows ?? []).map((e) => [e.id as string, e.title as string]));
  const eventsByAchievement = new Map<string, string[]>();
  for (const rel of relationRows ?? []) {
    const list = eventsByAchievement.get(rel.source_id as string) ?? [];
    const targetId = rel.target_id as string;
    if (!list.includes(targetId)) list.push(targetId);
    eventsByAchievement.set(rel.source_id as string, list);
  }

  const achievements: AchievementDTO[] = (achievementRows ?? []).map((a: AchievementRow) => {
    const linkedEventIds = eventsByAchievement.get(a.id) ?? [];
    return {
      id: a.id,
      code: a.code,
      title: a.title,
      description: a.description,
      icon: a.icon,
      imageUrl: a.image_url,
      tier: asTier(a.tier),
      isCustom: Boolean(a.is_custom),
      unlockedAt: a.unlocked_at,
      sourceType: a.source_type,
      sourceId: a.source_id,
      linkedEventIds,
      linkedEventTitles: linkedEventIds.map((id) => eventMap.get(id) ?? "").filter(Boolean),
    };
  });

  return {
    achievements,
    events: (eventRows ?? []).map((e) => ({ id: e.id as string, title: e.title as string })),
  };
}

/** 读取最近经验流水（统一账本，只读）。 */
export async function getRecentXPTransactions(limit = 20): Promise<
  { id: string; refType: string; refId: string | null; xpDelta: number; balanceAfter: number; detail: Record<string, unknown> | null; occurredAt: string }[]
> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("xp_transactions")
    .select("id, ref_type, ref_id, xp_delta, balance_after, detail, occurred_at")
    .eq("user_id", user.id)
    .order("occurred_at", { ascending: false })
    .limit(limit);

  return (data ?? []).map((t) => ({
    id: t.id as string,
    refType: t.ref_type as string,
    refId: (t.ref_id as string | null) ?? null,
    xpDelta: t.xp_delta as number,
    balanceAfter: t.balance_after as number,
    detail: (t.detail as Record<string, unknown> | null) ?? null,
    occurredAt: t.occurred_at as string,
  }));
}
