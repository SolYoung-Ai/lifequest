import Link from "next/link";
import { Button } from "@/components/ui/button";

const FEATURES = ["角色成长", "主线目标", "技能树", "任务挑战", "成就解锁", "人生存档"];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="container-app flex items-center justify-between py-6">
        <span className="pixel-hud flex items-center gap-2 text-sm font-bold tracking-[0.18em] text-ink">
          <span className="flex h-7 w-7 items-center justify-center rounded-sm border-2 border-ink bg-surface">
            <span className="h-2 w-2 bg-accent" />
          </span>
          LIFEQUEST
        </span>
        <Link href="/login">
          <Button variant="ghost" size="sm">登录</Button>
        </Link>
      </header>

      <main className="container-app flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
        <span className="pixel-hud inline-flex items-center gap-2 rounded-sm border-2 border-ink bg-surface px-3 py-1 text-xs font-semibold tracking-[0.22em] text-accent">
          <span className="h-2 w-2 bg-accent" />
          PERSONAL LIFE OS
        </span>
        <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">
          把人生当作一场
          <span className="relative inline-block text-accent">
            清醒的长期经营
            <span className="absolute inset-x-0 bottom-1 h-2 bg-accent/25" />
          </span>
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-muted">
          认识自己、规划人生、发展技能、完成挑战、记录经历，并把每一段经历沉淀为可复用的经验。
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/app">
            <Button size="lg">进入控制台</Button>
          </Link>
          <Link href="/onboarding">
            <Button size="lg" variant="outline">开始人生问答</Button>
          </Link>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {FEATURES.map((f) => (
            <span key={f} className="rounded-sm border-2 border-ink bg-surface px-2.5 py-1 text-xs font-semibold text-ink-soft">
              {f}
            </span>
          ))}
        </div>
      </main>

      <footer className="container-app py-6 text-center text-xs text-muted">
        私人空间 · 数据默认不公开
      </footer>
    </div>
  );
}
