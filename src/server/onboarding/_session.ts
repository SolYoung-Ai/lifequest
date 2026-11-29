import { createSupabaseServer } from "@/server/supabase/server";

export type AuthedContext = {
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>;
  user: { id: string } | null;
};

/** 获取当前登录用户；未登录返回 user=null（由调用方决定如何兜底）。 */
export async function getAuthedUser(): Promise<AuthedContext> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user: user ? { id: user.id } : null };
}

/** 取最近一条进行中的引导会话；不存在则创建一条。返回会话 id。 */
export async function ensureOnboardingSession(
  supabase: AuthedContext["supabase"],
  userId: string,
): Promise<string> {
  const { data: existing } = await supabase
    .from("onboarding_sessions")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "in_progress")
    .order("started_at", { ascending: false })
    .limit(1)
    .single();

  if (existing?.id) return existing.id as string;

  const { data: created, error } = await supabase
    .from("onboarding_sessions")
    .insert({ user_id: userId, status: "in_progress" })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(`引导会话创建失败：${error?.message ?? "未知错误"}`);
  }
  return created.id as string;
}
