import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  GOAL_TIERS,
  TIER_LABEL,
  GOAL_STATUSES,
  STATUS_LABEL,
  TIER_RANK,
  type GoalFormInput,
  type GoalDTO,
  type GoalTier,
  type GoalStatus,
} from "@/lib/plan/domain";
import { createGoal, updateGoal } from "@/storage/services";

interface GoalFormDialogProps {
  open: boolean;
  onClose: () => void;
  editing: GoalDTO | null;
  parent: GoalDTO | null;
  goals: GoalDTO[];
  onSaved: () => void;
}

function flatten(goals: GoalDTO[]): GoalDTO[] {
  const out: GoalDTO[] = [];
  const walk = (list: GoalDTO[]) => {
    for (const g of list) {
      out.push(g);
      walk(g.children);
    }
  };
  walk(goals);
  return out;
}

const empty: GoalFormInput = {
  title: "",
  tier: "milestone",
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

export function GoalFormDialog({ open, onClose, editing, parent, goals, onSaved }: GoalFormDialogProps) {
  const [form, setForm] = useState<GoalFormInput>(empty);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
      setForm({ ...empty, parentGoalId: parent?.id ?? null });
    }
  }, [open, editing, parent]);

  function set<K extends keyof GoalFormInput>(key: K, value: GoalFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const flat = flatten(goals).filter((g) => g.id !== editing?.id);
  const parentOptions = flat.filter((g) => TIER_RANK[g.tier] < TIER_RANK[form.tier]);

  async function handleSubmit() {
    if (!form.title.trim()) {
      setError("目标名称不能为空。");
      return;
    }
    const priority = Number(form.priority);
    if (!Number.isInteger(priority) || priority < 1 || priority > 5) {
      setError("优先级需在 1–5 之间。");
      return;
    }
    const progress = Number(form.manualProgress);
    if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
      setError("进度需在 0–100 之间。");
      return;
    }
    setPending(true);
    try {
      if (editing) {
        await updateGoal(editing.id, form);
      } else {
        await createGoal(form);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "编辑目标" : "新建目标"}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button onClick={handleSubmit} loading={pending}>
            保存
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label="目标名称" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="给目标起个名字" />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">层级</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.tier}
              onChange={(e) => set("tier", e.target.value as GoalTier)}
            >
              {GOAL_TIERS.map((t) => (
                <option key={t} value={t}>
                  {TIER_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">上级目标</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.parentGoalId ?? ""}
              onChange={(e) => set("parentGoalId", e.target.value || null)}
            >
              <option value="">无（根目标）</option>
              {parentOptions.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        <textarea
          className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          rows={3}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="目标描述（可选）"
        />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">状态</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.status}
              onChange={(e) => set("status", e.target.value as GoalStatus)}
            >
              {GOAL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">优先级</span>
            <Input type="number" min={1} max={5} value={form.priority} onChange={(e) => set("priority", Number(e.target.value))} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">开始日期</span>
            <Input type="date" value={form.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || null)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">截止日期</span>
            <Input type="date" value={form.targetDate ?? ""} onChange={(e) => set("targetDate", e.target.value || null)} />
          </label>
        </div>

        <Input label="成功标准" value={form.successCriteria} onChange={(e) => set("successCriteria", e.target.value)} placeholder="怎样算达成（可选）" />
        <Input label="完成进度（0–100）" type="number" min={0} max={100} value={form.manualProgress} onChange={(e) => set("manualProgress", Number(e.target.value))} />

        {error && <p className="text-xs text-down">{error}</p>}
      </div>
    </Dialog>
  );
}
