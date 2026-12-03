import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  SKILL_STATES,
  SKILL_CATEGORIES,
  STATE_LABEL,
  type SkillFormInput,
  type SkillDTO,
  type SkillState,
  type SkillCategory,
} from "@/lib/skills/domain";
import { createSkill, updateSkill } from "@/storage/services";

interface SkillFormDialogProps {
  open: boolean;
  onClose: () => void;
  editing: SkillDTO | null;
  parent: SkillDTO | null;
  skills: SkillDTO[];
  onSaved: () => void;
}

function flatten(skills: SkillDTO[]): SkillDTO[] {
  const out: SkillDTO[] = [];
  const walk = (list: SkillDTO[]) => {
    for (const s of list) {
      out.push(s);
      walk(s.children);
    }
  };
  walk(skills);
  return out;
}

const empty: SkillFormInput = {
  name: "",
  category: "",
  description: "",
  parentSkillId: null,
  state: "exploring",
  learningGoal: "",
  unlockCondition: "",
  linkedQuestIds: [],
  linkedEventIds: [],
  prerequisiteIds: [],
};

export function SkillFormDialog({ open, onClose, editing, parent, skills, onSaved }: SkillFormDialogProps) {
  const [form, setForm] = useState<SkillFormInput>(empty);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        name: editing.name,
        category: editing.category ?? "",
        description: editing.description ?? "",
        parentSkillId: editing.parentSkillId,
        state: editing.state,
        learningGoal: editing.learningGoal ?? "",
        unlockCondition: editing.unlockCondition ?? "",
        linkedQuestIds: editing.linkedQuestIds,
        linkedEventIds: editing.linkedEventIds,
        prerequisiteIds: editing.prerequisiteIds,
      });
    } else {
      setForm({ ...empty, parentSkillId: parent?.id ?? null });
    }
  }, [open, editing, parent]);

  function set<K extends keyof SkillFormInput>(key: K, value: SkillFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const parentOptions = flatten(skills).filter((s) => s.id !== editing?.id);

  async function handleSubmit() {
    if (!form.name.trim()) {
      setError("技能名称不能为空。");
      return;
    }
    setPending(true);
    try {
      if (editing) {
        await updateSkill(editing.id, form);
      } else {
        await createSkill(form);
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
      title={editing ? "编辑技能" : "新建技能"}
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
        <Input label="技能名称" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="例如：视频剪辑" />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">分类</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={SKILL_CATEGORIES.includes(form.category as SkillCategory) ? form.category : "自定义"}
              onChange={(e) => set("category", e.target.value)}
            >
              {SKILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">状态</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.state}
              onChange={(e) => set("state", e.target.value as SkillState)}
            >
              {SKILL_STATES.map((s) => (
                <option key={s} value={s}>
                  {STATE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-muted">父级技能</span>
          <select
            className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
            value={form.parentSkillId ?? ""}
            onChange={(e) => set("parentSkillId", e.target.value || null)}
          >
            <option value="">无（根技能）</option>
            {parentOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <textarea
          className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          rows={3}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="技能描述（可选）"
        />

        <Input label="学习目标" value={form.learningGoal} onChange={(e) => set("learningGoal", e.target.value)} placeholder="想达到什么程度（可选）" />
        <Input label="解锁条件" value={form.unlockCondition} onChange={(e) => set("unlockCondition", e.target.value)} placeholder="锁定态下的前置说明（可选）" />

        {error && <p className="text-xs text-down">{error}</p>}
      </div>
    </Dialog>
  );
}
