import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  EVENT_TYPES,
  EVENT_TYPE_LABEL,
  type EventFormInput,
  type ArchiveEventDTO,
  type EventType,
} from "@/lib/archive/domain";
import { createEvent, updateEvent } from "@/storage/services";

interface EventFormDialogProps {
  open: boolean;
  onClose: () => void;
  editing: ArchiveEventDTO | null;
  onSaved: () => void;
}

const empty: EventFormInput = {
  title: "",
  entryType: "journal",
  reflection: "",
  mood: "",
  occurredAt: new Date().toISOString().slice(0, 10),
  tags: "",
  imagePaths: [],
  linked: { goal: [], skill: [], quest: [], achievement: [], life_event: [] },
};

export function EventFormDialog({ open, onClose, editing, onSaved }: EventFormDialogProps) {
  const [form, setForm] = useState<EventFormInput>(empty);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        title: editing.title,
        entryType: editing.entryType,
        reflection: editing.reflection ?? "",
        mood: editing.mood ?? "",
        occurredAt: editing.occurredAt.slice(0, 10),
        tags: editing.tags.join(", "),
        imagePaths: editing.attachments.map((a) => a.url),
        linked: { goal: [], skill: [], quest: [], achievement: [], life_event: [] },
      });
    } else {
      setForm(empty);
    }
  }, [open, editing]);

  function set<K extends keyof EventFormInput>(key: K, value: EventFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.title.trim()) {
      setError("事件标题不能为空。");
      return;
    }
    if (!form.occurredAt) {
      setError("请选择发生时间。");
      return;
    }
    setPending(true);
    try {
      const imagePaths = form.imagePaths
        .map((u) => u.trim())
        .filter(Boolean);
      const payload: EventFormInput = { ...form, imagePaths };
      if (editing) {
        await updateEvent(editing.id, payload);
      } else {
        await createEvent(payload);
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
      title={editing ? "编辑存档" : "记录事件"}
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
        <Input label="标题" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="事件标题" />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">类型</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.entryType}
              onChange={(e) => set("entryType", e.target.value as EventType)}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {EVENT_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          <Input label="心情" value={form.mood} onChange={(e) => set("mood", e.target.value)} placeholder="可选" />
        </div>

        <Input label="发生时间" type="date" value={form.occurredAt} onChange={(e) => set("occurredAt", e.target.value)} />

        <textarea
          className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          rows={4}
          value={form.reflection}
          onChange={(e) => set("reflection", e.target.value)}
          placeholder="记录、复盘或感悟"
        />

        <Input label="标签（逗号分隔）" value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="可选" />

        {error && <p className="text-xs text-down">{error}</p>}
      </div>
    </Dialog>
  );
}
