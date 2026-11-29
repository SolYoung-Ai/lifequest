"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/layout/auth-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** 阶段 1：注册界面骨架。真实建档与认证在阶段 2 接入。 */
export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    window.setTimeout(() => router.push("/onboarding"), 600);
  }

  return (
    <AuthShell title="创建账号" subtitle="建立属于你的私人成长空间" footer={<>已有账号？<Link href="/login" className="text-accent hover:underline">登录</Link></>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="昵称" name="name" placeholder="你希望被怎么称呼" required />
        <Input label="邮箱" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        <Input label="密码" name="password" type="password" placeholder="设置密码" autoComplete="new-password" required />
        <Button type="submit" variant="primary" className="w-full" loading={loading}>
          注册并继续
        </Button>
      </form>
    </AuthShell>
  );
}
