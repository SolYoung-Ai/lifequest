"use server";

import { createSupabaseServer } from "@/server/supabase/server";
import { levelFromXp } from "@/lib/xp";
import {
  RECORD_TYPES,
  SKILL_STATES,
  type RecordType,
  type SkillFormInput,
  type SkillState,
} from "@/lib/skills/domain";

type ActionResult = { ok: boolean; error?: string };

interface NormalizedSkillInput {
  name: string;
  category: string | null;
  description: string;
  parentSkillId: string | null;
  state: SkillState;
  learningGoal: string;
  unlockCondition: string;
  linkedQuestIds: string[];
  linkedEventIds: string[];
  prerequisiteIds: string[];
}

type ValidateResult = { error?: string; normalized?: NormalizedSkillInput };

type ValidationContext = {
  skillIds: Set<string>;
  questIds: Set<string>;
  eventIds: Set<string>;
  childrenOf: Map<string, string[]>;
  prereqOf: Map<string, string[]>;
};

/** 收集树结构中某节点的全部后代 id。 */
function collectDescendants(skillId: string, childrenOf: Map<string, string[]>): Set<string> {
  const out = new Set<string>();
  const stack = [...(childrenOf.get(skillId) ?? [])];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (out.has(current)) continue;
    out.add(current);
    stack.push(...(childrenOf.get(current) ?? []));
  }
  return out;
}

/** 沿前置关系图收集可达节点，用于阻止前置成环。 */
function collectReachable(skillId: string, prereqOf: Map<string, string[]>): Set<string> {
  const out = new Set<string>();
  const stack = [...(prereqOf.get(skillId) ?? [])];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (out.has(current)) continue;
    out.add(current);
    stack.push(...(prereqOf.get(current) ?? []));
  }
  return out;
}

async function loadValidationContext(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  userId: string,
): Promise<ValidationContext> {
  const [{ data: skills }, { data: quests }, { data: events }, { data: relations }] = await Promise.all([
    supabase.from("skills").select("id, parent_skill_id").eq("user_id", userId),
    supabase.from("quests").select("id").eq("user_id", userId),
    supabase.from("life_events").select("id").eq("user_id", userId),
    supabase.from("skill_relations").select("source_skill_id, target_skill_id").eq("user_id", userId),
  ]);

  const skillRows = skills ?? [];
  const childrenOf = new Map<string, string[]>();
  for (const s of skillRows) {
    if (!s.parent_skill_id) continue;
    const list = childrenOf.get(s.parent_skill_id as string) ?? [];
    list.push(s.id as string);
    childrenOf.set(s.parent_skill_id as string, list);
  }
  const prereqOf = new Map<string, string[]>();
  for (const r of relations ?? []) {
    const list = prereqOf.get(r.source_skill_id as string) ?? [];
    list.push(r.target_skill_id as string);
    prereqOf.set(r.source_skill_id as string, list);
  }

  return {
    skillIds: new Set(skillRows.map((s) => s.id as string)),
    questIds: new Set((quests ?? []).map((q) => q.id as string)),
    eventIds: new Set((events ?? []).map((e) => e.id as string)),
    childrenOf,
    prereqOf,
  };
}

function validateInput(
  input: SkillFormInput,
  ctx: ValidationContext,
  editingId: string | null,
): ValidateResult {
  const name = input.name.trim();
  if (!name) return { error: "技能名称不能为空。" };
  if (name.length > 80) return { error: "技能名称不能超过 80 字。" };

  if (!SKILL_STATES.includes(input.state)) return { error: "技能状态无效。" };

  const category = input.category.trim();

  // 父级：归属本人、禁止自指与后代倒挂
  let parentSkillId: string | null = input.parentSkillId;
  if (parentSkillId) {
    if (parentSkillId === editingId) return { error: "技能不能把自己设为父级。" };
    if (!ctx.skillIds.has(parentSkillId)) return { error: "所选父级技能不存在或不属于当前用户。" };
    if (editingId && collectDescendants(editingId, ctx.childrenOf).has(parentSkillId)) {
      return { error: "不能把后代技能设为父级，避免形成循环。" };
    }
  }

  // 前置关系：归属本人、禁止自指、禁止成环
  const prerequisiteIds = input.prerequisiteIds.filter((id) => {
    if (id === editingId) return false;
    if (!ctx.skillIds.has(id)) return false;
    // 若从该前置技能能回到当前技能，则会成环
    if (editingId && collectReachable(id, ctx.prereqOf).has(editingId)) return false;
    return true;
  });

  const linkedQuestIds = input.linkedQuestIds.filter((id) => ctx.questIds.has(id));
  const linkedEventIds = input.linkedEventIds.filter((id) => ctx.eventIds.has(id));

  return {
    normalized: {
      name,
      category: category || null,
      description: input.description.trim(),
      parentSkillId,
      state: input.state,
      learningGoal: input.learningGoal.trim(),
      unlockCondition: input.unlockCondition.trim(),
      linkedQuestIds,
      linkedEventIds,
      prerequisiteIds,
    },
  };
}

/** 同步技能 ↔ 任务 / 人生事件 / 前置关系。 */
async function syncRelations(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  userId: string,
  skillId: string,
  linkedQuestIds: string[],
  linkedEventIds: string[],
  prerequisiteIds: string[],
) {
  // 任务：选中挂到本技能，取消则解除
  if (linkedQuestIds.length > 0) {
    await supabase.from("quests").update({ skill_id: skillId }).eq("user_id", userId).in("id", linkedQuestIds);
    await supabase
      .from("quests")
      .update({ skill_id: null })
      .eq("user_id", userId)
      .eq("skill_id", skillId)
      .not("id", "in", `(${linkedQuestIds.map((id) => `"${id}"`).join(",")})`);
  } else {
    await supabase.from("quests").update({ skill_id: null }).eq("user_id", userId).eq("skill_id", skillId);
  }

  // 人生事件：重建式关联
  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", userId)
    .eq("source_type", "skill")
    .eq("source_id", skillId)
    .eq("target_type", "life_event");
  if (linkedEventIds.length > 0) {
    await supabase.from("entity_relations").insert(
      linkedEventIds.map((eventId) => ({
        user_id: userId,
        source_type: "skill",
        source_id: skillId,
        target_type: "life_event",
        target_id: eventId,
        relation: "records",
      })),
    );
  }

  // 前置协同关系：重建式
  await supabase
    .from("skill_relations")
    .delete()
    .eq("user_id", userId)
    .eq("source_skill_id", skillId);
  if (prerequisiteIds.length > 0) {
    await supabase.from("skill_relations").insert(
      prerequisiteIds.map((targetId) => ({
        user_id: userId,
        source_skill_id: skillId,
        target_skill_id: targetId,
        relation: "prerequisite",
      })),
    );
  }
}

/** 创建技能。 */
export async function createSkillAction(input: SkillFormInput): Promise<ActionResult & { id?: string }> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const ctx = await loadValidationContext(supabase, user.id);
  const { error, normalized } = validateInput(input, ctx, null);
  if (error || !normalized) return { ok: false, error };

  const { data: created, error: insertError } = await supabase
    .from("skills")
    .insert({
      user_id: user.id,
      name: normalized.name,
      category: normalized.category,
      description: normalized.description || null,
      parent_skill_id: normalized.parentSkillId,
      state: normalized.state,
      learning_goal: normalized.learningGoal || null,
      unlock_condition: normalized.unlockCondition || null,
      level: 1,
      xp: 0,
      mastery: "novice",
    })
    .select("id")
    .single();

  if (insertError || !created) return { ok: false, error: `技能创建失败：${insertError?.message ?? "未知错误"}` };

  await syncRelations(supabase, user.id, created.id, normalized.linkedQuestIds, normalized.linkedEventIds, normalized.prerequisiteIds);
  return { ok: true, id: created.id };
}

/** 编辑技能。 */
export async function updateSkillAction(skillId: string, input: SkillFormInput): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase.from("skills").select("id, user_id").eq("id", skillId).single();
  if (!existing || existing.user_id !== user.id) {
    return { ok: false, error: "技能不存在或无权修改。" };
  }

  const ctx = await loadValidationContext(supabase, user.id);
  const { error, normalized } = validateInput(input, ctx, skillId);
  if (error || !normalized) return { ok: false, error };

  const { error: updateError } = await supabase
    .from("skills")
    .update({
      name: normalized.name,
      category: normalized.category,
      description: normalized.description || null,
      parent_skill_id: normalized.parentSkillId,
      state: normalized.state,
      learning_goal: normalized.learningGoal || null,
      unlock_condition: normalized.unlockCondition || null,
    })
    .eq("id", skillId)
    .eq("user_id", user.id);

  if (updateError) return { ok: false, error: `技能更新失败：${updateError.message}` };

  await syncRelations(supabase, user.id, skillId, normalized.linkedQuestIds, normalized.linkedEventIds, normalized.prerequisiteIds);
  return { ok: true };
}

/** 删除技能：只删除自身，子技能脱离父级保留，不级联删除。 */
export async function deleteSkillAction(skillId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase.from("skills").select("id, user_id").eq("id", skillId).single();
  if (!existing || existing.user_id !== user.id) {
    return { ok: false, error: "技能不存在或无权删除。" };
  }

  // 1. 清理前置协同关系
  await supabase.from("skill_relations").delete().eq("user_id", user.id).eq("source_skill_id", skillId);
  await supabase.from("skill_relations").delete().eq("user_id", user.id).eq("target_skill_id", skillId);

  // 2. 清理通用实体关系（技能作为源或目标）
  await supabase.from("entity_relations").delete().eq("user_id", user.id).eq("source_type", "skill").eq("source_id", skillId);
  await supabase.from("entity_relations").delete().eq("user_id", user.id).eq("target_type", "skill").eq("target_id", skillId);

  // 3. 删除成长记录
  await supabase.from("skill_records").delete().eq("user_id", user.id).eq("skill_id", skillId);

  // 4. 解除关联任务
  await supabase.from("quests").update({ skill_id: null }).eq("user_id", user.id).eq("skill_id", skillId);

  // 5. 子技能保留并脱离父级（不级联删除）
  await supabase.from("skills").update({ parent_skill_id: null }).eq("user_id", user.id).eq("parent_skill_id", skillId);

  // 6. 删除技能行
  const { error: deleteError } = await supabase.from("skills").delete().eq("id", skillId).eq("user_id", user.id);
  if (deleteError) return { ok: false, error: `技能删除失败：${deleteError.message}` };

  return { ok: true };
}

/**
 * 写入一条成长记录（成长证据），并据此重算经验与等级。
 * 注意：此动作不会把技能自动置为「已掌握」；掌握只能由用户明确确认。
 */
export async function addSkillRecordAction(
  skillId: string,
  record: { changeType: RecordType; amount: number; note: string },
): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase.from("skills").select("id, user_id").eq("id", skillId).single();
  if (!existing || existing.user_id !== user.id) {
    return { ok: false, error: "技能不存在或无权记录。" };
  }

  if (!RECORD_TYPES.includes(record.changeType)) return { ok: false, error: "记录类型无效。" };
  const amount = Number(record.amount);
  if (!Number.isInteger(amount) || amount < 0) return { ok: false, error: "经验数值需为非负整数。" };

  const { error: recordError } = await supabase.from("skill_records").insert({
    user_id: user.id,
    skill_id: skillId,
    change_type: record.changeType,
    amount,
    note: record.note.trim() || null,
  });
  if (recordError) return { ok: false, error: `成长记录失败：${recordError.message}` };

  // 依据全部证据记录重算经验与等级（gain 增加 / reset 扣减 / review 不改变经验）
  const { data: records } = await supabase
    .from("skill_records")
    .select("change_type, amount")
    .eq("user_id", user.id)
    .eq("skill_id", skillId);

  let xp = 0;
  for (const r of records ?? []) {
    if (r.change_type === "gain") xp += r.amount;
    else if (r.change_type === "reset") xp -= r.amount;
  }
  xp = Math.max(0, xp);
  const level = levelFromXp(xp);

  await supabase.from("skills").update({ xp, level }).eq("id", skillId).eq("user_id", user.id);
  return { ok: true };
}

/** 用户明确确认技能状态（如标记已掌握 / 解锁 / 锁定）。 */
export async function setSkillStateAction(skillId: string, state: SkillState): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  if (!SKILL_STATES.includes(state)) return { ok: false, error: "技能状态无效。" };

  const { data: existing } = await supabase.from("skills").select("id, user_id").eq("id", skillId).single();
  if (!existing || existing.user_id !== user.id) {
    return { ok: false, error: "技能不存在或无权修改。" };
  }

  const { error } = await supabase.from("skills").update({ state }).eq("id", skillId).eq("user_id", user.id);
  if (error) return { ok: false, error: `状态更新失败：${error.message}` };
  return { ok: true };
}

/** 拖拽结束后持久化节点画布位置（关系图与库一致）。 */
export async function updateSkillPositionAction(
  skillId: string,
  position: { x: number; y: number },
): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { error } = await supabase
    .from("skills")
    .update({ position })
    .eq("id", skillId)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: `位置保存失败：${error.message}` };
  return { ok: true };
}
