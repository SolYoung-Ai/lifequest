"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  Flag,
  CalendarDays,
  Zap,
  Target,
  GitBranch,
  ListChecks,
  PartyPopper,
} from "lucide-react";
import {
  QUEST_TYPES,
  TYPE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  DIFFICULTY_LABEL,
  PRIORITY_LABEL,
  type QuestBoardDTO,
  type QuestDTO,
  type QuestStatus,
} from "@/lib/quests/domain";
import {
  completeQuestAction,
  abandonQuestAction,
  deleteQuestAction,
} from "@/server/quests/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { QuestFormDialog } from "./quest-form-dialog";

type StatusFilter = "active" | "done" | "abandoned";

const FILTER_TABS: { key: StatusFilter; label: string }[] = [
  { key: "active", label: "进行中" },
  { key: "done", label: "已完成" },
  { key: "abandoned", label: "已放弃" },
];

interface QuestBoardProps {
  board: QuestBoardDTO;
}

export function QuestBoard({ board }: QuestBoardProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<StatusFilter>("active");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<QuestDTO | null>(null);
  const [deleting, setDeleting] = useState<QuestDTO | null>(null);
  const [completing, setCompleting] = useState<QuestDTO | null>(null);
  const [evidence, setEvidence] = useState("");
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();
  const [completePending, startComplete] = useTransition();

  const filtered = useMemo(() => {
    return board.quests.filter((quest) => {
      if (filter === "active") return quest.status === "open" || quest.status === "in_progress";
      if (filter === "done") return quest.status === "done";
      return quest.status === "abandoned";
    });
  }, [board.quests, filter]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(quest: QuestDTO) {
    setEditing(quest);
    setFormOpen(true);
  }

  function handleSaved() {
    setFormOpen(false);
    setEditing(null);
    router.refresh();
  }

  function confirmDelete() {
    if (!deleting) return;
    startDelete(async () => {
      const result = await deleteQuestAction(deleting.id);
      if (result.ok) {
        setDeleting(null);
        router.refresh();
      }
    });
  }

  function openComplete(quest: QuestDTO) {
    setCompleting(quest);
    setEvidence(quest.evidence ?? "");
    setCompleteError(null);
  }

  function confirmComplete() {
    if (!completing) return;
    startComplete(async () => {
      const result = await completeQuestAction(completing.id, evidence);
      if (!result.ok) {
        setCompleteError(result.error ?? "完成失败，请稍后重试。");
        return;
      }
      setCompleting(null);
      setEvidence("");
      const unlocked = result.newUnlocked ?? [];
      setFeedback(
        result.alreadyDone
          ? "该任务此前已完成，没有重复发放经验。"
          : `任务完成，+${result.xp} XP${unlocked.length > 0 ? `，解锁 ${unlocked.length} 项成就` : ""}。`,
      );
      router.refresh();
    });
  }

  function handleAbandon(quest: QuestDTO) {
    startDelete(async () => {
      const result = await abandonQuestAction(quest.id);
      if (result.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-ink">任务</h1>
          <p className="mt-0.5 text-xs text-muted">主线、支线、日常、限时挑战与人生 Boss；完成任务计入经验流水，未完成不扣经验。</p>
        </div>
        <Button variant="accent" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> 新建任务
        </Button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-md border border-sage/30 bg-sage/10 px-3 py-2 text-sm text-ink-soft">
          <PartyPopper className="h-4 w-4 text-sage" />
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs transition-colors",
              filter === tab.key
                ? "border-ink bg-ink text-surface"
                : "border-line bg-surface text-muted hover:text-ink",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="这里还没有任务"
          description="创建一个主线、支线、日常、限时挑战或人生 Boss 任务，推进你的人生计划。"
          action={
            <Button variant="accent" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> 新建第一个任务
            </Button>
          }
        />
      ) : (
        QUEST_TYPES.map((type) => {
          const quests = filtered.filter((q) => q.type === type);
          if (quests.length === 0) return null;
          return (
            <section key={type} className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{TYPE_LABEL[type]}</h2>
              <div className="space-y-3">
                {quests.map((quest) => (
                  <QuestCard
                    key={quest.id}
                    quest={quest}
                    onEdit={() => openEdit(quest)}
                    onDelete={() => setDeleting(quest)}
                    onComplete={() => openComplete(quest)}
                    onAbandon={() => handleAbandon(quest)}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}

      <QuestFormDialog open={formOpen} onClose={() => setFormOpen(false)} board={board} editing={editing} onSaved={handleSaved} />

      <Dialog
        open={completing !== null}
        onClose={() => setCompleting(null)}
        title="完成任务"
        description="确认完成后，系统在单事务内更新状态、写入经验流水并检查成就解锁；重复提交不会重复发奖。"
        footer={
          <>
            <Button variant="outline" onClick={() => setCompleting(null)} disabled={completePending}>
              取消
            </Button>
            <Button variant="accent" onClick={confirmComplete} loading={completePending}>
              确认完成
            </Button>
          </>
        }
      >
        {completing && (
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-ink">{completing.title}</p>
              <p className="mt-0.5 text-xs text-muted">奖励 +{completing.xpReward} XP</p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-soft">完成凭证</label>
              <textarea
                className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
                rows={3}
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                placeholder="留下产出链接、截图说明或结果记录"
              />
            </div>
            {completeError && <p className="text-xs text-accent">{completeError}</p>}
          </div>
        )}
      </Dialog>

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="删除任务"
        description="删除后仅移除该任务本身；历史经验流水保留，不会级联删除目标或技能。"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={deletePending}>
              取消
            </Button>
            <Button variant="accent" onClick={confirmDelete} loading={deletePending}>
              确认删除
            </Button>
          </>
        }
      >
        {deleting && <p className="text-sm text-ink">即将删除「{deleting.title}」。</p>}
      </Dialog>
    </div>
  );
}

interface QuestCardProps {
  quest: QuestDTO;
  onEdit: () => void;
  onDelete: () => void;
  onComplete: () => void;
  onAbandon: () => void;
}

function QuestCard({ quest, onEdit, onDelete, onComplete, onAbandon }: QuestCardProps) {
  const actionable = quest.status === "open" || quest.status === "in_progress";
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold tracking-tight text-ink">{quest.title}</h4>
            <Badge tone={STATUS_TONE[quest.status]}>{STATUS_LABEL[quest.status as QuestStatus]}</Badge>
            <Badge tone="bluegray">{DIFFICULTY_LABEL[quest.difficulty]}</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              {quest.startDate ? new Date(quest.startDate).toLocaleDateString("zh-CN") : "未设定开始"} →{" "}
              {quest.dueDate ? new Date(quest.dueDate).toLocaleDateString("zh-CN") : "未设定截止"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3 w-3" />+{quest.xpReward} XP
            </span>
            <span>优先级 {quest.priority} · {PRIORITY_LABEL[quest.priority]}</span>
          </div>

          {quest.description && <p className="text-sm text-ink-soft">{quest.description}</p>}

          {(quest.goalTitle || quest.skillName) && (
            <div className="flex flex-wrap gap-1.5">
              {quest.goalTitle && (
                <Badge tone="accent">
                  <Target className="h-3 w-3" />
                  {quest.goalTitle}
                </Badge>
              )}
              {quest.skillName && (
                <Badge tone="sage">
                  <GitBranch className="h-3 w-3" />
                  {quest.skillName}
                </Badge>
              )}
            </div>
          )}

          {quest.evidence && (
            <p className="rounded-md bg-background px-2.5 py-1.5 text-xs text-muted">凭证：{quest.evidence}</p>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {actionable && (
            <>
              <Button variant="accent" size="sm" onClick={onComplete}>
                <CheckCircle2 className="h-4 w-4" /> 完成
              </Button>
              <Button variant="ghost" size="sm" onClick={onAbandon}>
                <Flag className="h-4 w-4" /> 放弃
              </Button>
            </>
          )}
          <div className="flex gap-1">
            <button
              type="button"
              onClick={onEdit}
              aria-label="编辑任务"
              className="rounded-sm p-1.5 text-muted transition-colors hover:bg-line/60 hover:text-ink"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label="删除任务"
              className="rounded-sm p-1.5 text-muted transition-colors hover:bg-accent-soft hover:text-accent"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
