import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "accent" | "sage" | "bluegray" | "brown" | "muted" | "outline";

const toneStyles: Record<Tone, string> = {
  accent: "bg-accent-soft text-accent",
  sage: "bg-[#E8EDE6] text-sage",
  bluegray: "bg-[#E9EEF1] text-bluegray",
  brown: "bg-[#F0E9DD] text-brown",
  muted: "bg-line/70 text-muted",
  outline: "border border-line text-muted",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export function Badge({ tone = "muted", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium",
        toneStyles[tone],
        className,
      )}
      {...props}
    />
  );
}
