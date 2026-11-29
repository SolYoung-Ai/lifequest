import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="container-app flex items-center justify-between py-6">
        <span className="text-sm font-semibold tracking-[0.18em] text-ink">LIFEQUEST</span>
        <Link href="/login">
          <Button variant="ghost" size="sm">登录</Button>
        </Link>
      </header>

      <main className="container-app flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.28em] text-accent">Personal Life Operating System</p>
        <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
          把人生当作一场
          <span className="text-accent">清醒的长期经营</span>
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-muted">
          认识自己、规划人生、发展技能、完成挑战、记录经历，并把每一段经历沉淀为可复用的经验。
        </p>
        <div className="flex gap-3">
          <Link href="/app">
            <Button size="lg">进入控制台</Button>
          </Link>
          <Link href="/onboarding">
            <Button size="lg" variant="outline">开始人生问答</Button>
          </Link>
        </div>
      </main>

      <footer className="container-app py-6 text-center text-xs text-muted">
        私人空间 · 数据默认不公开
      </footer>
    </div>
  );
}
