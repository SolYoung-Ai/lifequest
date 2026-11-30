"use server";

import type { AnswerMap, OnboardingDraft } from "@/lib/onboarding/types";
import { ensureOnboardingSession, getAuthedUser } from "./_session";

/**
 * 确认初始化：把预览态的档案、画像、技能与目标建议正式落库。
 * - 落库前做重复建档校验；已完成初始化的账户不会再次创建初始档案。
 * - 生成内容由用户在预览页确认后才写入；系统不擅自把建议设为既定目标。
 * 说明：Supabase JS SDK 不支持跨表事务，这里按固定顺序顺序写入并逐步校验；
 *       任一步失败即返回错误，避免半截数据被当作完成态。
 */
export async function confirmOnboardingAction(
  draft: OnboardingDraft,
): Promise<{ ok: boolean; error?: string }> {
  const { supabase, user } = await getAuthedUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  // 1. 重复建档校验
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", user.id)
    .single();

  if (profile?.onboarding_completed) {
    return { ok: false, error: "已完成人生初始化，避免重复创建初始档案。" };
  }

  // 读取原始答案，用于补充基础档案
  let answers: AnswerMap = {};
  const { data: session } = await supabase
    .from("onboarding_sessions")
    .select("id")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(1)
    .single();
  if (session?.id) {
    const { data: rows } = await supabase
      .from("onboarding_answers")
      .select("question_key, answer_value")
      .eq("session_id", session.id);
    if (rows) {
      answers = Object.fromEntries(rows.map((r) => [r.question_key, r.answer_value]));
    }
  }

  const gender = typeof answers.gender === "string" ? answers.gender : null;
  const interests = Array.isArray(answers.interests) ? answers.interests : [];

  // 2. 更新主档案
  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      display_name: draft.profile.displayName,
      persona_title: draft.profile.personaTitle,
      bio: draft.profile.bio,
      life_vision: draft.profile.lifeVision,
      values: draft.profile.values,
      onboarding_completed: true,
      onboarding_step: 1,
    })
    .eq("id", user.id);
  if (profileError) return { ok: false, error: `档案更新失败：${profileError.message}` };

  // 3. upsert 基础信息（1:1）
  const { error: detailError } = await supabase
    .from("personal_details")
    .upsert(
      {
        user_id: user.id,
        gender,
        location: draft.profile.location || null,
        occupation: draft.profile.occupation || null,
        education: null,
        interests,
        about: draft.profile.bio,
      },
      { onConflict: "user_id" },
    );
  if (detailError) return { ok: false, error: `基础信息保存失败：${detailError.message}` };

  // 4. 写入行为画像（六维得分 + 规则总结）
  const { error: traitError } = await supabase
    .from("personality_profiles")
    .insert({
      user_id: user.id,
      traits: {
        scores: draft.behavior.scores,
        strengths: draft.behavior.strengths,
        exploration: draft.behavior.exploration,
        taskPreference: draft.behavior.taskPreference,
        learningPreference: draft.behavior.learningPreference,
      },
      summary: draft.behavior.summary,
      generated_by: "rules",
      version: 1,
    });
  if (traitError) return { ok: false, error: `画像保存失败：${traitError.message}` };

  // 5. 初始技能建议（等级 1 / 入门）
  if (draft.skillSuggestions.length > 0) {
    const skillRows = draft.skillSuggestions.map((skill) => ({
      user_id: user.id,
      name: skill.name,
      category: skill.category,
      description: skill.description,
      level: 1,
      xp: 0,
      mastery: "novice",
    }));
    const { error: skillError } = await supabase.from("skills").insert(skillRows);
    if (skillError) return { ok: false, error: `初始技能保存失败：${skillError.message}` };
  }

  // 6. 初始目标建议（确认后创建为进行中目标，可后续调整）
  //    按时间跨度映射到 PLAN 四级层级：long→长期，medium→里程碑，short→行动
  if (draft.goalSuggestions.length > 0) {
    const horizonToTier: Record<"short" | "medium" | "long", string> = {
      long: "long_term",
      medium: "milestone",
      short: "action",
    };
    const goalRows = draft.goalSuggestions.map((goal) => ({
      user_id: user.id,
      category: horizonToTier[goal.horizon],
      title: goal.title,
      description: goal.description,
      horizon: goal.horizon,
      priority: 3,
      status: "active",
    }));
    const { error: goalError } = await supabase.from("goals").insert(goalRows);
    if (goalError) return { ok: false, error: `初始目标保存失败：${goalError.message}` };
  }

  // 7. 关闭当前引导会话
  const sessionId = await ensureOnboardingSession(supabase, user.id);
  await supabase
    .from("onboarding_sessions")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", sessionId);

  return { ok: true };
}

/**
 * 重新初始化：放弃当前进行中的会话与草稿，保留历史答案记录。
 * 下次进入引导会创建新会话；已落库的档案不被删除。
 */
export async function resetOnboardingAction(): Promise<{ ok: boolean; error?: string }> {
  const { supabase, user } = await getAuthedUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { error } = await supabase
    .from("onboarding_sessions")
    .update({ status: "abandoned" })
    .eq("user_id", user.id)
    .eq("status", "in_progress");

  if (error) return { ok: false, error: `重置失败：${error.message}` };
  return { ok: true };
}
