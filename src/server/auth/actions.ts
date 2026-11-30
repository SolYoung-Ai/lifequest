"use server";

import { createSupabaseServer } from "@/server/supabase/server";

export type AuthResult = { ok: boolean; error?: string; needsConfirmation?: boolean };

/** 将 Supabase 认证错误码映射为面向用户的中文提示，避免直接暴露后端英文原文。 */
function describeAuthError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code;
  switch (code) {
    case "email_not_confirmed":
      return "邮箱尚未确认，请先点击确认邮件中的链接，或在注册页重发确认邮件。";
    case "invalid_credentials":
      return "邮箱或密码不正确。";
    case "email_rate_limit_exceeded":
      return "操作过于频繁，请稍后再试。";
    case "user_already_exists":
    case "email_already_in_use":
      return "该邮箱已注册，请直接登录。";
    default:
      return err instanceof Error ? err.message : "操作失败，请稍后重试。";
  }
}

/** 注册：创建认证账号，并由数据库触发器自动建档与设置项。 */
export async function signupAction(formData: FormData): Promise<AuthResult> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!name || !email || !password) {
    return { ok: false, error: "请填写昵称、邮箱和密码。" };
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } },
  });

  if (error) {
    return { ok: false, error: describeAuthError(error) };
  }
  // 未返回会话说明项目开启了邮箱确认：账号已落库，但需确认邮箱后才能登录。
  return { ok: true, needsConfirmation: !data?.session };
}

/** 登录：密码校验并写入会话 Cookie。 */
export async function loginAction(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { ok: false, error: "请填写邮箱和密码。" };
  }

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { ok: false, error: describeAuthError(error) };
  }
  return { ok: true };
}

/** 重发注册确认邮件：邮箱未收到确认链接时可再次触发。 */
export async function resendConfirmationAction(email: string): Promise<AuthResult> {
  const trimmed = email.trim();
  if (!trimmed) return { ok: false, error: "请填写注册邮箱。" };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.resend({ type: "signup", email: trimmed });
  if (error) return { ok: false, error: describeAuthError(error) };
  return { ok: true };
}

/** 退出登录，清除会话。 */
export async function logoutAction(): Promise<AuthResult> {
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signOut();
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/** 发送密码重置邮件。 */
export async function resetPasswordAction(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) {
    return { ok: false, error: "请填写注册邮箱。" };
  }

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/login`,
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
