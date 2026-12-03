import { Lock, Sparkles, Zap, Flame, Target, GitBranch, Medal, type LucideIcon } from "lucide-react";
import type { AchievementDTO, AchievementTier } from "@/lib/achievements/domain";
import { TIER_LABEL } from "@/lib/achievements/domain";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  zap: Zap,
  flame: Flame,
  target: Target,
  "git-branch": GitBranch,
  medal: Medal,
};

const tierRing: Record<AchievementTier, string> = {
  bronze: "border-sand/40 bg-sand/10 text-sand",
  silver: "border-mist/40 bg-mist/10 text-mist",
  gold: "border-gold/40 bg-gold/10 text-gold",
  platinum: "border-primary/40 bg-primary/10 text-primary",
};

interface AchievementBadgeProps {
  achievement: AchievementDTO;
  locked?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/** 成就徽章：解锁态按稀有度配色，未解锁置灰并显示锁。 */
export function AchievementBadge({ achievement, locked, size = "md", className }: AchievementBadgeProps) {
  const isLocked = locked ?? !achievement.unlockedAt;
  const Icon = ICONS[achievement.icon ?? ""] ?? Medal;
  const box = size === "sm" ? "h-9 w-9 rounded-button" : "h-12 w-12 rounded-card";

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center border",
          box,
          isLocked ? "border-line bg-surface-2 text-muted" : tierRing[achievement.tier],
        )}
      >
        {isLocked ? <Lock className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} /> : <Icon className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-sm font-semibold text-text">{achievement.title}</p>
          <span className="text-[10px] text-muted">{TIER_LABEL[achievement.tier]}</span>
        </div>
        {achievement.description && <p className="truncate text-xs text-muted">{achievement.description}</p>}
      </div>
    </div>
  );
}
