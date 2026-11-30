"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Trophy,
  Lock,
  Plus,
  Trash2,
  Link2,
  History,
  Sparkles,
  Zap,
  Flame,
  Target,
  GitBranch,
  type LucideIcon,
} from "lucide-react";
import {
  PRESET_ACHIEVEMENTS,
  TIER_LABEL,
  TIER_TONE,
  type AchievementBoardDTO,
  type AchievementDTO,
  type AchievementPreset,
} from "@/lib/achievements/domain";
import { deleteAchievementAction } from "@/server/achievements/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AchievementFormDialog } from "./achievement-form-dialog";

const ICON_MAP: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  zap: Zap,
  flame: Flame,
  target: Target,
  "git-branch": GitBranch,
};

interface AchievementWallProps {
  board: AchievementBoardDTO;
  transactions: {
    id: string;
    refType: string;
    refId: string | null;
    xpDelta: number;
    balanceAfter: number;
    detail: Record<string, unknown> | null;
    occurredAt: string;
  }[];
}

export function AchievementWall({ board, transactions }: AchievementWallProps) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<AchievementDTO | null>(null);
  const [deletePending, startDelete] = useTransition();

  const unlockedByCode = new Map(
    board.achievements.filter((a) => a.code).map((a) => [a.code as string, a]),
  );
  const customAchievements = board.achievements.filter((a) => a.isCustom);

  const unlockedCount = board.achievements.length;
  const presetCount = PRESET_ACHIEVEMENTS.length;

  function confirmDelete() {
    if (!deleting) return;
    startDelete(async () => {
      const result = await deleteAchievementAction(deleting.id);
      if (result.ok) {
        setDeleting(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-ink">成就</h1>
          <p className="mt-0.5 text-xs text-muted">预设成就按真实进度解锁；也可以为自己记录自定义成就与关联事件。</p>
        </div>
        <Button variant="accent" size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" /> 自定义成就
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-2xl font-semibold text-ink">{unlockedCount}</p>
          <p className="mt-0.5 text-xs text-muted">已解锁成就</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-2xl font-semibold text-ink">{presetCount}</p>
          <p className="mt-0.5 text-xs text-muted">预设成就总数</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-2xl font-semibold text-ink">{customAchievements.length}</p>
          <p className="mt-0.5 text-xs text-muted">自定义成就</p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">预设成就</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRESET_ACHIEVEMENTS.map((preset) => (
            <PresetCard key={preset.code} preset={preset} record={unlockedByCode.get(preset.code) ?? null} />
          ))}
        </div>
      </section>

      {customAchievements.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">自定义成就</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {customAchievements.map((achievement) => (
              <CustomCard
                key={achievement.id}
                achievement={achievement}
                onDelete={() => setDeleting(achievement)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">最近经验流水</h2>
        {transactions.length === 0 ? (
          <EmptyState icon={History} title="还没有经验记录" description="完成任务后，经验会以流水形式记录在这里。" />
        ) : (
          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            {transactions.map((tx) => (
              <div key={tx.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">
                    {typeof tx.detail?.title === "string" ? tx.detail.title : "经验入账"}
                  </p>
                  <p className="text-xs text-muted">{fmtDateTime(tx.occurredAt)}</p>
                </div>
                <span className="text-sm font-semibold text-sage">+{tx.xpDelta} XP</span>
                <span className="w-20 text-right text-xs text-muted">余额 {tx.balanceAfter}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <AchievementFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        events={board.events}
        onSaved={() => {
          setFormOpen(false);
          router.refresh();
        }}
      />

      {/* 删除确认由自定义卡片触发 */}
      <DeleteConfirm
        deleting={deleting}
        pending={deletePending}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function PresetCard({ preset, record }: { preset: AchievementPreset; record: AchievementDTO | null }) {
  const Icon = preset.icon ? ICON_MAP[preset.icon] ?? Trophy : Trophy;
  const unlocked = record !== null;
  const tierTone = TIER_TONE[preset.tier];

  return (
    <div className={cn("rounded-lg border bg-surface p-4", unlocked ? "border-line" : "border-line opacity-70")}>
      <div className="flex items-start gap-3">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", unlocked ? "bg-accent-soft" : "bg-background")}>
          {unlocked ? <Icon className="h-5 w-5 text-accent" /> : <Lock className="h-5 w-5 text-muted" />}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold tracking-tight text-ink">{preset.title}</h4>
            <Badge tone={tierTone}>{TIER_LABEL[preset.tier]}</Badge>
          </div>
          <p className="text-sm text-ink-soft">{preset.description}</p>
          <p className="text-xs text-muted">条件：{preset.conditionLabel}</p>
          {record?.unlockedAt && <p className="text-xs text-muted">解锁于 {fmtDateTime(record.unlockedAt)}</p>}
        </div>
      </div>
    </div>
  );
}

function CustomCard({ achievement, onDelete }: { achievement: AchievementDTO; onDelete: () => void }) {
  const Icon = achievement.icon ? ICON_MAP[achievement.icon] ?? Trophy : Trophy;
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        {achievement.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={achievement.imageUrl} alt={achievement.title} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft">
            <Icon className="h-5 w-5 text-accent" />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold tracking-tight text-ink">{achievement.title}</h4>
            <Badge tone={TIER_TONE[achievement.tier]}>{TIER_LABEL[achievement.tier]}</Badge>
          </div>
          {achievement.description && <p className="text-sm text-ink-soft">{achievement.description}</p>}
          {achievement.linkedEventTitles.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {achievement.linkedEventTitles.map((title) => (
                <Badge key={title} tone="bluegray">
                  <Link2 className="h-3 w-3" />
                  {title}
                </Badge>
              ))}
            </div>
          )}
          {achievement.unlockedAt && <p className="text-xs text-muted">解锁于 {fmtDateTime(achievement.unlockedAt)}</p>}
        </div>
        <button
          type="button"
          onClick={onDelete}
          aria-label="删除成就"
          className="rounded-sm p-1.5 text-muted transition-colors hover:bg-accent-soft hover:text-accent"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function DeleteConfirm({
  deleting,
  pending,
  onClose,
  onConfirm,
}: {
  deleting: AchievementDTO | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!deleting) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-5 shadow-pop">
        <h3 className="text-sm font-semibold text-ink">删除成就</h3>
        <p className="mt-1.5 text-sm text-ink-soft">即将删除「{deleting.title}」，该操作不可撤销。</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button variant="accent" size="sm" onClick={onConfirm} loading={pending}>
            确认删除
          </Button>
        </div>
      </div>
    </div>
  );
}
