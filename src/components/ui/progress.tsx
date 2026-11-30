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
          <span className="pixel-hud font-medium text-ink">{percent}%</span>
        </div>
      )}
      <div
        className={cn(
          "w-full overflow-hidden rounded-sm border-2 border-ink bg-ink/10",
          size === "sm" ? "h-2.5" : "h-3.5",
        )}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn("h-full transition-all", barStyles[tone])}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
