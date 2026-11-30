"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/layout/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { signupAction, resendConfirmationAction } from "@/server/auth/actions";

export default function RegisterPage() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [resending, startResend] = useTransition();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await signupAction(formData);
      if (res.ok) {
        if (res.needsConfirmation) {
          setNotice("账号已创建，请确认邮箱后再登录；如未收到确认邮件，可点击下方按钮重发。");
        } else {
          router.push("/onboarding");
        }
      } else {
        setError(res.error ?? "注册失败，请稍后重试。");
      }
    });
  }

  function handleResend() {
    setError(null);
    startResend(async () => {
      const res = await resendConfirmationAction(email);
      if (res.ok) {
        setNotice("确认邮件已重新发送，请查收后完成确认。");
      } else {
        setError(res.error ?? "重发失败，请稍后重试。");
      }
    });
  }

  return (
    <AuthShell
      title="创建账号"
      subtitle="建立属于你的私人成长空间"
      footer={
        <>
          已有账号？<Link href="/login" className="text-accent hover:underline">登录</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="昵称" name="name" placeholder="你希望被怎么称呼" required />
        <Input label="邮箱" name="email" type="email" placeholder="you@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input label="密码" name="password" type="password" placeholder="设置密码" autoComplete="new-password" required />
        {notice && <p className="text-xs text-sage" role="status">{notice}</p>}
        {error && <p className="text-xs text-accent" role="alert">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" loading={pending}>
          注册并继续
        </Button>
        {notice && (
          <Button type="button" variant="ghost" className="w-full" loading={resending} onClick={handleResend}>
            重新发送确认邮件
          </Button>
        )}
      </form>
    </AuthShell>
  );
}
