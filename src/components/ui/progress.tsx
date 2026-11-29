import { clampPercent, cn } from "@/lib/utils";

type Tone = "accent" | "sage" | "ink" | "bluegray";

const barStyles: Record<Tone, string> = {
  accent: "bg-accent",
  sage: "bg-sage",
  ink: "bg-ink",
  bluegray: "bg-bluegray",
};

interface ProgressProps {
  value: number;
  tone?: Tone;
  size?: "sm" | "md";
  label?: string;
  className?: string;
}

export function Progress({ value, tone = "accent", size = "md", label, className }: ProgressProps) {
  const percent = clampPercent(value);
  return (
    <div className={cn("w-full", className)}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-muted">{label}</span>
          <span className="font-medium text-ink">{percent}%</span>
        </div>
      )}
      <div
        className={cn("w-full overflow-hidden rounded-full bg-line/70", size === "sm" ? "h-1.5" : "h-2")}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={cn("h-full rounded-full transition-all", barStyles[tone])} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
