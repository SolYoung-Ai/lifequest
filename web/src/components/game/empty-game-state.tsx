import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyGameStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

/** 游戏化空状态：精致、克制，不伪造任何数值或记录。 */
export function EmptyGameState({ icon: Icon, title, description, action, className, compact }: EmptyGameStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line text-center",
        compact ? "px-4 py-6" : "px-6 py-10",
        className,
      )}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-button border border-line bg-surface-2 text-muted">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold text-text">{title}</p>
      {description && <p className="max-w-xs text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
