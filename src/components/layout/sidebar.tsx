"use client";

import Link from "next/link";
import { NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface SidebarProps {
  activePath: string;
  onNavigate?: () => void;
}

export function Sidebar({ activePath, onNavigate }: SidebarProps) {
  return (
    <div className="flex h-full flex-col bg-ink text-background">
      <div className="flex items-center gap-2 px-5 py-5">
        <span className="flex h-8 w-8 items-center justify-center rounded-sm border-2 border-accent bg-surface">
          <span className="h-2.5 w-2.5 bg-accent" />
        </span>
        <span className="pixel-hud text-sm font-bold tracking-[0.18em]">LIFEQUEST</span>
      </div>

      <nav className="flex-1 space-y-1.5 px-3">
        {NAV_ITEMS.map((item) => {
          const active = activePath === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group relative flex items-center gap-3 rounded-sm border-2 px-3 py-2 text-sm transition-colors",
                active
                  ? "border-accent bg-accent text-ink"
                  : "border-transparent text-background/70 hover:bg-white/10 hover:text-background",
              )}
            >
              {active && <span className="absolute left-0 h-5 w-1 bg-ink" />}
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t-2 border-white/10 px-5 py-4">
        <p className="text-[11px] leading-relaxed text-background/50">私人空间 · 数据默认不公开</p>
      </div>
    </div>
  );
}
