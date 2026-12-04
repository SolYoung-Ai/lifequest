import { useCallback, useEffect, useState } from "react";
import {
  Home,
  BookOpen,
  Palette,
  Coins,
  Leaf,
  Compass,
  Briefcase,
  Lock,
  Map as MapIcon,
  Gift,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  getWorldBoard,
  ensureDailyEvents,
  claimRandomEvent,
  dismissRandomEvent,
} from "@/storage/services";
import type { RandomEventRecord } from "@/storage/db";
import type { RegionDTO } from "@/lib/world/domain";
import { EVENT_TYPE_MAP } from "@/lib/events/domain";
import { Card, CardBody, Badge, Button, EmptyState } from "@/components/ui";

const MOTIF_ICONS: Record<RegionDTO["motif"], LucideIcon> = {
  home: Home,
  book: BookOpen,
  brush: Palette,
  coins: Coins,
  leaf: Leaf,
  compass: Compass,
  briefcase: Briefcase,
};

export function WorldBoard() {
  const [regions, setRegions] = useState<RegionDTO[]>([]);
  const [unlockedCount, setUnlockedCount] = useState(0);
  const [events, setEvents] = useState<RandomEventRecord[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [board, evts] = await Promise.all([getWorldBoard(), ensureDailyEvents()]);
      setRegions(board.regions);
      setUnlockedCount(board.unlockedCount);
      setEvents(evts);
    } catch {
      setRegions([]);
      setEvents([]);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleClaim(id: string) {
    setBusy(true);
    try {
      await claimRandomEvent(id);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDismiss(id: string) {
    setBusy(true);
    try {
      await dismissRandomEvent(id);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const activeEvents = events.filter((e) => e.status === "active" || e.status === "completed");

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">世界地图</h1>
          <p className="mt-0.5 text-xs text-muted">七个生活领域随你的真实目标、任务与技能逐步解锁。</p>
        </div>
        <Badge tone="primary">已解锁 {unlockedCount} / {regions.length}</Badge>
      </div>

      {/* 今日随机事件 */}
      <Card>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-text">
            <Gift className="h-4 w-4 text-primary" /> 今日事件
          </h3>
          <span className="text-xs text-muted">奖励均可兑现，记录可追溯</span>
        </div>
        <CardBody>
          {activeEvents.length === 0 ? (
            <EmptyState icon={MapIcon} title="今日暂无待办事件" description="完成任务、记录事件后，这里会出现新的挑战与奖励。" />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {activeEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  busy={busy}
                  onClaim={() => void handleClaim(ev.id)}
                  onDismiss={() => void handleDismiss(ev.id)}
                />
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* 区域地图：现代扁平 2D 卡片布局 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {regions.map((region) => (
          <RegionCard key={region.key} region={region} />
        ))}
      </div>
    </div>
  );
}

function RegionCard({ region }: { region: RegionDTO }) {
  const Icon = MOTIF_ICONS[region.motif];
  return (
    <Card className={region.unlocked ? "" : "opacity-70"}>
      <CardBody className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-card bg-surface-2">
              <Icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-bold text-text">{region.label}</p>
              <p className="text-xs text-muted">{region.en} · {region.domain}</p>
            </div>
          </div>
          {region.unlocked ? (
            <Badge tone="up">已解锁</Badge>
          ) : (
            <Badge tone="muted">
              <Lock className="h-3 w-3" /> 未解锁
            </Badge>
          )}
        </div>

        <p className="text-xs leading-relaxed text-muted">{region.description}</p>

        {region.unlocked ? (
          <div className="flex flex-wrap gap-3 text-xs text-text">
            <span>目标 <span className="num font-semibold">{region.summary.goals}</span></span>
            <span>完成任务 <span className="num font-semibold">{region.summary.quests}</span></span>
            <span>技能 <span className="num font-semibold">{region.summary.skills}</span></span>
            <span>事件 <span className="num font-semibold">{region.summary.events}</span></span>
          </div>
        ) : (
          <div className="rounded-button bg-surface-2 px-3 py-2 text-xs text-muted">
            解锁条件：{region.unlockHint}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function EventCard({
  event,
  busy,
  onClaim,
  onDismiss,
}: {
  event: RandomEventRecord;
  busy: boolean;
  onClaim: () => void;
  onDismiss: () => void;
}) {
  const meta = EVENT_TYPE_MAP[event.eventType];
  const reward = event.reward;
  const rewardParts: string[] = [];
  if (reward.xp) rewardParts.push(`+${reward.xp} XP`);
  if (reward.gold) rewardParts.push(`+${reward.gold} 金币`);
  if (reward.achievement?.title) rewardParts.push(`成就「${reward.achievement.title}」`);

  return (
    <div className="space-y-2 rounded-card border border-line bg-surface-2 px-4 py-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-text">{event.title}</p>
          <p className="text-xs text-muted">{meta.label}</p>
        </div>
        <Badge tone="outline">{rewardParts.join(" · ") || "纯挑战"}</Badge>
      </div>
      <p className="text-xs leading-relaxed text-muted">{event.description}</p>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onClaim} loading={busy}>领取奖励</Button>
        <Button size="sm" variant="ghost" onClick={onDismiss} disabled={busy}>
          <X className="h-3.5 w-3.5" /> 关闭
        </Button>
      </div>
    </div>
  );
}
