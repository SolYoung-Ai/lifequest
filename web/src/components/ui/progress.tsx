import { clampPercent, cn } from "@/lib/utils";

type Tone = "primary" | "muted" | "text" | "surface";

const barStyles: Record<Tone, string> = {
  primary: "bg-gradient-to-r from-primary to-primary-bright",
  muted: "bg-muted",
  text: "bg-text",
  surface: "bg-surface-2",
};

interface ProgressProps {
  value: number;
  tone?: Tone;
  size?: "sm" | "md";
  label?: string;
  className?: string;
}

export function Progress({ value, tone = "primary", size = "md", label, className }: ProgressProps) {
  const percent = clampPercent(value);
  return (
    <div className={cn("w-full", className)}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-muted">{label}</span>
          <span className="num font-medium text-text">{percent}%</span>
        </div>
      )}
      <div
        className={cn(
          "w-full overflow-hidden rounded-full bg-surface-2",
          size === "sm" ? "h-2.5" : "h-3.5",
        )}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={cn("h-full transition-all", barStyles[tone])} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
