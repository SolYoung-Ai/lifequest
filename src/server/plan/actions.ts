"use server";

import { createSupabaseServer } from "@/server/supabase/server";
import {
  GOAL_STATUSES,
  GOAL_TIERS,
  TIER_RANK,
  type GoalFormInput,
  type GoalStatus,
  type GoalTier,
} from "@/lib/plan/domain";

type ActionResult = { ok: boolean; error?: string };

interface NormalizedGoalInput {
  title: string;
  tier: GoalTier;
  description: string;
  parentGoalId: string | null;
  startDate: string | null;
  targetDate: string | null;
  priority: number;
  status: GoalStatus;
  successCriteria: string;
  manualProgress: number;
  linkedQuestIds: string[];
  linkedSkillIds: string[];
}

type ValidateResult = { error?: string; normalized?: NormalizedGoalInput };

/** 校验日期字符串：空值返回 null；非法返回错误信息。 */
function parseDate(raw: string | null, field: string): { value: string | null; error?: string } {
  if (!raw || !raw.trim()) return { value: null };
  const text = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return { value: null, error: `${field}格式应为 YYYY-MM-DD。` };
  const date = new Date(`${text}T00:00:00`);
  if (Number.isNaN(date.getTime())) return { value: null, error: `${field}不是有效日期。` };
  return { value: text };
}

type ValidationContext = {
  goalIds: Set<string>;
  questIds: Set<string>;
  skillIds: Set<string>;
  goalTier: Map<string, GoalTier>;
  childrenOf: Map<string, string[]>;
};

/** 收集某个目标的全部后代 id（用于阻止父子成环 / 倒挂）。 */
function collectDescendants(goalId: string, childrenOf: Map<string, string[]>): Set<string> {
  const out = new Set<string>();
  const stack = [...(childrenOf.get(goalId) ?? [])];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (out.has(current)) continue;
    out.add(current);
    stack.push(...(childrenOf.get(current) ?? []));
  }
  return out;
}

async function validateInput(
  input: GoalFormInput,
  ctx: ValidationContext,
  editingId: string | null,
): Promise<ValidateResult> {
  const title = input.title.trim();
  if (!title) return { error: "目标标题不能为空。" };
  if (title.length > 120) return { error: "目标标题不能超过 120 字。" };

  if (!GOAL_TIERS.includes(input.tier)) return { error: "目标层级无效。" };
  if (!GOAL_STATUSES.includes(input.status)) return { error: "目标状态无效。" };

  const priority = Number(input.priority);
  if (!Number.isInteger(priority) || priority < 1 || priority > 5) {
    return { error: "优先级需在 1–5 之间。" };
  }

  const manualProgress = Number(input.manualProgress);
  if (!Number.isInteger(manualProgress) || manualProgress < 0 || manualProgress > 100) {
    return { error: "确认进度需在 0–100 之间。" };
  }

  const start = parseDate(input.startDate, "开始时间");
  if (start.error) return { error: start.error };
  const target = parseDate(input.targetDate, "截止时间");
  if (target.error) return { error: target.error };
  if (start.value && target.value && start.value > target.value) {
    return { error: "开始时间不能晚于截止时间。" };
  }

  // 父级归属与层级校验
  let parentGoalId: string | null = input.parentGoalId;
  if (parentGoalId) {
    if (parentGoalId === editingId) return { error: "目标不能把自己设为父级。" };
    if (!ctx.goalIds.has(parentGoalId)) return { error: "所选父级目标不存在或不属于当前用户。" };
    const parentTier = ctx.goalTier.get(parentGoalId);
    if (!parentTier || TIER_RANK[parentTier] >= TIER_RANK[input.tier]) {
      return { error: "父级必须是更高层级（愿景 > 长期 > 里程碑 > 行动）。" };
    }
    if (editingId && collectDescendants(editingId, ctx.childrenOf).has(parentGoalId)) {
      return { error: "不能把后代目标设为父级，避免形成循环。" };
    }
  }

  // 关联任务 / 技能必须属于当前用户
  const linkedQuestIds = input.linkedQuestIds.filter((id) => ctx.questIds.has(id));
  const linkedSkillIds = input.linkedSkillIds.filter((id) => ctx.skillIds.has(id));

  return {
    normalized: {
      title,
      tier: input.tier,
      description: input.description.trim(),
      parentGoalId,
      startDate: start.value,
      targetDate: target.value,
      priority,
      status: input.status,
      successCriteria: input.successCriteria.trim(),
      manualProgress,
      linkedQuestIds,
      linkedSkillIds,
    },
  };
}

/** 拉取当前用户目标 / 任务 / 技能，组装校验上下文。 */
async function loadValidationContext(supabase: Awaited<ReturnType<typeof createSupabaseServer>>, userId: string) {
  const [{ data: goals }, { data: quests }, { data: skills }] = await Promise.all([
    supabase.from("goals").select("id, category, parent_goal_id").eq("user_id", userId),
    supabase.from("quests").select("id").eq("user_id", userId),
    supabase.from("skills").select("id").eq("user_id", userId),
  ]);

  const goalRows = goals ?? [];
  const goalIds = new Set(goalRows.map((g) => g.id as string));
  const goalTier = new Map<string, GoalTier>(
    goalRows.map((g) => [g.id as string, (GOAL_TIERS as readonly string[]).includes(g.category) ? (g.category as GoalTier) : "action"]),
  );
  const childrenOf = new Map<string, string[]>();
  for (const g of goalRows) {
    if (!g.parent_goal_id) continue;
    const list = childrenOf.get(g.parent_goal_id as string) ?? [];
    list.push(g.id as string);
    childrenOf.set(g.parent_goal_id as string, list);
  }

  return {
    goalIds,
    questIds: new Set((quests ?? []).map((q) => q.id as string)),
    skillIds: new Set((skills ?? []).map((s) => s.id as string)),
    goalTier,
    childrenOf,
  };
}

/** 同步目标 ↔ 任务 / 技能 关联。 */
async function syncRelations(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  userId: string,
  goalId: string,
  linkedQuestIds: string[],
  linkedSkillIds: string[],
) {
  // 任务：选中的挂到本目标；原本挂在本目标但被取消的解除关联
  if (linkedQuestIds.length > 0) {
    await supabase
      .from("quests")
      .update({ goal_id: goalId })
      .eq("user_id", userId)
      .in("id", linkedQuestIds);
    await supabase
      .from("quests")
      .update({ goal_id: null })
      .eq("user_id", userId)
      .eq("goal_id", goalId)
      .not("id", "in", `(${linkedQuestIds.map((id) => `"${id}"`).join(",")})`);
  } else {
    await supabase
      .from("quests")
      .update({ goal_id: null })
      .eq("user_id", userId)
      .eq("goal_id", goalId);
  }

  // 技能：先清空本目标的技能关系，再按选择重建
  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", userId)
    .eq("source_type", "goal")
    .eq("source_id", goalId)
    .eq("target_type", "skill");

  if (linkedSkillIds.length > 0) {
    await supabase.from("entity_relations").insert(
      linkedSkillIds.map((skillId) => ({
        user_id: userId,
        source_type: "goal",
        source_id: goalId,
        target_type: "skill",
        target_id: skillId,
        relation: "develops",
      })),
    );
  }
}

/** 创建目标。 */
export async function createGoalAction(input: GoalFormInput): Promise<ActionResult & { id?: string }> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const ctx = await loadValidationContext(supabase, user.id);
  const { error, normalized } = await validateInput(input, ctx, null);
  if (error || !normalized) return { ok: false, error };

  const { data: created, error: insertError } = await supabase
    .from("goals")
    .insert({
      user_id: user.id,
      category: normalized.tier,
      title: normalized.title,
      description: normalized.description || null,
      parent_goal_id: normalized.parentGoalId,
      start_date: normalized.startDate,
      target_date: normalized.targetDate,
      priority: normalized.priority,
      status: normalized.status,
      success_criteria: normalized.successCriteria || null,
      manual_progress: normalized.manualProgress,
    })
    .select("id")
    .single();

  if (insertError || !created) return { ok: false, error: `目标创建失败：${insertError?.message ?? "未知错误"}` };

  await syncRelations(supabase, user.id, created.id, normalized.linkedQuestIds, normalized.linkedSkillIds);
  return { ok: true, id: created.id };
}

/** 编辑目标。 */
export async function updateGoalAction(goalId: string, input: GoalFormInput): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase
    .from("goals")
    .select("id, user_id")
    .eq("id", goalId)
    .single();
  if (!existing || existing.user_id !== user.id) {
    return { ok: false, error: "目标不存在或无权修改。" };
  }

  const ctx = await loadValidationContext(supabase, user.id);
  const { error, normalized } = await validateInput(input, ctx, goalId);
  if (error || !normalized) return { ok: false, error };

  const { error: updateError } = await supabase
    .from("goals")
    .update({
      category: normalized.tier,
      title: normalized.title,
      description: normalized.description || null,
      parent_goal_id: normalized.parentGoalId,
      start_date: normalized.startDate,
      target_date: normalized.targetDate,
      priority: normalized.priority,
      status: normalized.status,
      success_criteria: normalized.successCriteria || null,
      manual_progress: normalized.manualProgress,
    })
    .eq("id", goalId)
    .eq("user_id", user.id);

  if (updateError) return { ok: false, error: `目标更新失败：${updateError.message}` };

  await syncRelations(supabase, user.id, goalId, normalized.linkedQuestIds, normalized.linkedSkillIds);
  return { ok: true };
}

/** 删除目标：清理关系、解除任务与子目标关联后删除行。 */
export async function deleteGoalAction(goalId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase
    .from("goals")
    .select("id, user_id")
    .eq("id", goalId)
    .single();
  if (!existing || existing.user_id !== user.id) {
    return { ok: false, error: "目标不存在或无权删除。" };
  }

  // 1. 清理通用实体关系（本目标作为源或目标）
  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", user.id)
    .eq("source_type", "goal")
    .eq("source_id", goalId);
  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", user.id)
    .eq("target_type", "goal")
    .eq("target_id", goalId);

  // 2. 清理目标间关系
  await supabase
    .from("goal_relations")
    .delete()
    .eq("user_id", user.id)
    .eq("goal_id", goalId);
  await supabase
    .from("goal_relations")
    .delete()
    .eq("user_id", user.id)
    .eq("related_goal_id", goalId);

  // 3. 解除关联任务
  await supabase.from("quests").update({ goal_id: null }).eq("user_id", user.id).eq("goal_id", goalId);

  // 4. 子目标脱离父级（外键 on delete set null 兜底，这里显式处理）
  await supabase.from("goals").update({ parent_goal_id: null }).eq("user_id", user.id).eq("parent_goal_id", goalId);

  // 5. 删除目标行
  const { error: deleteError } = await supabase.from("goals").delete().eq("id", goalId).eq("user_id", user.id);
  if (deleteError) return { ok: false, error: `目标删除失败：${deleteError.message}` };

  return { ok: true };
}
