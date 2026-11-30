import Link from "next/link";
import { Target } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import {
  STATUS_LABEL,
  STATUS_TONE,
  TIER_BADGE_TONE,
  TIER_LABEL,
  type GoalStatus,
} from "@/lib/plan/domain";
import type { HomeGoal } from "@/server/home/load";

interface MainGoalsProps {
  goals: HomeGoal[];
}

export function MainGoals({ goals }: MainGoalsProps) {
  return (
    <Card>
      <CardHeader
        title="主线目标"
        subtitle="愿景与长期目标进展"
        action={<Link href="/app/plan" className="text-xs text-accent hover:underline">规划</Link>}
      />
      <CardBody className="space-y-4">
        {goals.length === 0 ? (
          <EmptyState icon={Target} title="还没有主线目标" description="去人生规划建立你的愿景与长期目标。" />
        ) : (
          goals.map((goal) => {
            const status = goal.status as GoalStatus;
            return (
              <div key={goal.id}>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm text-ink">{goal.title}</span>
                  <Badge tone={TIER_BADGE_TONE[goal.tier]}>{TIER_LABEL[goal.tier]}</Badge>
                  <Badge tone={STATUS_TONE[status] ?? "muted"}>{STATUS_LABEL[status] ?? goal.status}</Badge>
                </div>
                <Progress value={goal.progress} tone="accent" size="sm" label={`进度 ${goal.progress}%`} />
              </div>
            );
          })
        )}
      </CardBody>
    </Card>
  );
}
