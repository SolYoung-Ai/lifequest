import { createSupabaseServer } from "@/server/supabase/server";
import { getGoalBoard } from "@/server/plan/board";
import type { GoalTier } from "@/lib/plan/domain";

/**
 * HOME 控制台数据装配：全部来自 Supabase 真实行数据，服务端读取后下发。
 * 任何个人信息、等级经验、目标、任务、技能、成就、事件均不在前端写死。
 */

export interface HomeProfile {
  displayName: string;
  personaTitle: string | null;
  level: number;
  xp: number;
  location: string | null;
  occupation: string | null;
  bio: string | null;
  stageLabel: string | null;
  lifeVision: string | null;
}

export interface HomeGoal {
  id: string;
  title: string;
  tier: GoalTier;
  status: string;
  progress: number;
}

export interface HomeQuest {
  id: string;
  title: string;
  status: string;
  difficulty: string;
  xpReward: number;
  dueDate: string | null;
}

export interface HomeSkill {
  id: string;
  name: string;
  category: string | null;
  level: number;
  xp: number;
  mastery: string;
}

export interface HomeAchievement {
  id: string;
  title: string;
  tier: string;
  unlockedAt: string;
}

export interface HomeEvent {
  id: string;
  title: string;
  entryType: string;
  reflection: string | null;
  mood: string | null;
  occurredAt: string;
}

export interface HomeData {
  profile: HomeProfile;
  mainGoals: HomeGoal[];
  quests: HomeQuest[];
  skills: HomeSkill[];
  achievements: HomeAchievement[];
  events: HomeEvent[];
}

const STAGE_LABELS: Record<string, string> = {
  student: "在校学生",
  early_career: "职场新人",
  employed: "在职发展",
  freelancer: "自由职业",
  transition: "职业转型",
  exploring: "待业与探索",
  founder: "创业起步",
};

export async function loadHomeData(): Promise<HomeData | null> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: detail }, { data: questRows }, { data: skillRows }, { data: achievementRows }, { data: eventRows }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("personal_details").select("location, occupation, about").eq("user_id", user.id).single(),
      supabase
        .from("quests")
        .select("id, title, status, difficulty, xp_reward, due_date")
        .eq("user_id", user.id)
        .in("status", ["open", "in_progress"])
        .order("due_date", { ascending: true, nullsFirst: false })
        .limit(5),
      supabase
        .from("skills")
        .select("id, name, category, level, xp, mastery")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("xp", { ascending: false })
        .limit(5),
      supabase
        .from("achievements")
        .select("id, title, tier, unlocked_at")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("unlocked_at", { ascending: false })
        .limit(5),
      supabase
        .from("life_events")
        .select("id, title, entry_type, reflection, mood, occurred_at")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("occurred_at", { ascending: false })
        .limit(5),
    ]);

  // 当前人生阶段：读取最近一次引导会话的 stage 答案（真实存档，非前端写死）
  let stageLabel: string | null = null;
  const { data: sessionRows } = await supabase
    .from("onboarding_sessions")
    .select("id")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(1);
  const latestSession = sessionRows?.[0];
  if (latestSession) {
    const { data: stageAnswer } = await supabase
      .from("onboarding_answers")
      .select("answer_value")
      .eq("session_id", latestSession.id)
      .eq("question_key", "stage")
      .single();
    const value = stageAnswer?.answer_value;
    if (typeof value === "string") stageLabel = STAGE_LABELS[value] ?? null;
  }

  // 主线目标：复用 PLAN 看板的真实进度计算，取愿景 / 长期且进行中的目标
  const board = await getGoalBoard();
  const mainGoals: HomeGoal[] = [];
  if (board) {
    const flatten = (nodes: typeof board.goals) => {
      for (const node of nodes) {
        mainGoals.push({
          id: node.id,
          title: node.title,
          tier: node.tier,
          status: node.status,
          progress: node.progress,
        });
        flatten(node.children);
      }
    };
    flatten(board.goals);
  }
  const mainGoalFiltered = mainGoals
    .filter((g) => (g.tier === "vision" || g.tier === "long_term") && g.status === "active")
    .slice(0, 4);

  return {
    profile: {
      displayName: profile?.display_name ?? "冒险家",
      personaTitle: profile?.persona_title ?? null,
      level: profile?.persona_level ?? 1,
      xp: profile?.persona_xp ?? 0,
      location: detail?.location ?? null,
      occupation: detail?.occupation ?? null,
      bio: profile?.bio ?? null,
      stageLabel,
      lifeVision: profile?.life_vision ?? null,
    },
    mainGoals: mainGoalFiltered,
    quests: (questRows ?? []).map((q) => ({
      id: q.id as string,
      title: q.title as string,
      status: q.status as string,
      difficulty: q.difficulty as string,
      xpReward: q.xp_reward as number,
      dueDate: q.due_date as string | null,
    })),
    skills: (skillRows ?? []).map((s) => ({
      id: s.id as string,
      name: s.name as string,
      category: s.category as string | null,
      level: s.level as number,
      xp: s.xp as number,
      mastery: s.mastery as string,
    })),
    achievements: (achievementRows ?? []).map((a) => ({
      id: a.id as string,
      title: a.title as string,
      tier: a.tier as string,
      unlockedAt: a.unlocked_at as string,
    })),
    events: (eventRows ?? []).map((e) => ({
      id: e.id as string,
      title: e.title as string,
      entryType: e.entry_type as string,
      reflection: e.reflection as string | null,
      mood: e.mood as string | null,
      occurredAt: e.occurred_at as string,
    })),
  };
}
