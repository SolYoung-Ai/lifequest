"use client";

import { useEffect, useState, useTransition } from "react";
import {
  QUEST_TYPES,
  QUEST_STATUSES,
  DIFFICULTIES,
  TYPE_LABEL,
  STATUS_LABEL,
  DIFFICULTY_LABEL,
  PRIORITY_LABEL,
  type QuestBoardDTO,
  type QuestDTO,
  type QuestFormInput,
  type QuestType,
  type QuestStatus,
  type Difficulty,
} from "@/lib/quests/domain";
import { createQuestAction, updateQuestAction } from "@/server/quests/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface QuestFormDialogProps {
  open: boolean;
  onClose: () => void;
  board: QuestBoardDTO;
  editing: QuestDTO | null;
  onSaved: () => void;
}

const EMPTY_FORM: QuestFormInput = {
  title: "",
  description: "",
  type: "main",
  status: "open",
  difficulty: "normal",
  priority: 3,
  xpReward: 20,
  startDate: null,
  dueDate: null,
  goalId: null,
  skillId: null,
  evidence: "",
};

const selectClass =
  "h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";
const textareaClass =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

export function QuestFormDialog({ open, onClose, board, editing, onSaved }: QuestFormDialogProps) {
  const [form, setForm] = useState<QuestFormInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        title: editing.title,
        description: editing.description ?? "",
        type: editing.type,
        status: editing.status,
        difficulty: editing.difficulty,
        priority: editing.priority,
        xpReward: editing.xpReward,
        startDate: editing.startDate,
        dueDate: editing.dueDate,
        goalId: editing.goalId,
        skillId: editing.skillId,
        evidence: editing.evidence ?? "",
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, editing]);

  function patch<K extends keyof QuestFormInput>(key: K, value: QuestFormInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = editing ? await updateQuestAction(editing.id, form) : await createQuestAction(form);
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
      title={editing ? "编辑任务" : "新建任务"}
      description="类型、时间、优先级、奖励经验与关联目标 / 技能都可以在这里维护。"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button variant="accent" type="submit" form="quest-form" loading={pending}>
            {editing ? "保存修改" : "创建任务"}
          </Button>
        </>
      }
    >
      <form id="quest-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="任务名称"
          value={form.title}
          onChange={(e) => patch("title", e.target.value)}
          placeholder="例如：完成一节剪辑课程练习"
          required
        />

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">任务描述</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={form.description}
            onChange={(e) => patch("description", e.target.value)}
            placeholder="任务要做什么、做到什么程度"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">任务类型</label>
            <select
              className={selectClass}
              value={form.type}
              onChange={(e) => patch("type", e.target.value as QuestType)}
            >
              {QUEST_TYPES.map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABEL[type]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">状态</label>
            <select
              className={selectClass}
              value={form.status}
              onChange={(e) => patch("status", e.target.value as QuestStatus)}
            >
              {QUEST_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">难度</label>
            <select
              className={selectClass}
              value={form.difficulty}
              onChange={(e) => patch("difficulty", e.target.value as Difficulty)}
            >
              {DIFFICULTIES.map((difficulty) => (
                <option key={difficulty} value={difficulty}>
                  {DIFFICULTY_LABEL[difficulty]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">优先级</label>
            <select
              className={selectClass}
              value={form.priority}
              onChange={(e) => patch("priority", Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>
                  {value} · {PRIORITY_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="奖励经验"
            type="number"
            min={0}
            max={1000}
            value={form.xpReward}
            onChange={(e) => patch("xpReward", Number(e.target.value))}
            hint="完成任务后计入经验流水，未完成不扣除经验。"
          />
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">截止日期</label>
            <input
              type="date"
              className={selectClass}
              value={toDateInput(form.dueDate)}
              onChange={(e) => patch("dueDate", e.target.value || null)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">开始日期</label>
            <input
              type="date"
              className={selectClass}
              value={toDateInput(form.startDate)}
              onChange={(e) => patch("startDate", e.target.value || null)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">关联目标</label>
            <select
              className={selectClass}
              value={form.goalId ?? ""}
              onChange={(e) => patch("goalId", e.target.value || null)}
            >
              <option value="">不关联目标</option>
              {board.goals.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">关联技能</label>
            <select
              className={selectClass}
              value={form.skillId ?? ""}
              onChange={(e) => patch("skillId", e.target.value || null)}
            >
              <option value="">不关联技能</option>
              {board.skills.map((skill) => (
                <option key={skill.id} value={skill.id}>
                  {skill.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">完成凭证</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={form.evidence}
            onChange={(e) => patch("evidence", e.target.value)}
            placeholder="完成后留下凭证：产出链接、截图说明、结果记录等"
          />
        </div>

        {error && <p className={cn("text-xs text-accent")}>{error}</p>}
      </form>
    </Dialog>
  );
}
