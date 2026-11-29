"use server";

import { resolveBranch } from "@/lib/onboarding/branches";
import { generateDraft } from "@/lib/onboarding/engine";
import type { AnswerMap, OnboardingDraft } from "@/lib/onboarding/types";
import { ensureOnboardingSession, getAuthedUser } from "./_session";

/**
 * 根据已填答案生成初始档案与建议（规则化确定性结果）。
 * 结果先进入预览态，不落任何业务档案；同时把草稿快照写回会话，便于退出后恢复。
 */
export async function generatePreviewAction(): Promise<
  { ok: true; draft: OnboardingDraft } | { ok: false; error: string }
> {
  const { supabase, user } = await getAuthedUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  try {
    const { data: session } = await supabase
      .from("onboarding_sessions")
      .select("id")
      .eq("user_id", user.id)
      .order("started_at", { ascending: false })
      .limit(1)
      .single();

    let answers: AnswerMap = {};
    if (session?.id) {
      const { data: rows } = await supabase
        .from("onboarding_answers")
        .select("question_key, answer_value")
        .eq("session_id", session.id);
      if (rows) {
        answers = Object.fromEntries(
          rows.map((r) => [r.question_key, r.answer_value]),
        );
      }
    }

    const draft = generateDraft(answers);
    const branch = resolveBranch(answers);

    const sessionId = await ensureOnboardingSession(supabase, user.id);
    await supabase
      .from("onboarding_sessions")
      .update({ draft_snapshot: draft, branch })
      .eq("id", sessionId);

    return { ok: true, draft };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "生成预览失败，请重试。",
    };
  }
}
