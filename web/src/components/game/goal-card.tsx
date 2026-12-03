import type { GoalDTO } from "@/lib/plan/domain";
import { TIER_LABEL, STATUS_LABEL, TIER_BADGE_TONE, STATUS_TONE } from "@/lib/plan/domain";
import { Badge, Progress } from "@/components/ui";
import { cn } from "@/lib/utils";

interface GoalCardProps {
  goal: GoalDTO;
  onClick?: () => void;
  className?: string;
}

/** 目标卡片：进度来自真实关联任务完成占比/手动进度，不前端伪造。 */
export function GoalCard({ goal, onClick, className }: GoalCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-card border border-line bg-surface p-4 text-left transition-all duration-200 ease-cozy",
        onClick && "card-hover",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={TIER_BADGE_TONE[goal.tier]}>{TIER_LABEL[goal.tier]}</Badge>
        <Badge tone={STATUS_TONE[goal.status]}>{STATUS_LABEL[goal.status]}</Badge>
      </div>
      <h4 className="mt-2 truncate text-sm font-semibold text-text">{goal.title}</h4>
      <div className="mt-3 space-y-1.5">
        <Progress value={goal.progress} size="sm" />
        <div className="flex justify-between text-[11px] text-muted">
          <span className="num">{goal.progress}%</span>
          <span className="num">
            任务 {goal.questDone}/{goal.questTotal}
          </span>
        </div>
      </div>
    </button>
  );
}
