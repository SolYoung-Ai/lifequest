import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "primary" | "muted" | "outline" | "up" | "down";

const toneStyles: Record<Tone, string> = {
  primary: "bg-primary/10 text-primary",
  muted: "bg-surface-2 text-muted",
  outline: "border border-line text-muted bg-transparent",
  up: "bg-surface-2 text-text",
  down: "bg-surface-2 text-muted",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export function Badge({ tone = "muted", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-button px-2 py-0.5 text-xs font-semibold",
        toneStyles[tone],
        className,
      )}
      {...props}
    />
  );
}
