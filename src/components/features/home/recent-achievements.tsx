import Link from "next/link";
import { Trophy } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDateTime } from "@/lib/format";
import type { HomeAchievement } from "@/server/home/load";

const tierTone: Record<string, "brown" | "bluegray" | "accent"> = {
  bronze: "brown",
  silver: "bluegray",
  gold: "accent",
};

const tierLabel: Record<string, string> = {
  bronze: "铜",
  silver: "银",
  gold: "金",
};

interface RecentAchievementsProps {
  achievements: HomeAchievement[];
}

export function RecentAchievements({ achievements }: RecentAchievementsProps) {
  return (
    <Card>
      <CardHeader
        title="近期成就"
        subtitle="里程碑记录"
        action={<Link href="/app/achievements" className="text-xs text-accent hover:underline">全部</Link>}
      />
      <CardBody className="space-y-3">
        {achievements.length === 0 ? (
          <EmptyState icon={Trophy} title="暂未解锁成就" description="完成任务与目标后，成就会记录在这里。" />
        ) : (
          achievements.map((item) => (
            <div key={item.id} className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border-2 border-ink bg-ink/5">
                <Trophy className="h-4 w-4 text-muted" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink">{item.title}</p>
                <p className="text-xs text-muted">{fmtDateTime(item.unlockedAt)}</p>
              </div>
              <Badge tone={tierTone[item.tier] ?? "brown"}>{tierLabel[item.tier] ?? item.tier}</Badge>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  );
}
