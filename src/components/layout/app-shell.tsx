"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: ReactNode;
  aside?: ReactNode;
}

function titleFor(pathname: string): string {
  const match = NAV_ITEMS.find((item) => item.href === pathname);
  return match?.label ?? "控制台";
}

export function AppShell({ children, aside }: AppShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const title = titleFor(pathname);

  return (
    <div className="min-h-screen">
      {/* 桌面端侧边栏 */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-background lg:block">
        <Sidebar activePath={pathname} />
      </aside>

      {/* 移动端抽屉 */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setDrawerOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-line bg-background shadow-pop">
            <Sidebar activePath={pathname} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <Topbar title={title} onMenuClick={() => setDrawerOpen(true)} />

        <div className="container-app flex gap-6 py-6">
          <main className="min-w-0 flex-1">{children}</main>
          {aside && <aside className="hidden w-80 shrink-0 xl:block">{aside}</aside>}
        </div>
      </div>
    </div>
  );
}
