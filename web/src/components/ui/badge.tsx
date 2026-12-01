import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "primary" | "muted" | "outline" | "up" | "down";

const toneStyles: Record<Tone, string> = {
  primary: "bg-primary/15 text-primary",
  muted: "bg-surface-2 text-muted",
  outline: "border border-line text-muted bg-transparent",
  up: "bg-up/15 text-up",
  down: "bg-down/15 text-down",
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
