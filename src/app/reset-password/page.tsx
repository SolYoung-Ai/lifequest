"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/layout/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { resetPasswordAction } from "@/server/auth/actions";

export default function ResetPasswordPage() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await resetPasswordAction(formData);
      if (res.ok) {
        setSent(true);
      } else {
        setError(res.error ?? "发送失败，请稍后重试。");
      }
    });
  }

  return (
    <AuthShell title="重置密码" subtitle="我们将向你的邮箱发送重置链接" footer={<Link href="/login" className="text-accent hover:underline">返回登录</Link>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="邮箱" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        {error && <p className="text-xs text-accent" role="alert">{error}</p>}
        {sent && <p className="text-xs text-sage" role="status">重置链接已发送，请查收邮箱。</p>}
        <Button type="submit" variant="primary" className="w-full" loading={pending}>
          发送重置链接
        </Button>
      </form>
    </AuthShell>
  );
}
