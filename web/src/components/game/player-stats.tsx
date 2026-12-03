import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PlayerStatItem {
  label: string;
  value: number | string;
  icon?: LucideIcon;
  hint?: string;
}

interface PlayerStatsProps {
  items: PlayerStatItem[];
  columns?: 2 | 3 | 4;
  className?: string;
}

/** 玩家属性 / 资产摘要网格。 */
export function PlayerStats({ items, columns = 4, className }: PlayerStatsProps) {
  const cols = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[columns];
  return (
    <div className={cn("grid gap-3", cols, className)}>
      {items.map((item) => (
        <div key={item.label} className="rounded-card border border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-1.5 text-muted">
            {item.icon && <item.icon className="h-3.5 w-3.5" />}
            <span className="text-xs">{item.label}</span>
          </div>
          <p className="num mt-1 text-xl font-bold text-text">{item.value}</p>
          {item.hint && <p className="mt-0.5 text-[11px] text-muted">{item.hint}</p>}
        </div>
      ))}
    </div>
  );
}
