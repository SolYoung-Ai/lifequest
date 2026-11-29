"use server";

import { createSupabaseServer } from "@/server/supabase/server";

export type OnboardingAnswerInput = {
  question_key: string;
  answer_value: unknown;
};

/**
 * 完成引导：落库本次会话与答案，并把档案标记为已完成。
 * 写入顺序：会话 → 答案 → 档案状态；任一步失败即返回错误，不吞库错误。
 */
export async function completeOnboardingAction(
  answers: OnboardingAnswerInput[],
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createSupabaseServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false, error: "登录状态已失效，请重新登录。" };
  }

  // 1. 创建引导会话
  const { data: session, error: sessionError } = await supabase
    .from("onboarding_sessions")
    .insert({ user_id: user.id, status: "completed", completed_at: new Date().toISOString() })
    .select("id")
    .single();

  if (sessionError || !session) {
    return { ok: false, error: `引导记录创建失败：${sessionError?.message ?? "未知错误"}` };
  }

  // 2. 批量写入答案
  const rows = answers.map((a) => ({
    session_id: session.id,
    user_id: user.id,
    question_key: a.question_key,
    answer_value: a.answer_value,
  }));

  const { error: answersError } = await supabase.from("onboarding_answers").insert(rows);
  if (answersError) {
    return { ok: false, error: `答案保存失败：${answersError.message}` };
  }

  // 3. 更新档案引导状态
  const { error: profileError } = await supabase
    .from("profiles")
    .update({ onboarding_completed: true, onboarding_step: answers.length })
    .eq("id", user.id);

  if (profileError) {
    return { ok: false, error: `档案更新失败：${profileError.message}` };
  }

  return { ok: true };
}
