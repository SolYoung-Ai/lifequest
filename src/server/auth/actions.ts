"use server";

import { createSupabaseServer } from "@/server/supabase/server";

export type AuthResult = { ok: boolean; error?: string };

/** 注册：创建认证账号，并由数据库触发器自动建档与设置项。 */
export async function signupAction(formData: FormData): Promise<AuthResult> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!name || !email || !password) {
    return { ok: false, error: "请填写昵称、邮箱和密码。" };
  }

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } },
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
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
    return { ok: false, error: error.message };
  }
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
