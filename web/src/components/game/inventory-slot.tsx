import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface InventorySlotProps {
  name?: string;
  count?: number;
  icon?: LucideIcon;
  locked?: boolean;
  className?: string;
}

/** 背包格子：空槽位为虚线占位；有物品时展示图标、名称与堆叠数。 */
export function InventorySlot({ name, count, icon: Icon, locked, className }: InventorySlotProps) {
  const empty = !name;
  return (
    <div
      className={cn(
        "flex aspect-square flex-col items-center justify-center gap-1.5 rounded-card border p-2 text-center",
        empty || locked ? "border-dashed border-line bg-surface-2 text-muted" : "border-line bg-surface",
        className,
      )}
    >
      {Icon && !empty ? <Icon className="h-5 w-5 text-primary" /> : <span className="h-5 w-5" />}
      <span className="w-full truncate text-[11px] text-text">{name ?? "空"}</span>
      {typeof count === "number" && count > 0 && <span className="num text-[10px] text-muted">×{count}</span>}
    </div>
  );
}
