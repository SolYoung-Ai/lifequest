import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  Flag,
  CalendarDays,
  Zap,
  ListChecks,
  PartyPopper,
} from "lucide-react";
import {
  QUEST_TYPES,
  TYPE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  DIFFICULTY_LABEL,
  PRIORITY_LABEL,
  type QuestDTO,
} from "@/lib/quests/domain";
import { listQuests, removeQuest, abandonQuest, completeQuest, getProfile } from "@/storage/services";
import { Button, Badge, EmptyState, Dialog } from "@/components/ui";
import { useGameFeedback } from "@/components/game";
import { PRESET_ACHIEVEMENTS } from "@/lib/achievements/domain";
import { QuestFormDialog } from "./quest-form-dialog";
import type { QuestRecord } from "@/storage/db";

function recordToQuestDto(r: QuestRecord): QuestDTO {
  return { ...r, goalTitle: null, skillName: null } as QuestDTO;
}

type StatusFilter = "active" | "done" | "abandoned";

const FILTER_TABS: { key: StatusFilter; label: string }[] = [
  { key: "active", label: "进行中" },
  { key: "done", label: "已完成" },
  { key: "abandoned", label: "已放弃" },
];

export function QuestBoard() {
  const [quests, setQuests] = useState<QuestDTO[]>([]);
  const [filter, setFilter] = useState<StatusFilter>("active");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<QuestDTO | null>(null);
  const [deleting, setDeleting] = useState<QuestDTO | null>(null);
  const [completing, setCompleting] = useState<QuestDTO | null>(null);
  const [evidence, setEvidence] = useState("");
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { reward } = useGameFeedback();

  async function reload() {
    try {
      const rows = await listQuests();
      setQuests(rows.map(recordToQuestDto));
    } catch {
      setQuests([]);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  const filtered = useMemo(() => {
    return quests.filter((q) => {
      if (filter === "active") return q.status === "open" || q.status === "in_progress";
      if (filter === "done") return q.status === "done";
      return q.status === "abandoned";
    });
  }, [quests, filter]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(quest: QuestDTO) {
    setEditing(quest);
    setFormOpen(true);
  }

  function openComplete(quest: QuestDTO) {
    setCompleting(quest);
    setEvidence(quest.evidence ?? "");
    setCompleteError(null);
  }

  async function handleDelete() {
    if (!deleting) return;
    await removeQuest(deleting.id);
    setDeleting(null);
    await reload();
  }

  async function handleComplete() {
    if (!completing) return;
    try {
      const before = await getProfile();
      const result = await completeQuest(completing.id, evidence);
      setCompleting(null);
      setEvidence("");
      const unlocked = (result.newUnlocked ?? [])
        .map((code) => PRESET_ACHIEVEMENTS.find((p) => p.code === code))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map((p) => ({ title: p.title, description: p.description }));
      reward({
        xp: result.alreadyDone ? 0 : result.xp,
        level: result.level,
        xpBalance: result.balance,
        leveledUp: result.level > before.personaLevel,
        unlocked,
      });
      setFeedback(
        result.alreadyDone
          ? "该任务此前已完成，没有重复发放经验。"
          : `任务完成，+${result.xp} XP${unlocked.length > 0 ? `，解锁 ${unlocked.length} 项成就` : ""}。`,
      );
      await reload();
    } catch (err) {
      setCompleteError(err instanceof Error ? err.message : "完成失败，请稍后重试。");
    }
  }

  async function handleAbandon(quest: QuestDTO) {
    await abandonQuest(quest.id);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">任务</h1>
          <p className="mt-0.5 text-xs text-muted">
            主线、支线、日常、限时挑战与人生 Boss；完成任务计入经验流水，未完成不扣经验。
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> 新建任务
        </Button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-button border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-text">
          <PartyPopper className="h-4 w-4 text-primary" />
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={
              "rounded-full border px-3 py-1.5 text-xs transition-colors " +
              (filter === tab.key
                ? "border-primary bg-primary text-on-primary"
                : "border-line bg-surface text-muted hover:text-text")
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="这里还没有任务"
          description="创建一个主线、支线、日常、限时挑战或人生 Boss 任务，推进你的人生计划。"
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> 新建第一个任务
            </Button>
          }
        />
      ) : (
        QUEST_TYPES.map((type) => {
          const items = filtered.filter((q) => q.type === type);
          if (items.length === 0) return null;
          return (
            <section key={type} className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{TYPE_LABEL[type]}</h2>
              <div className="space-y-3">
                {items.map((quest) => (
                  <QuestCard
                    key={quest.id}
                    quest={quest}
                    onEdit={() => openEdit(quest)}
                    onDelete={() => setDeleting(quest)}
                    onComplete={() => openComplete(quest)}
                    onAbandon={() => handleAbandon(quest)}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}

      <QuestFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        onSaved={async () => {
          setFormOpen(false);
          setEditing(null);
          await reload();
        }}
      />

      <Dialog
        open={completing !== null}
        onClose={() => setCompleting(null)}
        title="完成任务"
        description="确认完成后更新任务状态、写入经验流水并检查成就解锁；重复提交不会重复发奖。"
        footer={
          <>
            <Button variant="outline" onClick={() => setCompleting(null)}>
              取消
            </Button>
            <Button onClick={handleComplete}>确认完成</Button>
          </>
        }
      >
        {completing && (
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-text">{completing.title}</p>
              <p className="mt-0.5 text-xs text-muted">奖励 +{completing.xpReward} XP</p>
            </div>
            <textarea
              className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              rows={3}
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder="留下产出链接、截图说明或结果记录"
            />
            {completeError && <p className="text-xs text-down">{completeError}</p>}
          </div>
        )}
      </Dialog>

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="删除任务"
        description="删除后仅移除该任务本身；历史经验流水保留，不会级联删除目标或技能。"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              取消
            </Button>
            <Button variant="ghost" onClick={handleDelete}>
              确认删除
            </Button>
          </>
        }
      >
        {deleting && <p className="text-sm text-text">即将删除「{deleting.title}」。</p>}
      </Dialog>
    </div>
  );
}

interface QuestCardProps {
  quest: QuestDTO;
  onEdit: () => void;
  onDelete: () => void;
  onComplete: () => void;
  onAbandon: () => void;
}

function QuestCard({ quest, onEdit, onDelete, onComplete, onAbandon }: QuestCardProps) {
  const actionable = quest.status === "open" || quest.status === "in_progress";
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold tracking-tight text-text">{quest.title}</h4>
            <Badge tone={STATUS_TONE[quest.status]}>{STATUS_LABEL[quest.status]}</Badge>
            <Badge tone="muted">{DIFFICULTY_LABEL[quest.difficulty]}</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              {quest.startDate ? new Date(quest.startDate).toLocaleDateString("zh-CN") : "未设定开始"} →{" "}
              {quest.dueDate ? new Date(quest.dueDate).toLocaleDateString("zh-CN") : "未设定截止"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3 w-3" />+{quest.xpReward} XP
            </span>
            <span>
              优先级 {quest.priority} · {PRIORITY_LABEL[quest.priority]}
            </span>
          </div>

          {quest.description && <p className="text-sm text-muted">{quest.description}</p>}

          {quest.evidence && <p className="rounded-button bg-surface-2 px-2.5 py-1.5 text-xs text-muted">凭证：{quest.evidence}</p>}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {actionable && (
            <>
              <Button size="sm" onClick={onComplete}>
                <CheckCircle2 className="h-4 w-4" /> 完成
              </Button>
              <Button variant="ghost" size="sm" onClick={onAbandon}>
                <Flag className="h-4 w-4" /> 放弃
              </Button>
            </>
          )}
          <div className="flex gap-1">
            <button
              type="button"
              onClick={onEdit}
              aria-label="编辑任务"
              className="rounded-button p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label="删除任务"
              className="rounded-button p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-down"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
