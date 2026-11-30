"use client";

import { useEffect, useState, useTransition } from "react";
import {
  SKILL_STATES,
  STATE_LABEL,
  type SkillBoardDTO,
  type SkillDTO,
  type SkillFormInput,
  type SkillState,
} from "@/lib/skills/domain";
import { createSkillAction, updateSkillAction } from "@/server/skills/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SkillFormDialogProps {
  open: boolean;
  onClose: () => void;
  board: SkillBoardDTO;
  editing: SkillDTO | null;
  onSaved: () => void;
}

const EMPTY_FORM: SkillFormInput = {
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

const selectClass =
  "h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";
const textareaClass =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

function flattenSkills(skills: SkillDTO[]): SkillDTO[] {
  const out: SkillDTO[] = [];
  const walk = (nodes: SkillDTO[]) => {
    for (const node of nodes) {
      out.push(node);
      walk(node.children);
    }
  };
  walk(skills);
  return out;
}

export function SkillFormDialog({ open, onClose, board, editing, onSaved }: SkillFormDialogProps) {
  const [form, setForm] = useState<SkillFormInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const allSkills = flattenSkills(board.skills);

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
      setForm(EMPTY_FORM);
    }
  }, [open, editing]);

  function patch<K extends keyof SkillFormInput>(key: K, value: SkillFormInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleInList(key: "linkedQuestIds" | "linkedEventIds" | "prerequisiteIds", id: string) {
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
      const result = editing ? await updateSkillAction(editing.id, form) : await createSkillAction(form);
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
      title={editing ? "编辑技能" : "新建技能"}
      description="技能分类、父子层级、状态与关联关系都可以在这里维护。"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button variant="accent" type="submit" form="skill-form" loading={pending}>
            {editing ? "保存修改" : "创建技能"}
          </Button>
        </>
      }
    >
      <form id="skill-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="技能名称"
            value={form.name}
            onChange={(e) => patch("name", e.target.value)}
            placeholder="例如：视频剪辑"
            required
          />
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">技能分类</label>
            <input
              list="skill-category-options"
              className={selectClass}
              value={form.category}
              onChange={(e) => patch("category", e.target.value)}
              placeholder="可自定义，如创作 / 技术"
            />
            <datalist id="skill-category-options">
              {board.categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">描述</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={form.description}
            onChange={(e) => patch("description", e.target.value)}
            placeholder="这项技能包含什么、用来解决什么问题"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">父级技能</label>
            <select
              className={selectClass}
              value={form.parentSkillId ?? ""}
              onChange={(e) => patch("parentSkillId", e.target.value || null)}
            >
              <option value="">无（顶层技能）</option>
              {allSkills
                .filter((s) => s.id !== editing?.id)
                .map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.name}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">状态</label>
            <select
              className={selectClass}
              value={form.state}
              onChange={(e) => patch("state", e.target.value as SkillState)}
            >
              {SKILL_STATES.map((state) => (
                <option key={state} value={state}>
                  {STATE_LABEL[state]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">学习目标</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={form.learningGoal}
            onChange={(e) => patch("learningGoal", e.target.value)}
            placeholder="希望这项技能最终达到什么水平"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">解锁条件</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={form.unlockCondition}
            onChange={(e) => patch("unlockCondition", e.target.value)}
            placeholder="锁定状态下，满足什么条件可以解锁这项技能"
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

        {board.events.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">关联人生事件</label>
            <div className="max-h-28 space-y-1.5 overflow-y-auto rounded-md border border-line p-2">
              {board.events.map((event) => (
                <label key={event.id} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={form.linkedEventIds.includes(event.id)}
                    onChange={() => toggleInList("linkedEventIds", event.id)}
                    className="accent-accent"
                  />
                  <span className="truncate">{event.title}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {allSkills.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">前置技能</label>
            <div className="max-h-28 space-y-1.5 overflow-y-auto rounded-md border border-line p-2">
              {allSkills
                .filter((s) => s.id !== editing?.id)
                .map((skill) => (
                  <label key={skill.id} className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={form.prerequisiteIds.includes(skill.id)}
                      onChange={() => toggleInList("prerequisiteIds", skill.id)}
                      className="accent-accent"
                    />
                    <span className="truncate">{skill.name}</span>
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
