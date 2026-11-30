"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Target, CalendarDays, ListChecks, GitBranch } from "lucide-react";
import {
  GOAL_TIERS,
  PRIORITY_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  TIER_BADGE_TONE,
  TIER_LABEL,
  type GoalBoardDTO,
  type GoalDTO,
} from "@/lib/plan/domain";
import { deleteGoalAction } from "@/server/plan/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { Dialog } from "@/components/ui/dialog";
import { GoalFormDialog } from "./goal-form-dialog";

function fmtDate(iso: string | null): string {
  return iso ?? "未设定";
}

interface PlanBoardProps {
  board: GoalBoardDTO;
}

export function PlanBoard({ board }: PlanBoardProps) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GoalDTO | null>(null);
  const [deleting, setDeleting] = useState<GoalDTO | null>(null);
  const [deletePending, startDelete] = useTransition();

  const questTitle = useMemo(() => new Map(board.quests.map((q) => [q.id, q.title])), [board.quests]);
  const skillName = useMemo(() => new Map(board.skills.map((s) => [s.id, s.name])), [board.skills]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(goal: GoalDTO) {
    setEditing(goal);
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
      const result = await deleteGoalAction(deleting.id);
      if (result.ok) {
        setDeleting(null);
        router.refresh();
      }
    });
  }

  function renderGoal(goal: GoalDTO, depth: number) {
    const progressNote =
      goal.children.length > 0
        ? `${goal.children.length} 个子目标`
        : goal.questTotal > 0
          ? `关联任务 ${goal.questDone}/${goal.questTotal}`
          : `人工确认 ${goal.manualProgress}%`;

    return (
      <div key={goal.id} className={depth > 0 ? "ml-5 border-l border-line pl-4" : ""}>
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-semibold tracking-tight text-ink">{goal.title}</h4>
                <Badge tone={TIER_BADGE_TONE[goal.tier]}>{TIER_LABEL[goal.tier]}</Badge>
                <Badge tone={STATUS_TONE[goal.status]}>{STATUS_LABEL[goal.status]}</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3 w-3" />
                  {fmtDate(goal.startDate)} → {fmtDate(goal.targetDate)}
                </span>
                <span>优先级 {goal.priority} · {PRIORITY_LABEL[goal.priority]}</span>
              </div>

              {goal.description && <p className="text-sm text-ink-soft">{goal.description}</p>}
              {goal.successCriteria && (
                <p className="text-xs text-muted">完成条件：{goal.successCriteria}</p>
              )}

              <Progress value={goal.progress} tone="accent" size="sm" label={`进度 ${goal.progress}% · ${progressNote}`} />

              {(goal.linkedQuestIds.length > 0 || goal.linkedSkillIds.length > 0) && (
                <div className="flex flex-wrap gap-1.5">
                  {goal.linkedQuestIds.map((questId) => (
                    <Badge key={`q-${questId}`} tone="bluegray">
                      <ListChecks className="h-3 w-3" />
                      {questTitle.get(questId) ?? "任务"}
                    </Badge>
                  ))}
                  {goal.linkedSkillIds.map((skillId) => (
                    <Badge key={`s-${skillId}`} tone="sage">
                      <GitBranch className="h-3 w-3" />
                      {skillName.get(skillId) ?? "技能"}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => openEdit(goal)}
                aria-label="编辑目标"
                className="rounded-sm p-1.5 text-muted transition-colors hover:bg-line/60 hover:text-ink"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeleting(goal)}
                aria-label="删除目标"
                className="rounded-sm p-1.5 text-muted transition-colors hover:bg-accent-soft hover:text-accent"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {goal.children.length > 0 && (
          <div className="mt-3 space-y-3">
            {goal.children.map((child) => renderGoal(child, depth + 1))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-ink">人生规划</h1>
          <p className="mt-0.5 text-xs text-muted">愿景 → 长期目标 → 里程碑 → 行动计划，逐层拆解并跟踪真实进度。</p>
        </div>
        <Button variant="accent" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> 新建目标
        </Button>
      </div>

      {board.goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="还没有目标"
          description="从 LIFE VISION 或长期目标开始，逐层拆解为里程碑与行动计划。"
          action={
            <Button variant="accent" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> 新建第一个目标
            </Button>
          }
        />
      ) : (
        GOAL_TIERS.map((tier) => {
          const roots = board.goals.filter((g) => g.tier === tier);
          if (roots.length === 0) return null;
          return (
            <section key={tier} className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{TIER_LABEL[tier]}</h2>
              <div className="space-y-3">{roots.map((goal) => renderGoal(goal, 0))}</div>
            </section>
          );
        })
      )}

      <GoalFormDialog open={formOpen} onClose={() => setFormOpen(false)} board={board} editing={editing} onSaved={handleSaved} />

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="删除目标"
        description="删除后将解除其关联任务、技能与子目标关系，该操作不可撤销。"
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
