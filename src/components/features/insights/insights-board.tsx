import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  Flag,
  Sparkles,
  Target,
  TrendingUp,
  User,
} from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState } from "@/components/ui";
import type { InsightsBoardDTO } from "@/lib/insights/domain";

interface InsightsBoardProps {
  board: InsightsBoardDTO;
}

function StatCard({
  icon: Icon,
  label,
  value,
  suffix,
}: {
  icon: typeof Target;
  label: string;
  value: number | string;
  suffix?: string;
}) {
  return (
    <Card>
      <CardBody className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-line/40 text-accent">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted">{label}</p>
          <p className="text-lg font-semibold tracking-tight text-ink">
            {value}
            {suffix && <span className="ml-1 text-xs font-normal text-muted">{suffix}</span>}
          </p>
        </div>
      </CardBody>
    </Card>
  );
}

function TrendBars<T extends { label: string }>({
  points,
  valueKey,
}: {
  points: T[];
  valueKey: keyof T;
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...points.map((p) => Number(p[valueKey])));
  return (
    <div className="flex items-end gap-3">
      {points.map((p) => {
        const value = Number(p[valueKey]);
        const height = Math.round((value / max) * 100);
        return (
          <div key={p.label} className="flex flex-1 flex-col items-center gap-1.5">
            <span className="text-[11px] font-medium text-ink-soft">{value}</span>
            <div className="flex h-24 w-full items-end justify-center">
              <div
                className="w-6 rounded-sm bg-accent/80"
                style={{ height: `${Math.max(value > 0 ? 8 : 2, height)}%` }}
              />
            </div>
            <span className="text-[11px] text-muted">{p.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function ReviewCard({
  icon: Icon,
  title,
  period,
  xp,
  questsDone,
  events,
  goalsAchieved,
}: {
  icon: typeof CalendarDays;
  title: string;
  period: string;
  xp: number;
  questsDone: number;
  events: number;
  goalsAchieved: number;
}) {
  const rows = [
    { label: "获得经验", value: xp },
    { label: "完成任务", value: questsDone },
    { label: "记录事件", value: events },
    { label: "达成目标", value: goalsAchieved },
  ];
  return (
    <Card>
      <CardHeader title={title} subtitle={period} />
      <CardBody>
        <div className="mb-3 flex items-center gap-2 text-muted">
          <Icon className="h-4 w-4" />
          <span className="text-xs">{title}概览</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {rows.map((r) => (
            <div key={r.label} className="rounded-md bg-line/20 px-3 py-2">
              <p className="text-[11px] text-muted">{r.label}</p>
              <p className="text-base font-semibold text-ink">{r.value}</p>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}

export function InsightsBoard({ board }: InsightsBoardProps) {
  const { stats } = board;

  if (!board.hasAnyData) {
    return (
      <EmptyState
        icon={Sparkles}
        title="还没有可供洞察的数据"
        description="完成任务、记录技能成长与人生事件后，这里会自动汇总你的经验、目标完成情况与成长趋势。"
      />
    );
  }

  const goalRate =
    board.goalBreakdown.total > 0
      ? Math.round((board.goalBreakdown.achieved / board.goalBreakdown.total) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* 核心指标 */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard icon={Sparkles} label="总经验值" value={stats.totalXp} suffix="XP" />
        <StatCard icon={User} label="当前等级" value={`Lv.${stats.level}`} />
        <StatCard icon={Target} label="进行中目标" value={stats.goalsActive} />
        <StatCard icon={CheckCircle2} label="已完成目标" value={stats.goalsAchieved} />
        <StatCard icon={BookOpen} label="技能数量" value={stats.skillCount} />
        <StatCard icon={Award} label="成就数量" value={stats.achievementCount} />
        <StatCard
          icon={CircleDot}
          label="完成任务"
          value={`${stats.questDone}/${stats.questTotal}`}
        />
        <StatCard icon={CalendarDays} label="人生事件" value={stats.eventCount} />
      </div>

      {/* 目标完成情况 + 技能分布 */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="目标完成情况" subtitle="按目标状态统计" />
          <CardBody className="space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-muted">整体完成率</span>
              <span className="text-sm font-semibold text-ink">{goalRate}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-line/30">
              <div className="h-full rounded-full bg-sage" style={{ width: `${goalRate}%` }} />
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-md bg-line/20 px-3 py-2">
                <p className="text-[11px] text-muted">进行中</p>
                <p className="text-base font-semibold text-ink">{stats.goalsActive}</p>
              </div>
              <div className="rounded-md bg-line/20 px-3 py-2">
                <p className="text-[11px] text-muted">已达成</p>
                <p className="text-base font-semibold text-sage">{stats.goalsAchieved}</p>
              </div>
              <div className="rounded-md bg-line/20 px-3 py-2">
                <p className="text-[11px] text-muted">已归档</p>
                <p className="text-base font-semibold text-muted">{stats.goalsArchived}</p>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="技能状态分布" subtitle="按当前状态统计" />
          <CardBody className="space-y-3">
            {stats.skillStateDistribution.length === 0 ? (
              <p className="text-xs text-muted">暂无技能记录。</p>
            ) : (
              stats.skillStateDistribution.map((s) => {
                const pct = stats.skillCount > 0 ? Math.round((s.count / stats.skillCount) * 100) : 0;
                return (
                  <div key={s.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-soft">{s.label}</span>
                      <span className="text-muted">
                        {s.count} · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/30">
                      <div className="h-full rounded-full bg-bluegray" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </CardBody>
        </Card>
      </div>

      {/* 趋势 */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="每月成长趋势" subtitle="近 6 个月经验获取" />
          <CardBody>
            <TrendBars points={board.xpTrend} valueKey="xp" />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="技能成长趋势" subtitle="近 6 个月技能经验增量" />
          <CardBody>
            <TrendBars points={board.skillGrowth} valueKey="gain" />
          </CardBody>
        </Card>
      </div>

      {/* 回顾 */}
      <div className="grid gap-4 md:grid-cols-2">
        <ReviewCard
          icon={TrendingUp}
          title="本月回顾"
          period={board.monthlyReview.period}
          xp={board.monthlyReview.xp}
          questsDone={board.monthlyReview.questsDone}
          events={board.monthlyReview.events}
          goalsAchieved={0}
        />
        <ReviewCard
          icon={Flag}
          title="年度回顾"
          period={board.yearlyReview.period}
          xp={board.yearlyReview.xp}
          questsDone={board.yearlyReview.questsDone}
          events={board.yearlyReview.events}
          goalsAchieved={board.yearlyReview.goalsAchieved}
        />
      </div>
    </div>
  );
}
