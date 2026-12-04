import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  QUEST_TYPES,
  TYPE_LABEL,
  QUEST_STATUSES,
  STATUS_LABEL,
  DIFFICULTIES,
  DIFFICULTY_LABEL,
  type QuestDTO,
  type QuestFormInput,
} from "@/lib/quests/domain";
import { createQuest, updateQuest } from "@/storage/services";

interface QuestFormDialogProps {
  open: boolean;
  onClose: () => void;
  editing: QuestDTO | null;
  onSaved: () => void;
}

const emptyForm: QuestFormInput = {
  title: "",
  description: "",
  type: "main",
  status: "open",
  difficulty: "normal",
  priority: 3,
  xpReward: 10,
  startDate: null,
  dueDate: null,
  goalId: null,
  skillId: null,
  evidence: "",
};

export function QuestFormDialog({ open, onClose, editing, onSaved }: QuestFormDialogProps) {
  const [form, setForm] = useState<QuestFormInput>(emptyForm);
  const [priorityRaw, setPriorityRaw] = useState("3");
  const [xpRaw, setXpRaw] = useState("10");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
      setPriorityRaw(String(editing.priority));
      setXpRaw(String(editing.xpReward));
    } else {
      setForm(emptyForm);
      setPriorityRaw("3");
      setXpRaw("10");
    }
  }, [open, editing]);

  function set<K extends keyof QuestFormInput>(key: K, value: QuestFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.title.trim()) {
      setError("任务名称不能为空。");
      return;
    }
    if (form.title.trim().length > 80) {
      setError("任务名称不能超过 80 字。");
      return;
    }
    const pTrim = priorityRaw.trim();
    const priority = pTrim === "" ? NaN : Number(pTrim);
    if (!Number.isInteger(priority) || priority < 1 || priority > 5) {
      setError("优先级需在 1–5 之间的整数。");
      return;
    }
    const xTrim = xpRaw.trim();
    const xp = xTrim === "" ? 0 : Number(xTrim);
    if (!Number.isInteger(xp) || xp < 0 || xp > 1000) {
      setError("奖励经验需为 0–1000 的整数，留空视为 0。");
      return;
    }
    const payload: QuestFormInput = { ...form, priority, xpReward: xp };

    setPending(true);
    try {
      if (editing) {
        await updateQuest(editing.id, payload);
      } else {
        await createQuest(payload);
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
      title={editing ? "编辑任务" : "新建任务"}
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
        <Input label="任务名称" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="给任务起个名字" />

        <textarea
          className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          rows={3}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="任务描述（可选）"
        />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">类型</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.type}
              onChange={(e) => set("type", e.target.value as QuestFormInput["type"])}
            >
              {QUEST_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">状态</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.status}
              onChange={(e) => set("status", e.target.value as QuestFormInput["status"])}
            >
              {QUEST_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">难度</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.difficulty}
              onChange={(e) => set("difficulty", e.target.value as QuestFormInput["difficulty"])}
            >
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABEL[d]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">优先级</span>
            <Input
              type="number"
              min={1}
              max={5}
              value={priorityRaw}
              onChange={(e) => setPriorityRaw(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">奖励 XP</span>
            <Input
              type="number"
              min={0}
              max={1000}
              value={xpRaw}
              onChange={(e) => setXpRaw(e.target.value)}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">开始</span>
              <Input type="date" value={form.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || null)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">截止</span>
              <Input type="date" value={form.dueDate ?? ""} onChange={(e) => set("dueDate", e.target.value || null)} />
            </label>
          </div>
        </div>

        {error && <p className="text-xs text-down">{error}</p>}
      </div>
    </Dialog>
  );
}
