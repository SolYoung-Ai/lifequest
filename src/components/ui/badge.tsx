import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "accent" | "sage" | "bluegray" | "brown" | "muted" | "outline";

const toneStyles: Record<Tone, string> = {
  accent: "bg-accent text-ink",
  sage: "bg-sage/15 text-sage",
  bluegray: "bg-bluegray/15 text-bluegray",
  brown: "bg-brown/15 text-brown",
  muted: "bg-ink/10 text-ink-soft",
  outline: "border-ink text-muted bg-transparent",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export function Badge({ tone = "muted", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border-2 border-ink px-2 py-0.5 text-xs font-semibold",
        toneStyles[tone],
        className,
      )}
      {...props}
    />
  );
}
