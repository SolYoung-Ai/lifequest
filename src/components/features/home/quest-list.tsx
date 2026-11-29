import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { previewQuests, type PreviewQuest, type PreviewQuestStatus } from "@/lib/preview";

const statusLabel: Record<PreviewQuestStatus, string> = {
  open: "待开始",
  in_progress: "进行中",
  done: "已完成",
};

const statusTone: Record<PreviewQuestStatus, "muted" | "accent" | "sage"> = {
  open: "muted",
  in_progress: "accent",
  done: "sage",
};

const difficultyLabel: Record<PreviewQuest["difficulty"], string> = {
  easy: "简单",
  normal: "中等",
  hard: "困难",
};

export function QuestList() {
  return (
    <Card>
      <CardHeader title="任务列表" subtitle="今日与近期待办" action={<Link href="/app/quests" className="text-xs text-accent hover:underline">全部</Link>} />
      <CardBody className="space-y-3">
        {previewQuests.map((quest) => (
          <div key={quest.id} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-ink">{quest.title}</p>
              <p className="mt-0.5 text-xs text-muted">
                {quest.category} · {difficultyLabel[quest.difficulty]} · +{quest.xp} XP
              </p>
            </div>
            <span className="text-xs text-muted">{quest.due}</span>
            <Badge tone={statusTone[quest.status]}>{statusLabel[quest.status]}</Badge>
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
