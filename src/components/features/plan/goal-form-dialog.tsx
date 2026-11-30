"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  GOAL_STATUSES,
  GOAL_TIERS,
  PRIORITY_LABEL,
  STATUS_LABEL,
  TIER_LABEL,
  type GoalBoardDTO,
  type GoalDTO,
  type GoalFormInput,
  type GoalTier,
} from "@/lib/plan/domain";
import { createGoalAction, updateGoalAction } from "@/server/plan/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface GoalFormDialogProps {
  open: boolean;
  onClose: () => void;
  board: GoalBoardDTO;
  editing: GoalDTO | null;
  onSaved: () => void;
}

const EMPTY_FORM: GoalFormInput = {
  title: "",
  tier: "action",
  description: "",
  parentGoalId: null,
  startDate: null,
  targetDate: null,
  priority: 3,
  status: "active",
  successCriteria: "",
  manualProgress: 0,
  linkedQuestIds: [],
  linkedSkillIds: [],
};

function flattenGoals(goals: GoalDTO[]): GoalDTO[] {
  const out: GoalDTO[] = [];
  const walk = (nodes: GoalDTO[]) => {
    for (const node of nodes) {
      out.push(node);
      walk(node.children);
    }
  };
  walk(goals);
  return out;
}

function collectDescendants(goal: GoalDTO, all: GoalDTO[]): Set<string> {
  const childrenOf = new Map<string, GoalDTO[]>();
  for (const g of all) {
    if (!g.parentGoalId) continue;
    const list = childrenOf.get(g.parentGoalId) ?? [];
    list.push(g);
    childrenOf.set(g.parentGoalId, list);
  }
  const out = new Set<string>();
  const stack = [...(childrenOf.get(goal.id) ?? [])];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (out.has(current.id)) continue;
    out.add(current.id);
    stack.push(...(childrenOf.get(current.id) ?? []));
  }
  return out;
}

const selectClass =
  "h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

const textareaClass =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

export function GoalFormDialog({ open, onClose, board, editing, onSaved }: GoalFormDialogProps) {
  const [form, setForm] = useState<GoalFormInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const allGoals = useMemo(() => flattenGoals(board.goals), [board.goals]);

  const parentOptions = useMemo(() => {
    if (!editing) return allGoals;
    const excluded = collectDescendants(editing, allGoals);
    excluded.add(editing.id);
    return allGoals.filter((g) => !excluded.has(g.id));
  }, [allGoals, editing]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        title: editing.title,
        tier: editing.tier,
        description: editing.description ?? "",
        parentGoalId: editing.parentGoalId,
        startDate: editing.startDate,
        targetDate: editing.targetDate,
        priority: editing.priority,
        status: editing.status,
        successCriteria: editing.successCriteria ?? "",
        manualProgress: editing.manualProgress,
        linkedQuestIds: editing.linkedQuestIds,
        linkedSkillIds: editing.linkedSkillIds,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, editing]);

  function patch<K extends keyof GoalFormInput>(key: K, value: GoalFormInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleInList(key: "linkedQuestIds" | "linkedSkillIds", id: string) {
    setForm((prev) => {
      const list = prev[key];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      return { ...prev, [key]: next };
    });
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = editing
        ? await updateGoalAction(editing.id, form)
        : await createGoalAction(form);
      if (!result.ok) {
        setError(result.error ?? "保存失败，请稍后重试。");
        return;
      }
      onSaved();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "编辑目标" : "新建目标"}
      description="四级规划：愿景 → 长期 → 里程碑 → 行动。"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button variant="accent" type="submit" form="goal-form" loading={pending}>
            {editing ? "保存修改" : "创建目标"}
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="目标标题"
          value={form.title}
          onChange={(e) => patch("title", e.target.value)}
          placeholder="例如：一年内完成产品 MVP 上线"
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">层级</label>
            <select
              className={selectClass}
              value={form.tier}
              onChange={(e) => patch("tier", e.target.value as GoalTier)}
            >
              {GOAL_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {TIER_LABEL[tier]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">父级目标</label>
            <select
              className={selectClass}
              value={form.parentGoalId ?? ""}
              onChange={(e) => patch("parentGoalId", e.target.value || null)}
            >
              <option value="">无（顶层目标）</option>
              {parentOptions.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {TIER_LABEL[goal.tier]} · {goal.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">描述</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={form.description}
            onChange={(e) => patch("description", e.target.value)}
            placeholder="这个目标要解决什么问题、指向什么结果"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="开始时间"
            type="date"
            value={form.startDate ?? ""}
            onChange={(e) => patch("startDate", e.target.value || null)}
          />
          <Input
            label="截止时间"
            type="date"
            value={form.targetDate ?? ""}
            onChange={(e) => patch("targetDate", e.target.value || null)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">优先级</label>
            <select
              className={selectClass}
              value={form.priority}
              onChange={(e) => patch("priority", Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5].map((p) => (
                <option key={p} value={p}>
                  {p} · {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">状态</label>
            <select
              className={selectClass}
              value={form.status}
              onChange={(e) => patch("status", e.target.value as GoalFormInput["status"])}
            >
              {GOAL_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">确认进度（%）</label>
            <Input
              type="number"
              min={0}
              max={100}
              value={form.manualProgress}
              onChange={(e) => patch("manualProgress", Number(e.target.value))}
              hint="无子目标/任务时使用"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">完成条件</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={form.successCriteria}
            onChange={(e) => patch("successCriteria", e.target.value)}
            placeholder="满足哪些可检验的条件，即视为目标达成"
          />
        </div>

        {board.quests.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">关联任务</label>
            <div className="max-h-28 space-y-1.5 overflow-y-auto rounded-md border border-line p-2">
              {board.quests.map((quest) => (
                <label key={quest.id} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={form.linkedQuestIds.includes(quest.id)}
                    onChange={() => toggleInList("linkedQuestIds", quest.id)}
                    className="accent-accent"
                  />
                  <span className="truncate">{quest.title}</span>
                  <span className="ml-auto text-xs text-muted">{quest.status}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {board.skills.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">关联技能</label>
            <div className="max-h-28 space-y-1.5 overflow-y-auto rounded-md border border-line p-2">
              {board.skills.map((skill) => (
                <label key={skill.id} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={form.linkedSkillIds.includes(skill.id)}
                    onChange={() => toggleInList("linkedSkillIds", skill.id)}
                    className="accent-accent"
                  />
                  <span className="truncate">{skill.name}</span>
                  {skill.category && <span className="ml-auto text-xs text-muted">{skill.category}</span>}
                </label>
              ))}
            </div>
          </div>
        )}

        {error && <p className={cn("text-xs text-accent")}>{error}</p>}
      </form>
    </Dialog>
  );
}
