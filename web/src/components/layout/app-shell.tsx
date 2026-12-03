import { useEffect, useState, type ReactNode } from "react";
import { Menu, Sun, Moon, X, Home, ListChecks, Target, Trophy, Settings, WifiOff } from "lucide-react";
import { Sidebar } from "./sidebar";
import { PlayerPanel } from "./player-panel";
import { NAV_ITEMS, navItemForHash } from "@/lib/navigation";
import { navigate } from "@/lib/router";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface AppShellProps {
  title: string;
  children: ReactNode;
}

/** 移动端底部导航核心项。 */
const MOBILE_NAV = [
  { label: "首页", hash: "#/", icon: Home },
  { label: "任务", hash: "#/quests", icon: ListChecks },
  { label: "目标", hash: "#/plan", icon: Target },
  { label: "成就", hash: "#/achievements", icon: Trophy },
  { label: "设置", hash: "#/settings", icon: Settings },
];

export function AppShell({ title, children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [offline, setOffline] = useState(() => typeof navigator === "undefined" ? false : !navigator.onLine);
  const { theme, toggle } = useTheme();

  useEffect(() => {
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  return (
    <div className="min-h-screen">
      {/* 桌面固定侧栏 */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden border-r border-line bg-surface lg:block",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <Sidebar activePath={routeFromTitle(title)} collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      </aside>

      {/* 移动端抽屉导航 */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-line bg-surface">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="关闭菜单"
              className="absolute right-3 top-3 rounded-button p-1.5 text-muted hover:bg-surface-2"
            >
              <X className="h-4 w-4" />
            </button>
            <Sidebar activePath={routeFromTitle(title)} collapsed={false} onToggle={() => undefined} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* 主区域 */}
      <div className={cn("flex min-h-screen flex-col", collapsed ? "lg:pl-16" : "lg:pl-64")}>
        {offline && (
          <div className="flex items-center justify-center gap-1.5 border-b border-line bg-primary/10 px-4 py-1.5 text-xs text-primary">
            <WifiOff className="h-3.5 w-3.5" /> 当前离线：数据仅保存在本机，AI 等联网功能暂不可用。
          </div>
        )}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-bg/85 px-4 py-3 backdrop-blur lg:px-6">
          <button
            className="rounded-button p-2 text-muted hover:bg-surface-2 lg:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="打开菜单"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-base font-bold tracking-tight">{title}</h1>
          <button
            type="button"
            onClick={toggle}
            aria-label="切换主题"
            className="rounded-button p-2 text-muted hover:bg-surface-2 hover:text-text"
          >
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </header>

        <div className="container-app flex flex-1 gap-6 py-6 pb-24 lg:pb-6">
          <main className="min-w-0 flex-1">{children}</main>
          <div className="hidden w-80 shrink-0 xl:block">
            <PlayerPanel />
          </div>
        </div>

        {/* 移动端底部导航 */}
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-app items-center justify-around px-2">
            {MOBILE_NAV.map((item) => {
              const active = navItemForHash(item.hash)?.label === title;
              return (
                <button
                  key={item.hash}
                  type="button"
                  onClick={() => navigate(item.hash)}
                  className={cn(
                    "flex flex-col items-center gap-1 px-3 py-2.5 text-[10px]",
                    active ? "text-primary" : "text-muted",
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

function routeFromTitle(title: string): string {
  const match = NAV_ITEMS.find((item) => item.label === title);
  return match?.hash.replace("#", "") ?? "/";
}

export function titleForRoute(route: string): string {
  return navItemForHash(`#${route}`)?.label ?? "首页";
}
