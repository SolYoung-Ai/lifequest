import Link from "next/link";
import { Trophy } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { previewAchievements } from "@/lib/preview";

const tierTone: Record<"bronze" | "silver" | "gold", "brown" | "bluegray" | "accent"> = {
  bronze: "brown",
  silver: "bluegray",
  gold: "accent",
};

const tierLabel: Record<"bronze" | "silver" | "gold", string> = {
  bronze: "铜",
  silver: "银",
  gold: "金",
};

export function RecentAchievements() {
  return (
    <Card>
      <CardHeader title="最近成就" subtitle="里程碑记录" action={<Link href="/app/achievements" className="text-xs text-accent hover:underline">全部</Link>} />
      <CardBody className="space-y-3">
        {previewAchievements.map((item) => (
          <div key={item.title} className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-line/50">
              <Trophy className="h-4 w-4 text-muted" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink">{item.title}</p>
              <p className="text-xs text-muted">{item.unlockedAt}</p>
            </div>
            <Badge tone={tierTone[item.tier]}>{tierLabel[item.tier]}</Badge>
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
