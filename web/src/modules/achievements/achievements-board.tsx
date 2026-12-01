import { useEffect, useState } from "react";
import {
  Trophy,
  Lock,
  Sparkles,
  Zap,
  Flame,
  Target,
  GitBranch,
  Medal,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { TIER_LABEL, TIER_TONE, type AchievementDTO, type AchievementBoardDTO } from "@/lib/achievements/domain";
import { getAchievementBoard, createCustomAchievement } from "@/storage/services";
import { Button, Badge, EmptyState, Card, CardBody, Dialog, Input } from "@/components/ui";
import type { AchievementTier } from "@/lib/achievements/domain";

const ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  zap: Zap,
  flame: Flame,
  target: Target,
  "git-branch": GitBranch,
  medal: Medal,
};

const TIERS: AchievementTier[] = ["bronze", "silver", "gold", "platinum"];

export function AchievementsBoard() {
  const [board, setBoard] = useState<AchievementBoardDTO | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tier, setTier] = useState<AchievementTier>("bronze");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setBoard(await getAchievementBoard());
  }

  useEffect(() => {
    void reload();
  }, []);

  async function handleCreate() {
    if (!title.trim()) {
      setError("成就名称不能为空。");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await createCustomAchievement({ title, description, tier, imageUrl: "", linkedEventIds: [] });
      setFormOpen(false);
      setTitle("");
      setDescription("");
      setTier("bronze");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败。");
    } finally {
      setPending(false);
    }
  }

  if (!board) return null;

  const unlocked = board.achievements.filter((a) => a.unlockedAt);
  const locked = board.achievements.filter((a) => !a.unlockedAt);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">成就</h1>
          <p className="mt-0.5 text-xs text-muted">预设成就随行动自动解锁；也可以记录属于自己的里程碑。</p>
        </div>
        <Button size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" /> 自定义成就
        </Button>
      </div>

      {board.achievements.length === 0 ? (
        <EmptyState icon={Trophy} title="还没有成就" description="完成任务、建立目标与技能后，成就会逐步解锁。" />
      ) : (
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">已解锁 · {unlocked.length}</h2>
            {unlocked.length === 0 ? (
              <p className="text-xs text-muted">暂无已解锁成就。</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {unlocked.map((a) => (
                  <AchievementCard key={a.id} achievement={a} />
                ))}
              </div>
            )}
          </section>

          {locked.length > 0 && (
            <section>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">未解锁 · {locked.length}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {locked.map((a) => (
                  <AchievementCard key={a.id} achievement={a} locked />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="自定义成就"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={pending}>
              取消
            </Button>
            <Button onClick={handleCreate} loading={pending}>
              保存
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="成就名称" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：第一支商业片" />
          <textarea
            className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="成就描述（可选）"
          />
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">稀有度</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={tier}
              onChange={(e) => setTier(e.target.value as AchievementTier)}
            >
              {TIERS.map((t) => (
                <option key={t} value={t}>
                  {TIER_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          {error && <p className="text-xs text-down">{error}</p>}
        </div>
      </Dialog>
    </div>
  );
}

function AchievementCard({ achievement: a, locked = false }: { achievement: AchievementDTO; locked?: boolean }) {
  const Icon = ICONS[a.icon ?? ""] ?? Medal;
  return (
    <Card className={locked ? "opacity-60" : undefined}>
      <CardBody className="flex items-start gap-3">
        <span
          className={
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-button border " +
            (locked ? "border-line bg-surface-2 text-muted" : "border-primary/30 bg-primary/10 text-primary")
          }
        >
          {locked ? <Lock className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
        </span>
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-text">{a.title}</h4>
            <Badge tone={TIER_TONE[a.tier]}>{TIER_LABEL[a.tier]}</Badge>
          </div>
          {a.description && <p className="text-xs text-muted">{a.description}</p>}
          {locked && a.code && <p className="text-xs text-muted">达成条件后自动解锁</p>}
          {!locked && a.unlockedAt && <p className="text-xs text-muted">{new Date(a.unlockedAt).toLocaleDateString("zh-CN")}</p>}
        </div>
      </CardBody>
    </Card>
  );
}
