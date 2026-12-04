import { useEffect, useMemo, useState } from "react";
import {
  Target,
  GitBranch,
  Trophy,
  Archive,
  ListChecks,
  Zap,
  Flame,
  ChevronRight,
  CalendarDays,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  getHomeBoard,
  getGoalBoard,
  getSkillBoard,
  getAchievementBoard,
  getArchiveBoard,
  listJourneyEntries,
  type HomeBoardDTO,
} from "@/storage/services";
import type { GoalDTO } from "@/lib/plan/domain";
import type { SkillDTO } from "@/lib/skills/domain";
import type { AchievementDTO } from "@/lib/achievements/domain";
import type { ArchiveEventDTO } from "@/lib/archive/domain";
import { EVENT_TYPE_LABEL } from "@/lib/archive/domain";
import { levelFromXp } from "@/lib/xp";
import { formatMoney } from "@/lib/wallet/domain";
import { navigate } from "@/lib/router";
import {
  AvatarDisplay,
  LevelProgress,
  GoldBalance,
  PlayerStats,
  QuestCard,
  GoalCard,
  AchievementBadge,
  CalendarHeatmap,
  GameEventFeed,
  EmptyGameState,
  type GameFeedItem,
} from "@/components/game";
import { Card, CardBody, Badge, Progress, LoadError } from "@/components/ui";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "夜深了";
  if (h < 12) return "早上好";
  if (h < 18) return "下午好";
  return "晚上好";
}

export function HomeBoard() {
  const [board, setBoard] = useState<HomeBoardDTO | null>(null);
  const [goals, setGoals] = useState<GoalDTO[]>([]);
  const [skills, setSkills] = useState<SkillDTO[]>([]);
  const [achievements, setAchievements] = useState<AchievementDTO[]>([]);
  const [events, setEvents] = useState<ArchiveEventDTO[]>([]);
  const [journeyDates, setJourneyDates] = useState<string[]>([]);
  const [loadError, setLoadError] = useState(false);

  async function reload() {
    try {
      const [home, goalBoard, skillBoard, achievementBoard, archiveBoard, journeyEntries] =
        await Promise.all([
          getHomeBoard(),
          getGoalBoard(),
          getSkillBoard(),
          getAchievementBoard(),
          getArchiveBoard(),
          listJourneyEntries(),
        ]);
      setBoard(home);
      setGoals(goalBoard.goals);
      setSkills(skillBoard.skills);
      setAchievements(achievementBoard.achievements);
      setEvents(archiveBoard.events);
      setJourneyDates(journeyEntries.map((e) => e.entryDate));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeGoals = useMemo(() => goals.filter((g) => g.status === "active").slice(0, 4), [goals]);
  const topSkills = useMemo(
    () => [...skills].sort((a, b) => b.level - a.level || b.xp - a.xp).slice(0, 4),
    [skills],
  );
  const unlockedAchievements = useMemo(
    () =>
      achievements
        .filter((a) => a.unlockedAt)
        .sort((a, b) => (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""))
        .slice(0, 3),
    [achievements],
  );

  const calendarDates = useMemo(() => {
    const dates: string[] = events.map((e) => e.occurredAt);
    board?.activeQuests.forEach((q) => q.completedAt && dates.push(q.completedAt));
    // Journey 每日记录日期（补成本地零点，避免 UTC 解析偏移）。
    journeyDates.forEach((d) => dates.push(`${d}T00:00:00`));
    return dates;
  }, [events, board, journeyDates]);

  const feed = useMemo<GameFeedItem[]>(() => {
    if (!board) return [];
    const txItems: GameFeedItem[] = board.recentTxs.map((tx) => ({
      id: tx.id,
      title:
        tx.detail && typeof tx.detail === "object" && "title" in tx.detail
          ? String((tx.detail as { title: unknown }).title)
          : "经验记录",
      meta: `+${tx.xpDelta} XP`,
      tone: "up",
      occurredAt: tx.createdAt,
    }));
    const eventItems: GameFeedItem[] = events.slice(0, 6).map((e) => ({
      id: e.id,
      title: e.title,
      meta: EVENT_TYPE_LABEL[e.entryType] ?? e.entryType,
      tone: "muted",
      occurredAt: e.occurredAt,
    }));
    return [...txItems, ...eventItems].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, 8);
  }, [board, events]);

  if (loadError) return <LoadError onRetry={reload} />;
  if (!board) return null;

  const { profile, activeQuests, stats } = board;
  const level = levelFromXp(profile.personaXp);
  const openQuestCount = activeQuests.length;

  const summaryItems = [
    { label: "人生目标", value: stats.goals, icon: Target, href: "#/plan" },
    { label: "技能", value: stats.skills, icon: GitBranch, href: "#/skills" },
    { label: "成就", value: stats.achievements, icon: Trophy, href: "#/achievements" },
    { label: "存档事件", value: stats.events, icon: Archive, href: "#/archive" },
  ];

  return (
    <div className="space-y-6">
      {/* 欢迎区 + 角色展示 */}
      <Card className="card-hover">
        <CardBody className="space-y-5">
          <div className="flex flex-wrap items-center gap-4">
            <AvatarDisplay name={profile.displayName} title={profile.personaTitle} imageUrl={profile.avatarImageUrl} level={level} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">{greeting()}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold tracking-tight text-text">{profile.displayName}</h2>
                {profile.personaTitle && <Badge tone="primary">{profile.personaTitle}</Badge>}
              </div>
              {[profile.location, profile.occupation, profile.age != null ? `${profile.age} 岁` : null]
                .filter(Boolean)
                .length > 0 && (
                <p className="mt-1 text-xs text-muted">
                  {[profile.location, profile.occupation, profile.age != null ? `${profile.age} 岁` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
            <div className="flex flex-col items-end gap-2">
              <GoldBalance amount={board.goldBalance} />
              <span className="num text-xs text-muted">{openQuestCount} 个进行中任务</span>
            </div>
          </div>
          <LevelProgress xp={profile.personaXp} level={level} />
        </CardBody>
      </Card>

      {/* 现实资产摘要 */}
      <PlayerStats
        items={summaryItems.map((s) => ({ label: s.label, value: s.value, icon: s.icon }))}
      />

      {/* 现实钱包摘要（真实财务表聚合，多币种不折算） */}
      <Card>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-text">
            <Wallet className="h-4 w-4 text-primary" /> 钱包摘要
          </h3>
          <button onClick={() => navigate("#/wallet")} className="inline-flex items-center gap-1 text-xs text-muted hover:text-text">
            全部 <ChevronRight className="h-3 w-3" />
          </button>
        </div>
        <CardBody>
          {board.walletSummary.length === 0 ? (
            <EmptyGameState icon={Wallet} title="还没有财务记录" description="在钱包页登记账户、资产与负债后，这里汇总净资产。" compact />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {board.walletSummary.map((w) => (
                <div key={w.currency} className="rounded-card border border-line bg-surface-2 px-4 py-3">
                  <p className="text-xs text-muted">{w.currency} 净资产</p>
                  <p className="num mt-1 text-lg font-bold text-text">{formatMoney(w.netWorth, w.currency)}</p>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* 六维属性简览（游戏内成长口径） */}
      <Card>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-text">
            <Sparkles className="h-4 w-4 text-primary" /> 六维属性
          </h3>
          <button onClick={() => navigate("#/profile")} className="inline-flex items-center gap-1 text-xs text-muted hover:text-text">
            档案 <ChevronRight className="h-3 w-3" />
          </button>
        </div>
        <CardBody>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {board.statSummary.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">{s.label} <span className="num">{s.en}</span></span>
                  <span className="num text-muted">{s.value}</span>
                </div>
                <Progress value={s.value} tone="primary" size="sm" />
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* 今日任务 */}
      <section>
        <SectionHeader title="进行中任务" icon={ListChecks} href="#/quests" />
        {activeQuests.length === 0 ? (
          <EmptyGameState icon={ListChecks} title="暂无进行中任务" description="去任务页创建主线、日常或挑战，推进你的人生计划。" />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {activeQuests.slice(0, 6).map((q) => (
              <QuestCard key={q.id} quest={q} onClick={() => navigate("#/quests")} />
            ))}
          </div>
        )}
      </section>

      {/* 人生目标进度 */}
      <section>
        <SectionHeader title="人生目标" icon={Target} href="#/plan" />
        {activeGoals.length === 0 ? (
          <EmptyGameState icon={Target} title="还没有进行中目标" description="建立长期目标、里程碑或行动计划，让任务有方向。" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {activeGoals.map((g) => (
              <GoalCard key={g.id} goal={g} onClick={() => navigate("#/plan")} />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 人生日历 */}
        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <CalendarDays className="h-4 w-4 text-primary" /> 人生日历
            </h3>
          </div>
          <CardBody>
            <CalendarHeatmap dates={calendarDates} />
          </CardBody>
        </Card>

        {/* 技能成长 */}
        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <GitBranch className="h-4 w-4 text-primary" /> 技能成长
            </h3>
            <button onClick={() => navigate("#/skills")} className="inline-flex items-center gap-1 text-xs text-muted hover:text-text">
              全部 <ChevronRight className="h-3 w-3" />
            </button>
          </div>
          <CardBody>
            {topSkills.length === 0 ? (
              <EmptyGameState icon={GitBranch} title="还没有技能" description="在技能页记录你正在培养的能力。" compact />
            ) : (
              <ul className="space-y-3">
                {topSkills.map((s) => (
                  <li key={s.id} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-button bg-primary/10 text-primary">
                      <Flame className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm text-text">{s.name}</p>
                        <span className="num text-xs text-muted">Lv.{s.level}</span>
                      </div>
                      <p className="text-xs text-muted">{s.xp} XP</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 最近成就 */}
        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <Trophy className="h-4 w-4 text-muted" /> 最近成就
            </h3>
            <button onClick={() => navigate("#/achievements")} className="inline-flex items-center gap-1 text-xs text-muted hover:text-text">
              全部 <ChevronRight className="h-3 w-3" />
            </button>
          </div>
          <CardBody>
            {unlockedAchievements.length === 0 ? (
              <EmptyGameState icon={Sparkles} title="暂无已解锁成就" description="完成任务、建立目标与技能后，成就会逐步解锁。" compact />
            ) : (
              <div className="space-y-3">
                {unlockedAchievements.map((a) => (
                  <AchievementBadge key={a.id} achievement={a} />
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* 游戏动态 */}
        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <Zap className="h-4 w-4 text-primary" /> 游戏动态
            </h3>
          </div>
          <CardBody>
            <GameEventFeed items={feed} />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function SectionHeader({ title, icon: Icon, href }: { title: string; icon: typeof Target; href: string }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h3 className="flex items-center gap-2 text-sm font-bold text-text">
        <Icon className="h-4 w-4 text-primary" /> {title}
      </h3>
      <button onClick={() => navigate(href)} className="inline-flex items-center gap-1 text-xs text-muted hover:text-text">
        全部 <ChevronRight className="h-3 w-3" />
      </button>
    </div>
  );
}
