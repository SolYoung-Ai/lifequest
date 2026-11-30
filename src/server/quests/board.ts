import { createSupabaseServer } from "@/server/supabase/server";
import {
  QUEST_TYPES,
  QUEST_STATUSES,
  DIFFICULTIES,
  type QuestBoardDTO,
  type QuestDTO,
  type QuestType,
  type QuestStatus,
  type Difficulty,
} from "@/lib/quests/domain";

/**
 * QUESTS 看板数据装配：读取当前登录用户的任务、目标、技能，
 * 关联标题在服务端组装后下发；任务状态、经验、凭证均来自真实行数据。
 */

type QuestRow = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  status: string;
  difficulty: string;
  priority: number;
  xp_reward: number;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  evidence: string | null;
  goal_id: string | null;
  skill_id: string | null;
  created_at: string;
};

function asType(value: string): QuestType {
  return (QUEST_TYPES as readonly string[]).includes(value) ? (value as QuestType) : "main";
}

function asStatus(value: string): QuestStatus {
  return (QUEST_STATUSES as readonly string[]).includes(value) ? (value as QuestStatus) : "open";
}

function asDifficulty(value: string): Difficulty {
  return (DIFFICULTIES as readonly string[]).includes(value) ? (value as Difficulty) : "normal";
}

export async function getQuestBoard(): Promise<QuestBoardDTO | null> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: questRows }, { data: goalRows }, { data: skillRows }] = await Promise.all([
    supabase.from("quests").select("*").eq("user_id", user.id),
    supabase.from("goals").select("id, title").eq("user_id", user.id),
    supabase.from("skills").select("id, name").eq("user_id", user.id),
  ]);

  const goalMap = new Map<string, string>((goalRows ?? []).map((g) => [g.id as string, g.title as string]));
  const skillMap = new Map<string, string>((skillRows ?? []).map((s) => [s.id as string, s.name as string]));

  const quests: QuestDTO[] = (questRows ?? []).map((q: QuestRow) => ({
    id: q.id,
    title: q.title,
    description: q.description,
    type: asType(q.type),
    status: asStatus(q.status),
    difficulty: asDifficulty(q.difficulty),
    priority: q.priority ?? 3,
    xpReward: q.xp_reward ?? 0,
    startDate: q.start_date,
    dueDate: q.due_date,
    completedAt: q.completed_at,
    evidence: q.evidence,
    goalId: q.goal_id,
    goalTitle: q.goal_id ? goalMap.get(q.goal_id) ?? null : null,
    skillId: q.skill_id,
    skillName: q.skill_id ? skillMap.get(q.skill_id) ?? null : null,
    createdAt: q.created_at,
  }));

  // 排序：未完成优先，其次优先级，再按截止日期近的在前
  quests.sort((a, b) => {
    const statusOrder = (s: QuestStatus) => (s === "done" ? 2 : s === "abandoned" ? 3 : 0);
    const diff = statusOrder(a.status) - statusOrder(b.status);
    if (diff !== 0) return diff;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
  });

  return {
    quests,
    goals: (goalRows ?? []).map((g) => ({ id: g.id as string, title: g.title as string })),
    skills: (skillRows ?? []).map((s) => ({ id: s.id as string, name: s.name as string })),
  };
}
