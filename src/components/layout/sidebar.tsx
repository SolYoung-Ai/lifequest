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
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-5 py-5">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink">
          <span className="h-2 w-2 rounded-full bg-accent" />
        </span>
        <span className="text-sm font-semibold tracking-[0.18em] text-ink">LIFEQUEST</span>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active = activePath === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                active ? "bg-line/60 text-ink" : "text-muted hover:bg-line/40 hover:text-ink",
              )}
            >
              {active && <span className="absolute left-0 h-5 w-0.5 rounded-full bg-accent" />}
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line px-5 py-4">
        <p className="text-[11px] leading-relaxed text-muted">私人空间 · 数据默认不公开</p>
      </div>
    </div>
  );
}
