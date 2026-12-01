import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Sidebar } from "./sidebar";
import { NAV_ITEMS } from "@/lib/navigation";

interface AppShellProps {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}

export function AppShell({ title, children, aside }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line lg:block">
        <Sidebar activePath={title} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-line bg-surface">
            <Sidebar activePath={title} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-bg/80 px-4 py-3 backdrop-blur lg:px-6">
          <button
            className="rounded-button p-2 text-muted hover:bg-surface-2 lg:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="打开菜单"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="text-base font-bold tracking-tight">{title}</h1>
        </header>

        <div className="container-app flex gap-6 py-6">
          <main className="min-w-0 flex-1">{children}</main>
          {aside && <aside className="hidden w-80 shrink-0 xl:block">{aside}</aside>}
        </div>
      </div>
    </div>
  );
}

export function titleForRoute(route: string): string {
  const match = NAV_ITEMS.find((item) => item.hash === `#${route}`);
  return match?.label ?? "控制台";
}
