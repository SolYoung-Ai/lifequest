"use client";

import { Menu, Search } from "lucide-react";

interface TopbarProps {
  title: string;
  onMenuClick: () => void;
}

export function Topbar({ title, onMenuClick }: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-background/90 px-4 backdrop-blur sm:px-6">
      <button
        onClick={onMenuClick}
        aria-label="打开导航"
        className="rounded-md p-2 text-ink hover:bg-line/60 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <h1 className="text-base font-semibold tracking-tight text-ink">{title}</h1>

      <div className="ml-auto flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-md border border-line bg-surface px-3 py-1.5 sm:flex">
          <Search className="h-4 w-4 text-muted" />
          <input
            placeholder="搜索任务、技能、存档…"
            className="w-40 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          />
        </div>
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brown/30 text-xs font-semibold text-ink">
          SY
        </div>
      </div>
    </header>
  );
}
