"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  GUIDE_CATEGORIES,
  GUIDE_CATEGORY_LABEL,
  GUIDE_STATUSES,
  GUIDE_STATUS_LABEL,
  type GuideBoardDTO,
  type GuideCategory,
  type GuideDTO,
  type GuideFormInput,
  type GuideStatus,
  type RelatedTargetType,
} from "@/lib/guides/domain";
import { createGuideAction, updateGuideAction } from "@/server/guides/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { RelationPicker } from "@/components/features/shared/relation-picker";
import { uploadAttachment } from "@/lib/upload";
import { cn } from "@/lib/utils";

interface GuideEditorDialogProps {
  open: boolean;
  onClose: () => void;
  board: GuideBoardDTO;
  initial: GuideDTO | null;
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

export function GuideEditorDialog({ open, onClose, board, initial, onSaved }: GuideEditorDialogProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState<GuideCategory>(initial?.category ?? "other");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [scenario, setScenario] = useState(initial?.scenario ?? "");
  const [coreContent, setCoreContent] = useState<Record<string, unknown> | null>(initial?.coreContent ?? null);
  const [steps, setSteps] = useState<Record<string, unknown> | null>(initial?.steps ?? null);
  const [pitfalls, setPitfalls] = useState(initial?.pitfalls ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [resources, setResources] = useState(initial?.resources.join(", ") ?? "");
  const [publishStatus, setPublishStatus] = useState<GuideStatus>(initial?.publishStatus ?? "draft");
  const [coverUrl, setCoverUrl] = useState(initial?.coverUrl ?? "");
  const [linked, setLinked] = useState<Record<RelatedTargetType, string[]>>(EMPTY_LINKED);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // 弹窗打开时按初始记录回填；新建态清空表单
  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      setCategory(initial.category);
      setTags(initial.tags.join(", "));
      setScenario(initial.scenario ?? "");
      setCoreContent(initial.coreContent);
      setSteps(initial.steps);
      setPitfalls(initial.pitfalls ?? "");
      setSummary(initial.summary ?? "");
      setResources(initial.resources.join(", "));
      setPublishStatus(initial.publishStatus);
      setCoverUrl(initial.coverUrl ?? "");
      setLinked(
        initial.relations.reduce(
          (acc, rel) => {
            acc[rel.type].push(rel.id);
            return acc;
          },
          { goal: [], skill: [], quest: [], achievement: [], life_event: [] } as Record<RelatedTargetType, string[]>,
        ),
      );
    } else {
      setTitle("");
      setCategory("other");
      setTags("");
      setScenario("");
      setCoreContent(null);
      setSteps(null);
      setPitfalls("");
      setSummary("");
      setResources("");
      setPublishStatus("draft");
      setCoverUrl("");
      setLinked(EMPTY_LINKED);
    }
    setError(null);
  }, [open, initial]);

  async function handleCoverFile(file: File | undefined) {
    if (!file) return;
    try {
      const path = await uploadAttachment(file, "guide");
      setCoverUrl(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "封面图片上传失败，请稍后重试。");
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const input: GuideFormInput = {
      title,
      scenario,
      coreContent,
      steps,
      pitfalls,
      summary,
      resources,
      category,
      tags,
      coverUrl,
      publishStatus,
      linked,
    };

    startTransition(async () => {
      const result = initial
        ? await updateGuideAction(initial.id, input)
        : await createGuideAction(input);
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
      title={initial ? "编辑攻略" : "新建攻略"}
      description="结构化记录适用场景、核心内容、操作步骤、踩坑与总结。"
      className="max-w-3xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button variant="accent" type="submit" form="guide-editor-form" loading={pending}>
            保存攻略
          </Button>
        </>
      }
    >
      <form id="guide-editor-form" onSubmit={handleSubmit} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="标题" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：新手如何接第一支商业片" required />
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">分类</label>
            <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value as GuideCategory)}>
              {GUIDE_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {GUIDE_CATEGORY_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Input label="标签" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="用逗号分隔，如：剪辑, 接单" />

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">适用场景</label>
          <textarea
            className={textareaClass}
            rows={2}
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            placeholder="这条攻略在什么情况下用得上"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">核心内容</label>
          <RichTextEditor value={coreContent} onChange={setCoreContent} onUploadError={(msg) => setError(msg)} />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">操作步骤</label>
          <RichTextEditor value={steps} onChange={setSteps} onUploadError={(msg) => setError(msg)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">踩坑记录</label>
            <textarea
              className={textareaClass}
              rows={3}
              value={pitfalls}
              onChange={(e) => setPitfalls(e.target.value)}
              placeholder="容易踩的坑与规避方式"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">经验总结</label>
            <textarea
              className={textareaClass}
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="沉淀下来的结论与建议"
            />
          </div>
        </div>

        <Input label="相关资源" value={resources} onChange={(e) => setResources(e.target.value)} placeholder="用逗号分隔：文档、链接、工具名" />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">发布状态</label>
            <select className={selectClass} value={publishStatus} onChange={(e) => setPublishStatus(e.target.value as GuideStatus)}>
              {GUIDE_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {GUIDE_STATUS_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-soft">封面图片</label>
            <label className="flex h-10 cursor-pointer items-center rounded-md border border-line bg-surface px-3 text-sm text-muted transition-colors hover:bg-line/60">
              选择图片上传
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleCoverFile(e.target.files?.[0])} />
            </label>
            {coverUrl && <p className="mt-1 text-xs text-sage">封面已上传</p>}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-soft">关联对象</label>
          <RelationPicker
            options={{
              goal: board.goals,
              skill: board.skills,
              quest: board.quests,
              achievement: board.achievements,
              life_event: board.events,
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
