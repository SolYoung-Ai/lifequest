import { createSupabaseServer } from "@/server/supabase/server";
import { SKILL_STATES, STATE_LABEL, type SkillState } from "@/lib/skills/domain";
import type { InsightsBoardDTO, MonthPoint, SkillGrowthPoint } from "@/lib/insights/domain";

/**
 * INSIGHTS 看板装配：全部指标由当前登录用户的真实库行聚合得出。
 * 不读取其他用户数据；前端不补造任何统计数字。
 */

function monthKey(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${mm}`;
}

function lastSixMonths(): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: monthKey(d), label: `${d.getMonth() + 1}月` });
  }
  return out;
}

export async function getInsightsBoard(): Promise<InsightsBoardDTO | null> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [
    { data: profile },
    { data: goalRows },
    { data: skillRows },
    { data: achievementRows },
    { data: questRows },
    { data: eventRows },
    { data: txRows },
    { data: recordRows },
  ] = await Promise.all([
    supabase.from("profiles").select("persona_xp, persona_level").eq("id", user.id).single(),
    supabase.from("goals").select("status").eq("user_id", user.id),
    supabase.from("skills").select("state, level").eq("user_id", user.id),
    supabase.from("achievements").select("id").eq("user_id", user.id).eq("status", "active"),
    supabase.from("quests").select("status, completed_at").eq("user_id", user.id),
    supabase.from("life_events").select("occurred_at").eq("user_id", user.id).eq("status", "active"),
    supabase.from("xp_transactions").select("xp_delta, occurred_at").eq("user_id", user.id).eq("status", "active"),
    supabase.from("skill_records").select("change_type, amount, recorded_at").eq("user_id", user.id),
  ]);

  const goals = goalRows ?? [];
  const skills = skillRows ?? [];
  const quests = questRows ?? [];
  const events = eventRows ?? [];
  const txs = txRows ?? [];
  const records = recordRows ?? [];

  // ── 基础统计 ──
  const goalsActive = goals.filter((g) => g.status === "active").length;
  const goalsAchieved = goals.filter((g) => g.status === "achieved").length;
  const goalsArchived = goals.filter((g) => g.status === "archived").length;

  const stateDistribution = SKILL_STATES.map((state) => ({
    key: state,
    label: STATE_LABEL[state as SkillState],
    count: skills.filter((s) => s.state === state).length,
  }));

  const questDone = quests.filter((q) => q.status === "done").length;
  const questOpen = quests.filter((q) => q.status === "open" || q.status === "in_progress").length;
  const questAbandoned = quests.filter((q) => q.status === "abandoned").length;

  // ── 近 6 个月经验 / 事件趋势 ──
  const months = lastSixMonths();
  const xpByMonth = new Map<string, number>();
  const eventsByMonth = new Map<string, number>();
  for (const tx of txs) {
    const key = tx.occurred_at ? monthKey(new Date(tx.occurred_at as string)) : "";
    xpByMonth.set(key, (xpByMonth.get(key) ?? 0) + (tx.xp_delta as number));
  }
  for (const ev of events) {
    const key = ev.occurred_at ? monthKey(new Date(ev.occurred_at as string)) : "";
    eventsByMonth.set(key, (eventsByMonth.get(key) ?? 0) + 1);
  }
  const xpTrend: MonthPoint[] = months.map((m) => ({
    key: m.key,
    label: m.label,
    xp: xpByMonth.get(m.key) ?? 0,
    events: eventsByMonth.get(m.key) ?? 0,
  }));

  // ── 技能成长趋势（近 6 个月 gain 减 reset） ──
  const gainByMonth = new Map<string, number>();
  for (const r of records) {
    const key = r.recorded_at ? monthKey(new Date(r.recorded_at as string)) : "";
    const amount = (r.change_type === "gain" ? 1 : r.change_type === "reset" ? -1 : 0) * (r.amount as number);
    gainByMonth.set(key, (gainByMonth.get(key) ?? 0) + amount);
  }
  const skillGrowth: SkillGrowthPoint[] = months.map((m) => ({
    key: m.key,
    label: m.label,
    gain: Math.max(0, gainByMonth.get(m.key) ?? 0),
  }));

  // ── 月度 / 年度回顾 ──
  const now = new Date();
  const currentMonth = monthKey(now);
  const currentYear = String(now.getFullYear());

  const questsDoneIn = (predicate: (completedAt: string) => boolean) =>
    quests.filter((q) => q.status === "done" && q.completed_at && predicate(q.completed_at as string)).length;
  const eventsIn = (predicate: (occurredAt: string) => boolean) =>
    events.filter((e) => e.occurred_at && predicate(e.occurred_at as string)).length;
  const xpIn = (predicate: (occurredAt: string) => boolean) =>
    txs.filter((t) => t.occurred_at && predicate(t.occurred_at as string)).reduce((sum, t) => sum + (t.xp_delta as number), 0);

  const monthlyReview = {
    period: currentMonth,
    xp: xpIn((iso) => monthKey(new Date(iso)) === currentMonth),
    questsDone: questsDoneIn((iso) => monthKey(new Date(iso)) === currentMonth),
    events: eventsIn((iso) => monthKey(new Date(iso)) === currentMonth),
    goalsAchieved: 0,
  };
  const yearlyReview = {
    period: currentYear,
    xp: xpIn((iso) => String(new Date(iso).getFullYear()) === currentYear),
    questsDone: questsDoneIn((iso) => String(new Date(iso).getFullYear()) === currentYear),
    events: eventsIn((iso) => String(new Date(iso).getFullYear()) === currentYear),
    goalsAchieved,
  };

  const hasAnyData =
    goals.length > 0 || skills.length > 0 || quests.length > 0 || events.length > 0 || txs.length > 0;

  return {
    stats: {
      totalXp: profile?.persona_xp ?? 0,
      level: profile?.persona_level ?? 1,
      goalsActive,
      goalsAchieved,
      goalsArchived,
      skillCount: skills.length,
      skillStateDistribution: stateDistribution,
      achievementCount: achievementRows?.length ?? 0,
      questTotal: quests.length,
      questDone,
      questOpen,
      questAbandoned,
      eventCount: events.length,
    },
    xpTrend,
    skillGrowth,
    goalBreakdown: { active: goalsActive, achieved: goalsAchieved, archived: goalsArchived, total: goals.length },
    monthlyReview,
    yearlyReview,
    hasAnyData,
  };
}
