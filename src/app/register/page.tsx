"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/layout/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { signupAction } from "@/server/auth/actions";

export default function RegisterPage() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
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
          setNotice("账号已创建，请确认邮箱后再登录；本地联调可用确认脚本将账号标记为已确认。");
        } else {
          router.push("/onboarding");
        }
      } else {
        setError(res.error ?? "注册失败，请稍后重试。");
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
        <Input label="邮箱" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        <Input label="密码" name="password" type="password" placeholder="设置密码" autoComplete="new-password" required />
        {notice && <p className="text-xs text-sage" role="status">{notice}</p>}
        {error && <p className="text-xs text-accent" role="alert">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" loading={pending}>
          注册并继续
        </Button>
      </form>
    </AuthShell>
  );
}
