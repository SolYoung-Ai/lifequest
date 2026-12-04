import { useEffect, useMemo, useState } from "react";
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
  Star,
  EyeOff,
  ImageIcon,
  type LucideIcon,
} from "lucide-react";
import {
  RARITY_LABEL,
  RARITY_TONE,
  TIER_LABEL,
  type AchievementDTO,
  type AchievementBoardDTO,
  type AchievementRarity,
} from "@/lib/achievements/domain";
import {
  getAchievementBoard,
  createCustomAchievement,
  toggleFavoriteAchievement,
} from "@/storage/services";
import { Button, Badge, EmptyState, Card, CardBody, Dialog, Input, LoadError } from "@/components/ui";

const ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  zap: Zap,
  flame: Flame,
  target: Target,
  "git-branch": GitBranch,
  medal: Medal,
};

const RARITY_ORDER: AchievementRarity[] = ["legendary", "epic", "rare", "common"];

function conditionLabel(condition: unknown): string | null {
  if (condition && typeof condition === "object" && "label" in condition) {
    const label = (condition as { label: unknown }).label;
    return label == null ? null : String(label);
  }
  return null;
}

export function AchievementsBoard() {
  const [board, setBoard] = useState<AchievementBoardDTO | null>(null);
  const [detail, setDetail] = useState<AchievementDTO | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [rarity, setRarity] = useState<AchievementRarity>("common");
  const [eventRefId, setEventRefId] = useState("");
  const [isHidden, setIsHidden] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  async function reload() {
    try {
      setBoard(await getAchievementBoard());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  const unlocked = useMemo(() => board?.achievements.filter((a) => a.unlockedAt) ?? [], [board]);
  const locked = useMemo(() => board?.achievements.filter((a) => !a.unlockedAt) ?? [], [board]);
  const favorites = useMemo(() => unlocked.filter((a) => a.isFavorite), [unlocked]);

  async function handleCreate() {
    if (!title.trim()) {
      setError("成就名称不能为空。");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await createCustomAchievement({
        title,
        description,
        tier: "bronze",
        rarity,
        imageUrl: "",
        linkedEventIds: eventRefId ? [eventRefId] : [],
        eventRefId: eventRefId || null,
        isHidden,
      });
      setFormOpen(false);
      setTitle("");
      setDescription("");
      setRarity("common");
      setEventRefId("");
      setIsHidden(false);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败。");
    } finally {
      setPending(false);
    }
  }

  async function handleToggleFavorite(id: string) {
    await toggleFavoriteAchievement(id);
    await reload();
  }

  if (loadError) return <LoadError onRetry={reload} />;
  if (!board) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">成就收藏</h1>
          <p className="mt-0.5 text-xs text-muted">预设成就随行动由规则判定解锁；也可以记录属于自己的里程碑。</p>
        </div>
        <Button size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" /> 自定义成就
        </Button>
      </div>

      {board.achievements.length === 0 ? (
        <EmptyState icon={Trophy} title="还没有成就" description="完成任务、建立目标与技能后，成就会逐步解锁。" />
      ) : (
        <div className="space-y-6">
          {favorites.length > 0 && (
            <section>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">收藏 · {favorites.length}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {favorites.map((a) => (
                  <AchievementCard key={a.id} achievement={a} onOpen={setDetail} onToggleFavorite={handleToggleFavorite} />
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">已解锁 · {unlocked.length}</h2>
            {unlocked.length === 0 ? (
              <p className="text-xs text-muted">暂无已解锁成就。</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {unlocked.filter((a) => !a.isFavorite).map((a) => (
                  <AchievementCard key={a.id} achievement={a} onOpen={setDetail} onToggleFavorite={handleToggleFavorite} />
                ))}
              </div>
            )}
          </section>

          {locked.length > 0 && (
            <section>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">未解锁 · {locked.length}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {locked.map((a) => (
                  <AchievementCard key={a.id} achievement={a} locked onOpen={setDetail} onToggleFavorite={handleToggleFavorite} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 详情弹窗 */}
      <Dialog open={detail != null} onClose={() => setDetail(null)} title={detail?.title ?? "成就详情"}>
        {detail && (
          <div className="space-y-3">
            {detail.imageUrl ? (
              <img src={detail.imageUrl} alt={detail.title} className="h-28 w-full rounded-button object-cover" />
            ) : (
              <div className="flex h-28 items-center justify-center rounded-button border border-line bg-surface-2 text-muted">
                <ImageIcon className="h-6 w-6" />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={RARITY_TONE[detail.rarity]}>{RARITY_LABEL[detail.rarity]}</Badge>
              <Badge tone="muted">{TIER_LABEL[detail.tier]}</Badge>
              {detail.isHidden && <Badge tone="outline"><EyeOff className="h-3 w-3" /> 隐藏</Badge>}
            </div>
            {detail.description && <p className="text-sm text-muted">{detail.description}</p>}
            {conditionLabel(detail.condition) && (
              <p className="text-xs text-muted">解锁条件：{conditionLabel(detail.condition)}</p>
            )}
            {detail.linkedEventTitles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {detail.linkedEventTitles.map((t) => <Badge key={t} tone="outline">{t}</Badge>)}
              </div>
            )}
            {detail.unlockedAt && (
              <p className="text-xs text-muted">解锁于 {new Date(detail.unlockedAt).toLocaleDateString("zh-CN")}</p>
            )}
          </div>
        )}
      </Dialog>

      {/* 自定义成就表单 */}
      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="自定义成就"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={pending}>取消</Button>
            <Button onClick={handleCreate} loading={pending}>保存</Button>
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
              value={rarity}
              onChange={(e) => setRarity(e.target.value as AchievementRarity)}
            >
              {RARITY_ORDER.map((r) => <option key={r} value={r}>{RARITY_LABEL[r]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">关联人生事件（可选）</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={eventRefId}
              onChange={(e) => setEventRefId(e.target.value)}
            >
              <option value="">不关联</option>
              {board.events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-text">
            <input type="checkbox" checked={isHidden} onChange={(e) => setIsHidden(e.target.checked)} />
            设为隐藏成就
          </label>
          {error && <p className="text-xs text-down">{error}</p>}
        </div>
      </Dialog>
    </div>
  );
}

function AchievementCard({
  achievement: a,
  locked = false,
  onOpen,
  onToggleFavorite,
}: {
  achievement: AchievementDTO;
  locked?: boolean;
  onOpen: (a: AchievementDTO) => void;
  onToggleFavorite: (id: string) => void;
}) {
  const Icon = ICONS[a.icon ?? ""] ?? Medal;
  const hiddenLocked = locked && a.isHidden;
  return (
    <Card className={locked ? "opacity-60" : undefined}>
      <CardBody className="flex items-start gap-3">
        <button type="button" onClick={() => onOpen(a)} className="shrink-0">
          <span
            className={
              "flex h-11 w-11 items-center justify-center rounded-button border " +
              (locked ? "border-line bg-surface-2 text-muted" : "border-primary/30 bg-primary/10 text-primary")
            }
          >
            {locked ? <Lock className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
          </span>
        </button>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-text">{hiddenLocked ? "隐藏成就" : a.title}</h4>
            <Badge tone={RARITY_TONE[a.rarity]}>{RARITY_LABEL[a.rarity]}</Badge>
          </div>
          {!hiddenLocked && a.description && <p className="text-xs text-muted">{a.description}</p>}
          {locked && a.code && <p className="text-xs text-muted">达成条件后自动解锁</p>}
          {!locked && a.unlockedAt && (
            <p className="text-xs text-muted">{new Date(a.unlockedAt).toLocaleDateString("zh-CN")}</p>
          )}
        </div>
        {!locked && (
          <button
            type="button"
            onClick={() => onToggleFavorite(a.id)}
            className={"shrink-0 transition-all " + (a.isFavorite ? "text-gold" : "text-muted hover:text-text")}
            aria-label="收藏"
          >
            <Star className="h-4 w-4" fill={a.isFavorite ? "currentColor" : "none"} />
          </button>
        )}
      </CardBody>
    </Card>
  );
}
