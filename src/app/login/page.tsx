"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/layout/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** 阶段 1：登录界面骨架。真实邮箱/密码认证在阶段 2 接入 Supabase Auth。 */
export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    // 仅为界面反馈演示，不发起真实鉴权请求。
    window.setTimeout(() => router.push("/app"), 600);
  }

  return (
    <AuthShell title="欢迎回来" subtitle="继续经营你的人生进程" footer={<>还没有账号？<Link href="/register" className="text-accent hover:underline">注册</Link></>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="邮箱" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        <Input label="密码" name="password" type="password" placeholder="输入密码" autoComplete="current-password" required />
        <Button type="submit" variant="primary" className="w-full" loading={loading}>
          登录
        </Button>
      </form>
    </AuthShell>
  );
}
