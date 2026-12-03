import { levelFromXp } from "@/lib/xp";
import { clampPercent } from "@/lib/utils";
import { Progress } from "@/components/ui";

interface LevelProgressProps {
  xp: number;
  level?: number;
  showMeta?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/** 等级经验条：等级与进度均由真实 XP 推导，不另设虚构等级。 */
export function LevelProgress({ xp, level, showMeta = true, size = "md", className }: LevelProgressProps) {
  const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  const currentLevel = level ?? levelFromXp(safeXp);
  const withinLevel = safeXp % 100;
  const percent = clampPercent(withinLevel);
  const toNext = 100 - withinLevel;

  return (
    <div className={className}>
      {showMeta && (
        <div className="mb-1.5 flex items-baseline justify-between text-xs">
          <span className="font-semibold text-text">
            Lv.<span className="num">{currentLevel}</span>
          </span>
          <span className="num text-muted">
            {safeXp} XP · 距下级 {toNext}
          </span>
        </div>
      )}
      <Progress value={percent} tone="primary" size={size} />
    </div>
  );
}
