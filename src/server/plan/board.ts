import { createSupabaseServer } from "@/server/supabase/server";
import {
  GOAL_TIERS,
  type GoalBoardDTO,
  type GoalDTO,
  type GoalTier,
  type QuestOptionDTO,
  type SkillOptionDTO,
} from "@/lib/plan/domain";

/**
 * PLAN 看板数据装配：读取当前登录用户的目标 / 任务 / 技能 / 关系，
 * 在服务端按真实业务数据计算每个目标的进度，再下发给前端。
 *
 * 进度口径（确定性、可追溯，不伪造数字）：
 *  - 状态为「已达成」→ 100%；
 *  - 存在子目标 → 取子目标进度的平均值（递归）；
 *  - 无子目标但有关联任务 → 关联任务中 done 占比；
 *  - 既无子目标也无关联任务 → 仅使用用户在库中明确确认过的 manual_progress；
 *  - 其余兜底 0。
 */

type GoalRow = {
  id: string;
  category: string;
  title: string;
  description: string | null;
  target_date: string | null;
  priority: number;
  status: string;
  parent_goal_id: string | null;
  start_date: string | null;
  success_criteria: string | null;
  manual_progress: number;
  created_at: string;
};

type QuestRow = { id: string; title: string; status: string; goal_id: string | null };
type SkillRow = { id: string; name: string; category: string | null };
type RelationRow = { source_type: string; source_id: string; target_type: string; target_id: string };

function asTier(value: string): GoalTier {
  return (GOAL_TIERS as readonly string[]).includes(value) ? (value as GoalTier) : "action";
}

function clamp0100(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export async function getGoalBoard(): Promise<GoalBoardDTO | null> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: goalRows }, { data: questRows }, { data: skillRows }, { data: relationRows }] =
    await Promise.all([
      supabase.from("goals").select("*").eq("user_id", user.id),
      supabase.from("quests").select("id, title, status, goal_id").eq("user_id", user.id),
      supabase.from("skills").select("id, name, category").eq("user_id", user.id),
      supabase
        .from("entity_relations")
        .select("source_type, source_id, target_type, target_id")
        .eq("user_id", user.id)
        .eq("source_type", "goal")
        .eq("target_type", "skill"),
    ]);

  const goals: GoalRow[] = goalRows ?? [];
  const quests: QuestRow[] = questRows ?? [];
  const skills: SkillRow[] = skillRows ?? [];
  const relations: RelationRow[] = relationRows ?? [];

  // 关联任务按目标分组
  const questsByGoal = new Map<string, QuestRow[]>();
  for (const quest of quests) {
    if (!quest.goal_id) continue;
    const list = questsByGoal.get(quest.goal_id) ?? [];
    list.push(quest);
    questsByGoal.set(quest.goal_id, list);
  }

  // 目标 → 关联技能
  const skillIdsByGoal = new Map<string, string[]>();
  for (const rel of relations) {
    const list = skillIdsByGoal.get(rel.source_id) ?? [];
    if (!list.includes(rel.target_id)) list.push(rel.target_id);
    skillIdsByGoal.set(rel.source_id, list);
  }

  const byParent = new Map<string, GoalRow[]>();
  for (const goal of goals) {
    if (!goal.parent_goal_id) continue;
    const list = byParent.get(goal.parent_goal_id) ?? [];
    list.push(goal);
    byParent.set(goal.parent_goal_id, list);
  }

  const progressMemo = new Map<string, number>();

  function progressOf(goal: GoalRow, visited: Set<string>): number {
    if (progressMemo.has(goal.id)) return progressMemo.get(goal.id)!;
    if (goal.status === "achieved") return 100;
    if (visited.has(goal.id)) return goal.manual_progress; // 防循环兜底

    const children = byParent.get(goal.id) ?? [];
    let derived: number;
    if (children.length > 0) {
      const next = new Set(visited);
      next.add(goal.id);
      const childProgress = children.map((child) => progressOf(child, next));
      derived = childProgress.reduce((sum, p) => sum + p, 0) / childProgress.length;
    } else {
      const linked = questsByGoal.get(goal.id) ?? [];
      if (linked.length > 0) {
        const done = linked.filter((q) => q.status === "done").length;
        derived = (done / linked.length) * 100;
      } else {
        derived = goal.manual_progress;
      }
    }

    const result = clamp0100(derived);
    progressMemo.set(goal.id, result);
    return result;
  }

  function toDTO(goal: GoalRow): GoalDTO {
    const linkedQuests = (questsByGoal.get(goal.id) ?? []).map((q) => q.id);
    const linkedSkills = skillIdsByGoal.get(goal.id) ?? [];
    const childRows = byParent.get(goal.id) ?? [];
    const children = childRows
      .map(toDTO)
      .sort((a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt));
    const linkedQuestRows = questsByGoal.get(goal.id) ?? [];

    return {
      id: goal.id,
      tier: asTier(goal.category),
      title: goal.title,
      description: goal.description,
      parentGoalId: goal.parent_goal_id,
      startDate: goal.start_date,
      targetDate: goal.target_date,
      priority: goal.priority,
      status: goal.status as GoalDTO["status"],
      successCriteria: goal.success_criteria,
      manualProgress: goal.manual_progress,
      progress: progressOf(goal, new Set([goal.id])),
      questTotal: linkedQuestRows.length,
      questDone: linkedQuestRows.filter((q) => q.status === "done").length,
      linkedQuestIds: linkedQuests,
      linkedSkillIds: linkedSkills,
      children,
      createdAt: goal.created_at,
    };
  }

  const parentIds = new Set(goals.map((g) => g.parent_goal_id).filter(Boolean) as string[]);
  const roots = goals
    .filter((g) => !parentIds.has(g.id))
    .map(toDTO)
    .sort((a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt));

  const questOptions: QuestOptionDTO[] = quests.map((q) => ({
    id: q.id,
    title: q.title,
    status: q.status,
  }));
  const skillOptions: SkillOptionDTO[] = skills.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
  }));

  return { goals: roots, quests: questOptions, skills: skillOptions };
}
