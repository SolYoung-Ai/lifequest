import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  GUIDE_CATEGORIES,
  GUIDE_CATEGORY_LABEL,
  GUIDE_STATUSES,
  GUIDE_STATUS_LABEL,
  type GuideFormInput,
  type GuideDTO,
  type GuideCategory,
  type GuideStatus,
} from "@/lib/guides/domain";
import { createGuide, updateGuide } from "@/storage/services";

interface GuideFormDialogProps {
  open: boolean;
  onClose: () => void;
  editing: GuideDTO | null;
  onSaved: () => void;
}

const empty: GuideFormInput = {
  title: "",
  scenario: "",
  coreContent: null,
  steps: null,
  pitfalls: "",
  summary: "",
  resources: "",
  category: "life",
  tags: "",
  coverUrl: "",
  publishStatus: "draft",
  linked: { goal: [], skill: [], quest: [], achievement: [], life_event: [] },
};

export function GuideFormDialog({ open, onClose, editing, onSaved }: GuideFormDialogProps) {
  const [form, setForm] = useState<GuideFormInput>(empty);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        title: editing.title,
        scenario: editing.scenario ?? "",
        coreContent: editing.coreContent,
        steps: editing.steps,
        pitfalls: editing.pitfalls ?? "",
        summary: editing.summary ?? "",
        resources: editing.resources.join(", "),
        category: editing.category,
        tags: editing.tags.join(", "),
        coverUrl: editing.coverUrl ?? "",
        publishStatus: editing.publishStatus,
        linked: { goal: [], skill: [], quest: [], achievement: [], life_event: [] },
      });
    } else {
      setForm(empty);
    }
  }, [open, editing]);

  function set<K extends keyof GuideFormInput>(key: K, value: GuideFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.title.trim()) {
      setError("攻略标题不能为空。");
      return;
    }
    setPending(true);
    try {
      if (editing) {
        await updateGuide(editing.id, form);
      } else {
        await createGuide(form);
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
      title={editing ? "编辑攻略" : "新建攻略"}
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
        <Input label="标题" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="攻略标题" />
        <Input label="适用场景" value={form.scenario} onChange={(e) => set("scenario", e.target.value)} placeholder="什么情况下用得上" />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">分类</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.category}
              onChange={(e) => set("category", e.target.value as GuideCategory)}
            >
              {GUIDE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {GUIDE_CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">状态</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.publishStatus}
              onChange={(e) => set("publishStatus", e.target.value as GuideStatus)}
            >
              {GUIDE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {GUIDE_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <textarea
          className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          rows={4}
          value={form.summary}
          onChange={(e) => set("summary", e.target.value)}
          placeholder="核心内容 / 经验总结"
        />
        <textarea
          className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          rows={3}
          value={form.pitfalls}
          onChange={(e) => set("pitfalls", e.target.value)}
          placeholder="踩坑记录（可选）"
        />

        <Input label="标签（逗号分隔）" value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="例如：求职, 面试" />
        <Input label="相关资源（逗号分隔链接）" value={form.resources} onChange={(e) => set("resources", e.target.value)} placeholder="可选" />

        {error && <p className="text-xs text-down">{error}</p>}
      </div>
    </Dialog>
  );
}
