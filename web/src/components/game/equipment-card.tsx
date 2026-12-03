import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EquippedItem {
  title: string;
  icon?: LucideIcon;
}

interface EquipmentCardProps {
  slot: string;
  item?: EquippedItem | null;
  className?: string;
}

/** 装备槽位：未装备时显示占位，不填充虚构外观。 */
export function EquipmentCard({ slot, item, className }: EquipmentCardProps) {
  const Icon = item?.icon;
  return (
    <div className={cn("flex items-center gap-3 rounded-card border border-line bg-surface px-3 py-2.5", className)}>
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-button border",
          item ? "border-primary/30 bg-primary/10 text-primary" : "border-dashed border-line text-muted",
        )}
      >
        {Icon ? <Icon className="h-4 w-4" /> : <span className="text-xs text-muted">—</span>}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] text-muted">{slot}</p>
        <p className="truncate text-sm font-medium text-text">{item?.title ?? "空槽位"}</p>
      </div>
    </div>
  );
}
