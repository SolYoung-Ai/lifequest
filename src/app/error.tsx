"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Something broke</p>
      <h1 className="text-xl font-semibold text-ink">页面出现了问题</h1>
      <p className="max-w-sm text-sm text-muted">这次操作未能完成，请重试；若问题持续出现，请反馈给系统设置中的诊断信息。</p>
      <Button variant="outline" onClick={reset}>
        重新加载
      </Button>
    </div>
  );
}
