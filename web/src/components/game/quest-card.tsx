import { CalendarDays, Zap } from "lucide-react";
import type { QuestRecord } from "@/storage/db";
import {
  TYPE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  DIFFICULTY_LABEL,
} from "@/lib/quests/domain";
import { Badge } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

interface QuestCardProps {
  quest: QuestRecord;
  onClick?: () => void;
  className?: string;
}

/** 任务卡片（首页/列表复用的只读呈现）。 */
export function QuestCard({ quest, onClick, className }: QuestCardProps) {
  const done = quest.status === "done";
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-card border border-line bg-surface p-4 text-left transition-all duration-200 ease-cozy",
        onClick && "card-hover",
        done && "opacity-70",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className={cn("truncate text-sm font-semibold text-text", done && "line-through")}>
              {quest.title}
            </h4>
            <Badge tone={STATUS_TONE[quest.status as keyof typeof STATUS_TONE] ?? "muted"}>
              {STATUS_LABEL[quest.status as keyof typeof STATUS_LABEL] ?? quest.status}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span>{TYPE_LABEL[quest.type as keyof typeof TYPE_LABEL] ?? quest.type}</span>
            <span>难度 {DIFFICULTY_LABEL[quest.difficulty as keyof typeof DIFFICULTY_LABEL] ?? quest.difficulty}</span>
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3 w-3" />+{quest.xpReward} XP
            </span>
            {quest.dueDate && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3 w-3" />
                {fmtDate(quest.dueDate)}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
