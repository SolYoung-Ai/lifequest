"use server";

import type { AnswerMap, AnswerValue, OnboardingProgress } from "@/lib/onboarding/types";
import { ensureOnboardingSession, getAuthedUser } from "./_session";

/**
 * 读取当前引导进度：最近进行中的会话 + 已填答案，用于刷新后恢复。
 */
export async function getOnboardingProgressAction(): Promise<OnboardingProgress> {
  const { supabase, user } = await getAuthedUser();
  if (!user) {
    return { sessionId: null, answers: {}, step: 0, completed: false };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed, onboarding_step")
    .eq("id", user.id)
    .single();

  let sessionId: string | null = null;
  let answers: AnswerMap = {};

  const { data: session } = await supabase
    .from("onboarding_sessions")
    .select("id")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(1)
    .single();

  if (session?.id) {
    sessionId = session.id as string;
    const { data: rows } = await supabase
      .from("onboarding_answers")
      .select("question_key, answer_value")
      .eq("session_id", sessionId);

    if (rows) {
      answers = Object.fromEntries(
        rows.map((r) => [r.question_key, r.answer_value as AnswerValue]),
      );
    }
  }

  return {
    sessionId,
    answers,
    step: profile?.onboarding_step ?? 0,
    completed: profile?.onboarding_completed ?? false,
  };
}

/** 保存单题答案（自动保存；同一会话同一题覆盖更新）。 */
export async function saveAnswerAction(
  questionKey: string,
  answer: AnswerValue,
): Promise<{ ok: boolean; error?: string }> {
  const { supabase, user } = await getAuthedUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  try {
    const sessionId = await ensureOnboardingSession(supabase, user.id);

    await supabase
      .from("onboarding_answers")
      .upsert(
        {
          session_id: sessionId,
          user_id: user.id,
          question_key: questionKey,
          answer_value: answer,
          answered_at: new Date().toISOString(),
          status: "active",
        },
        { onConflict: "session_id,question_key" },
      );

    // 记录已答题数，作为恢复进度的辅助信息
    const { count } = await supabase
      .from("onboarding_answers")
      .select("id", { count: "exact", head: true })
      .eq("session_id", sessionId);

    await supabase
      .from("profiles")
      .update({ onboarding_step: count ?? 0 })
      .eq("id", user.id);

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "保存失败，请稍后重试。" };
  }
}

/** 标记某题为跳过（非必要问题可跳过，答案仍留痕）。 */
export async function skipAnswerAction(
  questionKey: string,
): Promise<{ ok: boolean; error?: string }> {
  return saveAnswerAction(questionKey, { skipped: true });
}
