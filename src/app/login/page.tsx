"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/layout/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { loginAction } from "@/server/auth/actions";

export default function LoginPage() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await loginAction(formData);
      if (res.ok) {
        router.push("/app");
      } else {
        setError(res.error ?? "登录失败，请稍后重试。");
      }
    });
  }

  return (
    <AuthShell
      title="欢迎回来"
      subtitle="继续经营你的人生进程"
      footer={
        <>
          还没有账号？<Link href="/register" className="text-accent hover:underline">注册</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="邮箱" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        <Input label="密码" name="password" type="password" placeholder="输入密码" autoComplete="current-password" required />
        {error && <p className="text-xs text-accent" role="alert">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" loading={pending}>
          登录
        </Button>
      </form>
      <div className="mt-4 text-center">
        <Link href="/reset-password" className="text-xs text-muted hover:text-ink">
          忘记密码？
        </Link>
      </div>
    </AuthShell>
  );
}
