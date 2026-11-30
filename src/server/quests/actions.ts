"use server";

import { createSupabaseServer } from "@/server/supabase/server";
import {
  QUEST_TYPES,
  QUEST_STATUSES,
  DIFFICULTIES,
  type QuestFormInput,
  type QuestStatus,
} from "@/lib/quests/domain";

type ActionResult = { ok: boolean; error?: string };

interface NormalizedQuestInput {
  title: string;
  description: string;
  type: (typeof QUEST_TYPES)[number];
  status: QuestStatus;
  difficulty: (typeof DIFFICULTIES)[number];
  priority: number;
  xpReward: number;
  startDate: string | null;
  dueDate: string | null;
  goalId: string | null;
  skillId: string | null;
  evidence: string;
}

type ValidateResult = { error?: string; normalized?: NormalizedQuestInput };

function parseDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function validateInput(input: QuestFormInput, ownedGoalIds: Set<string>, ownedSkillIds: Set<string>): ValidateResult {
  const title = input.title.trim();
  if (!title) return { error: "任务名称不能为空。" };
  if (title.length > 80) return { error: "任务名称不能超过 80 字。" };

  if (!QUEST_TYPES.includes(input.type)) return { error: "任务类型无效。" };
  if (!QUEST_STATUSES.includes(input.status)) return { error: "任务状态无效。" };
  if (!DIFFICULTIES.includes(input.difficulty)) return { error: "难度无效。" };

  const priority = Number(input.priority);
  if (!Number.isInteger(priority) || priority < 1 || priority > 5) return { error: "优先级需在 1–5 之间。" };

  const xpReward = Number(input.xpReward);
  if (!Number.isInteger(xpReward) || xpReward < 0 || xpReward > 1000) return { error: "奖励经验需为 0–1000 的整数。" };

  const goalId = input.goalId;
  if (goalId && !ownedGoalIds.has(goalId)) return { error: "所选目标不存在或不属于当前用户。" };
  const skillId = input.skillId;
  if (skillId && !ownedSkillIds.has(skillId)) return { error: "所选技能不存在或不属于当前用户。" };

  return {
    normalized: {
      title,
      description: input.description.trim(),
      type: input.type,
      status: input.status,
      difficulty: input.difficulty,
      priority,
      xpReward,
      startDate: parseDate(input.startDate),
      dueDate: parseDate(input.dueDate),
      goalId,
      skillId,
      evidence: input.evidence.trim(),
    },
  };
}

async function loadOwnedRelations(supabase: Awaited<ReturnType<typeof createSupabaseServer>>, userId: string) {
  const [{ data: goals }, { data: skills }] = await Promise.all([
    supabase.from("goals").select("id").eq("user_id", userId),
    supabase.from("skills").select("id").eq("user_id", userId),
  ]);
  return {
    goalIds: new Set((goals ?? []).map((g) => g.id as string)),
    skillIds: new Set((skills ?? []).map((s) => s.id as string)),
  };
}

/** 创建任务。 */
export async function createQuestAction(input: QuestFormInput): Promise<ActionResult & { id?: string }> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { goalIds, skillIds } = await loadOwnedRelations(supabase, user.id);
  const { error, normalized } = validateInput(input, goalIds, skillIds);
  if (error || !normalized) return { ok: false, error };

  const { data: created, error: insertError } = await supabase
    .from("quests")
    .insert({
      user_id: user.id,
      title: normalized.title,
      description: normalized.description || null,
      type: normalized.type,
      status: normalized.status,
      difficulty: normalized.difficulty,
      priority: normalized.priority,
      xp_reward: normalized.xpReward,
      start_date: normalized.startDate,
      due_date: normalized.dueDate,
      goal_id: normalized.goalId,
      skill_id: normalized.skillId,
      evidence: normalized.evidence || null,
    })
    .select("id")
    .single();

  if (insertError || !created) return { ok: false, error: `任务创建失败：${insertError?.message ?? "未知错误"}` };
  return { ok: true, id: created.id as string };
}

/** 编辑任务。 */
export async function updateQuestAction(questId: string, input: QuestFormInput): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase.from("quests").select("id, user_id").eq("id", questId).single();
  if (!existing || existing.user_id !== user.id) return { ok: false, error: "任务不存在或无权修改。" };

  const { goalIds, skillIds } = await loadOwnedRelations(supabase, user.id);
  const { error, normalized } = validateInput(input, goalIds, skillIds);
  if (error || !normalized) return { ok: false, error };

  const { error: updateError } = await supabase
    .from("quests")
    .update({
      title: normalized.title,
      description: normalized.description || null,
      type: normalized.type,
      status: normalized.status,
      difficulty: normalized.difficulty,
      priority: normalized.priority,
      xp_reward: normalized.xpReward,
      start_date: normalized.startDate,
      due_date: normalized.dueDate,
      goal_id: normalized.goalId,
      skill_id: normalized.skillId,
      evidence: normalized.evidence || null,
    })
    .eq("id", questId)
    .eq("user_id", user.id);

  if (updateError) return { ok: false, error: `任务更新失败：${updateError.message}` };
  return { ok: true };
}

/** 删除任务：只删除自身，不清空经验流水，不级联影响目标与技能。 */
export async function deleteQuestAction(questId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase.from("quests").select("id, user_id").eq("id", questId).single();
  if (!existing || existing.user_id !== user.id) return { ok: false, error: "任务不存在或无权删除。" };

  const { error: deleteError } = await supabase
    .from("quests")
    .delete()
    .eq("id", questId)
    .eq("user_id", user.id);

  if (deleteError) return { ok: false, error: `任务删除失败：${deleteError.message}` };
  return { ok: true };
}

/**
 * 完成任务：调用数据库函数在单事务内完成
 * 归属校验 → 状态校验 → 防重复 → 更新状态 → 写经验流水 → 更新统计 → 检查成就解锁。
 * 已完成的任务重复调用不会再次获得经验。
 */
export async function completeQuestAction(
  questId: string,
  evidence: string,
): Promise<ActionResult & { alreadyDone?: boolean; xp?: number; balance?: number; level?: number; newUnlocked?: string[] }> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data, error } = await supabase.rpc("complete_quest", {
    p_quest_id: questId,
    p_evidence: evidence,
  });

  if (error) {
    const code = error.message;
    if (code === "QUEST_NOT_FOUND") return { ok: false, error: "任务不存在或无权操作。" };
    if (code === "QUEST_ABANDONED") return { ok: false, error: "已放弃的任务不能完成。" };
    if (code === "AUTH_REQUIRED") return { ok: false, error: "登录状态已失效，请重新登录。" };
    return { ok: false, error: `完成任务失败：${error.message}` };
  }

  const result = (data ?? {}) as {
    already_done?: boolean;
    xp?: number;
    balance?: number;
    level?: number;
    new_unlocked?: string[];
  };

  return {
    ok: true,
    alreadyDone: Boolean(result.already_done),
    xp: result.xp ?? 0,
    balance: result.balance,
    level: result.level,
    newUnlocked: result.new_unlocked ?? [],
  };
}

/** 放弃任务：仅改变状态，不扣除任何已有经验。 */
export async function abandonQuestAction(questId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase.from("quests").select("id, user_id, status").eq("id", questId).single();
  if (!existing || existing.user_id !== user.id) return { ok: false, error: "任务不存在或无权操作。" };
  if (existing.status === "done") return { ok: false, error: "已完成的任务不能放弃。" };

  const { error } = await supabase
    .from("quests")
    .update({ status: "abandoned" })
    .eq("id", questId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: `任务状态更新失败：${error.message}` };
  return { ok: true };
}

/** 重新校验成就解锁资格（技能 / 目标侧变更后可调用；任务完成时已由数据库函数内部调用）。 */
export async function refreshAchievementsAction(): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  await supabase.rpc("unlock_eligibility_achievements", { p_user: user.id });
  return { ok: true };
}
