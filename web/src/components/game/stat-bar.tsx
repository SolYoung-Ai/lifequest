import type { LucideIcon } from "lucide-react";
import { cn, clampPercent } from "@/lib/utils";

type BarTone = "forest" | "primary" | "gold";

const toneBar: Record<BarTone, string> = {
  forest: "bg-forest",
  primary: "bg-primary",
  gold: "bg-gold",
};

interface StatBarProps {
  label: string;
  icon?: LucideIcon;
  /** null 表示该属性尚未接入真实数据，展示占位而非虚构数值。 */
  value: number | null;
  max?: number;
  tone?: BarTone;
  className?: string;
}

/** HP / Energy 等状态条：真实数值驱动，空数据走占位。 */
export function StatBar({ label, icon: Icon, value, max = 100, tone = "forest", className }: StatBarProps) {
  const percent = value === null ? 0 : clampPercent((value / max) * 100);

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-muted">
          {Icon && <Icon className="h-3.5 w-3.5" />}
          {label}
        </span>
        <span className="num text-muted">
          {value === null ? "—" : `${value}/${max}`}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <div
          className={cn("h-full rounded-full transition-all duration-300 ease-cozy", toneBar[tone])}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
