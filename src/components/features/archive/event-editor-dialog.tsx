"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EVENT_TYPES, EVENT_TYPE_LABEL, type ArchiveBoardDTO, type ArchiveEventDTO, type EventFormInput, type EventType } from "@/lib/archive/domain";
import type { RelatedTargetType } from "@/lib/guides/domain";
import { createEventAction, updateEventAction } from "@/server/archive/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RelationPicker } from "@/components/features/shared/relation-picker";
import { uploadAttachment } from "@/lib/upload";
import { cn } from "@/lib/utils";

interface EventEditorDialogProps {
  open: boolean;
  onClose: () => void;
  board: ArchiveBoardDTO;
  initial: ArchiveEventDTO | null;
  onSaved: () => void;
}

const selectClass =
  "h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";
const textareaClass =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30";

const EMPTY_LINKED: Record<RelatedTargetType, string[]> = {
  goal: [],
  skill: [],
  quest: [],
  achievement: [],
  life_event: [],
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EventEditorDialog({ open, onClose, board, initial, onSaved }: EventEditorDialogProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [entryType, setEntryType] = useState<EventType>("journal");
  const [occurredAt, setOccurredAt] = useState("");
  const [reflection, setReflection] = useState("");
  const [mood, setMood] = useState("");
  const [tags, setTags] = useState("");
  const [imagePaths, setImagePaths] = useState<string[]>([]);
  const [linked, setLinked] = useState<Record<RelatedTargetType, string[]>>(EMPTY_LINKED);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      setEntryType(initial.entryType);
      setOccurredAt(toLocalInput(initial.occurredAt));
      setReflection(initial.reflection ?? "");
      setMood(initial.mood ?? "");
      setTags(initial.tags.join(", "));
      setImagePaths([]);
      setLinked(
        initial.relations.reduce(
          (acc, rel) => {
            acc[rel.type].push(rel.id);
            return acc;
          },
          { goal: [], skill: [], quest: [], achievement: [], life_event: [] } as typeof EMPTY_LINKED,
        ),
      );
    } else {
      setTitle("");
      setEntryType("journal");
      setOccurredAt("");
      setReflection("");
      setMood("");
      setTags("");
      setImagePaths([]);
      setLinked(EMPTY_LINKED);
    }
    setError(null);
  }, [open, initial]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    try {
      const paths: string[] = [];
      for (const file of Array.from(files)) {
        const path = await uploadAttachment(file, "life_event");
        paths.push(path);
      }
      setImagePaths((prev) => [...prev, ...paths]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "图片上传失败，请稍后重试。");
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const input: EventFormInput = {
      title,
      entryType,
      reflection,
      mood,
      occurredAt,
      tags,
      imagePaths,
      linked,
    };
    startTransition(async () => {
      const result = initial ? await updateEventAction(initial.id, input) : await createEventAction(input);
      if (!result.ok) {
        setError(result.error ?? "保存失败，请稍后重试。");
        return;
      }
      onSaved();
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? "编辑事件" : "记录事件"}
      description="记录一段经历、事件、日记或复盘，并可关联真实业务对象。"
      className="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button variant="accent" type="submit" form="event-editor-form" loading={pending}>
            保存事件
          </Button>
        </>
      }
    >
      <form id="event-editor-form" onSubmit={handleSubmit} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        <Input label="标题" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="事件标题" required />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">分类</label>
            <select className={selectClass} value={entryType} onChange={(e) => setEntryType(e.target.value as EventType)}>
              {EVENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {EVENT_TYPE_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">发生时间</label>
            <input
              type="datetime-local"
              className={selectClass}
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">文字记录</label>
          <textarea
            className={textareaClass}
            rows={3}
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="当时发生了什么，你的感受与想法"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="心情" value={mood} onChange={(e) => setMood(e.target.value)} placeholder="可选，如：平静、充实" />
          <Input label="标签" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="用逗号分隔" />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">图片附件</label>
          <label className="flex h-10 cursor-pointer items-center rounded-md border border-line bg-surface px-3 text-sm text-muted transition-colors hover:bg-line/60">
            选择图片上传
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
          </label>
          {imagePaths.length > 0 && <p className="mt-1 text-xs text-sage">已上传 {imagePaths.length} 张图片</p>}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">关联对象</label>
          <RelationPicker
            options={{
              goal: board.goals,
              skill: board.skills,
              quest: board.quests,
              achievement: board.achievements,
              life_event: board.eventOptions,
            }}
            value={linked}
            onChange={setLinked}
          />
        </div>

        {error && <p className={cn("text-xs text-accent")}>{error}</p>}
      </form>
    </Dialog>
  );
}
