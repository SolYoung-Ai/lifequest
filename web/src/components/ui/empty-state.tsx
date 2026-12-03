import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line px-6 py-12 text-center", className)}>
      <span className="flex h-11 w-11 items-center justify-center rounded-button border border-line bg-surface-2">
        <Icon className="h-5 w-5 text-muted" />
      </span>
      <p className="text-sm font-semibold text-text">{title}</p>
      {description && <p className="max-w-xs text-xs text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
