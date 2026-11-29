import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-semibold text-ink">404</h1>
      <p className="text-sm text-muted">你要找的页面不存在或已被移动。</p>
      <Link href="/app">
        <Button variant="outline">返回控制台</Button>
      </Link>
    </div>
  );
}
