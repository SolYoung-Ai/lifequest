import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDate } from "@/lib/format";
import type { HomeQuest } from "@/server/home/load";

const statusLabel: Record<string, string> = {
  open: "待开始",
  in_progress: "进行中",
  done: "已完成",
  abandoned: "已放弃",
};

const statusTone: Record<string, "muted" | "accent" | "sage" | "outline"> = {
  open: "muted",
  in_progress: "accent",
  done: "sage",
  abandoned: "outline",
};

const difficultyLabel: Record<string, string> = {
  easy: "简单",
  normal: "中等",
  hard: "困难",
};

interface QuestListProps {
  quests: HomeQuest[];
}

export function QuestList({ quests }: QuestListProps) {
  return (
    <Card>
      <CardHeader
        title="进行中任务"
        subtitle="待开始与进行中的任务"
        action={<Link href="/app/quests" className="text-xs text-accent hover:underline">全部</Link>}
      />
      <CardBody className="space-y-3">
        {quests.length === 0 ? (
          <EmptyState icon={ListChecks} title="暂无进行中任务" description="去任务模块添加一个待办事项。" />
        ) : (
          quests.map((quest) => (
            <div key={quest.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">{quest.title}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {difficultyLabel[quest.difficulty] ?? quest.difficulty} · +{quest.xpReward} XP
                </p>
              </div>
              <span className="text-xs text-muted">{fmtDate(quest.dueDate)}</span>
              <Badge tone={statusTone[quest.status] ?? "muted"}>{statusLabel[quest.status] ?? quest.status}</Badge>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  );
}
