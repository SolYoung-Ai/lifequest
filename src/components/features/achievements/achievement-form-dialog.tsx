"use client";

import { useState, useTransition } from "react";
import { ACHIEVEMENT_TIERS, TIER_LABEL, type AchievementTier } from "@/lib/achievements/domain";
import { createCustomAchievementAction } from "@/server/achievements/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface AchievementFormDialogProps {
  open: boolean;
  onClose: () => void;
  events: { id: string; title: string }[];
  onSaved: () => void;
}

const selectClass =
  "h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";
const textareaClass =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

export function AchievementFormDialog({ open, onClose, events, onSaved }: AchievementFormDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tier, setTier] = useState<AchievementTier>("bronze");
  const [imageUrl, setImageUrl] = useState("");
  const [linkedEventIds, setLinkedEventIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggleEvent(id: string) {
    setLinkedEventIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createCustomAchievementAction({ title, description, tier, imageUrl, linkedEventIds });
      if (!result.ok) {
        setError(result.error ?? "保存失败，请稍后重试。");
        return;
      }
      setTitle("");
      setDescription("");
      setTier("bronze");
      setImageUrl("");
      setLinkedEventIds([]);
      onSaved();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="自定义成就"
      description="为自己的重要节点记录一项成就，可关联对应的人生事件。"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button variant="accent" type="submit" form="achievement-form" loading={pending}>
            创建成就
          </Button>
        </>
      }
    >
      <form id="achievement-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="成就名称"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="例如：独立完成第一支商业片"
          required
        />

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">成就描述</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="这项成就代表了什么"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">稀有度</label>
            <select className={selectClass} value={tier} onChange={(e) => setTier(e.target.value as AchievementTier)}>
              {ACHIEVEMENT_TIERS.map((value) => (
                <option key={value} value={value}>
                  {TIER_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          <Input label="成就图片链接" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
        </div>

        {events.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">关联人生事件</label>
            <div className="max-h-28 space-y-1.5 overflow-y-auto rounded-md border border-line p-2">
              {events.map((event) => (
                <label key={event.id} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={linkedEventIds.includes(event.id)}
                    onChange={() => toggleEvent(event.id)}
                    className="accent-accent"
                  />
                  <span className="truncate">{event.title}</span>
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
