import { useEffect, useState } from "react";
import { Lightbulb, Target, GitBranch, ListChecks, Archive, Trophy, CalendarRange } from "lucide-react";
import { getInsightsBoard, getYearlyReview } from "@/storage/services";
import type { InsightsBoardDTO, YearReviewDTO } from "@/lib/insights/domain";
import { Card, CardBody, Badge, EmptyState, Progress, LoadError } from "@/components/ui";

export function InsightsBoard() {
  const [board, setBoard] = useState<InsightsBoardDTO | null>(null);
  const [review, setReview] = useState<YearReviewDTO | null>(null);
  const [loadError, setLoadError] = useState(false);

  async function reload() {
    try {
      const [b, r] = await Promise.all([
        getInsightsBoard(),
        getYearlyReview(new Date().getFullYear()),
      ]);
      setBoard(b);
      setReview(r);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  if (loadError) return <LoadError onRetry={reload} />;
  if (!board) return null;

  const { stats, xpTrend, skillGrowth, goalBreakdown, monthlyReview, yearlyReview, hasAnyData } = board;

  if (!hasAnyData) {
    return <EmptyState icon={Lightbulb} title="还没有可供分析的数据" description="先建立目标、技能或完成几个任务，这里会生成你的成长洞察。" />;
  }

  const statCards = [
    { label: "总经验", value: stats.totalXp, icon: Trophy, suffix: "XP" },
    { label: "目标", value: `${stats.goalsActive}/${goalBreakdown.total}`, icon: Target, suffix: "进行中" },
    { label: "技能", value: stats.skillCount, icon: GitBranch, suffix: "" },
    { label: "任务", value: `${stats.questDone}/${stats.questTotal}`, icon: ListChecks, suffix: "已完成" },
    { label: "存档", value: stats.eventCount, icon: Archive, suffix: "" },
    { label: "成就", value: stats.achievementCount, icon: Trophy, suffix: "" },
  ];

  const maxXp = Math.max(1, ...xpTrend.map((m) => m.xp));
  const maxGain = Math.max(1, ...skillGrowth.map((m) => m.gain));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-text">人生洞察</h1>
        <p className="mt-0.5 text-xs text-muted">所有数字由本地真实记录聚合，无数据时不做推算。</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardBody className="space-y-1.5">
              <s.icon className="h-4 w-4 text-primary" />
              <p className="num text-xl font-bold text-text">{s.value}</p>
              <p className="text-xs text-muted">
                {s.label} {s.suffix && <span className="text-muted/70">· {s.suffix}</span>}
              </p>
            </CardBody>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 经验趋势 */}
        <Card>
          <div className="border-b border-line px-5 py-4">
            <h3 className="text-sm font-bold text-text">近 6 个月经验</h3>
          </div>
          <CardBody className="space-y-3">
            {xpTrend.map((m) => (
              <div key={m.key} className="flex items-center gap-3">
                <span className="w-10 text-xs text-muted">{m.label}</span>
                <div className="flex-1">
                  <Progress value={(m.xp / maxXp) * 100} tone="primary" size="sm" />
                </div>
                <span className="num w-12 text-right text-xs text-text">{m.xp}</span>
              </div>
            ))}
          </CardBody>
        </Card>

        {/* 技能成长 */}
        <Card>
          <div className="border-b border-line px-5 py-4">
            <h3 className="text-sm font-bold text-text">近 6 个月技能成长</h3>
          </div>
          <CardBody className="space-y-3">
            {skillGrowth.map((m) => (
              <div key={m.key} className="flex items-center gap-3">
                <span className="w-10 text-xs text-muted">{m.label}</span>
                <div className="flex-1">
                  <Progress value={(m.gain / maxGain) * 100} tone="primary" size="sm" />
                </div>
                <span className="num w-12 text-right text-xs text-text">{m.gain}</span>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <div className="border-b border-line px-5 py-4">
            <h3 className="text-sm font-bold text-text">技能状态分布</h3>
          </div>
          <CardBody className="space-y-3">
            {stats.skillStateDistribution.map((s) => (
              <div key={s.key} className="flex items-center gap-3">
                <span className="w-16 text-xs text-muted">{s.label}</span>
                <div className="flex-1">
                  <Progress value={stats.skillCount ? (s.count / stats.skillCount) * 100 : 0} tone="muted" size="sm" />
                </div>
                <span className="num w-8 text-right text-xs text-text">{s.count}</span>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <div className="border-b border-line px-5 py-4">
            <h3 className="text-sm font-bold text-text">本月回顾</h3>
          </div>
          <CardBody className="space-y-2 text-sm">
            <ReviewRow label="经验" value={monthlyReview.xp} />
            <ReviewRow label="完成任务" value={monthlyReview.questsDone} />
            <ReviewRow label="存档事件" value={monthlyReview.events} />
          </CardBody>
        </Card>

        <Card>
          <div className="border-b border-line px-5 py-4">
            <h3 className="text-sm font-bold text-text">本年回顾</h3>
          </div>
          <CardBody className="space-y-2 text-sm">
            <ReviewRow label="经验" value={yearlyReview.xp} />
            <ReviewRow label="完成任务" value={yearlyReview.questsDone} />
            <ReviewRow label="存档事件" value={yearlyReview.events} />
          </CardBody>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge tone="primary">进行中目标 {stats.goalsActive}</Badge>
        <Badge tone="up">已达成 {stats.goalsAchieved}</Badge>
        <Badge tone="muted">已归档 {stats.goalsArchived}</Badge>
        <Badge tone="outline">放弃任务 {stats.questAbandoned}</Badge>
      </div>

      {review && <YearReviewBlock review={review} />}
    </div>
  );
}

function YearReviewBlock({ review }: { review: YearReviewDTO }) {
  const fmtMoney = (v: number | null) => (v === null ? "—" : `${v.toLocaleString()} ${review.currency ?? ""}`.trim());
  const fmtNum = (v: number | null) => (v === null ? "—" : String(v));

  const rows = [
    { label: "完成任务", value: String(review.questsDone) },
    { label: "获得经验", value: fmtNum(review.xpTotal) },
    { label: "获得金币", value: fmtNum(review.goldEarned) },
    { label: "技能数量", value: String(review.skillCount) },
    { label: "成就解锁", value: String(review.achievementsUnlocked) },
    { label: "人生事件", value: String(review.lifeEvents) },
    { label: "目标达成", value: String(review.goalsAchieved) },
    { label: "进行中目标", value: String(review.goalsActive) },
    { label: "收入合计", value: fmtMoney(review.incomeTotal) },
    { label: "支出合计", value: fmtMoney(review.expenseTotal) },
  ];

  return (
    <Card>
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-text">
          <CalendarRange className="h-4 w-4 text-primary" /> 年度人生回顾
        </h3>
        <span className="text-xs text-muted">统计范围：{review.period.year} 自然年</span>
      </div>
      <CardBody className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {rows.map((r) => (
            <div key={r.label} className="space-y-1 rounded-card bg-surface-2 px-3 py-2.5">
              <p className="num text-lg font-bold text-text">{r.value}</p>
              <p className="text-xs text-muted">{r.label}</p>
            </div>
          ))}
        </div>
        {review.skillGrowth.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {review.skillGrowth.map((s) => (
              <Badge key={s.skillId} tone="outline">{s.name}</Badge>
            ))}
          </div>
        )}
        {!review.hasFinance && (
          <p className="text-xs text-muted">暂无财务记录，收入与支出留空待补，不做估算。</p>
        )}
      </CardBody>
    </Card>
  );
}

function ReviewRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-muted">{label}</span>
      <span className="num font-semibold text-text">{value}</span>
    </div>
  );
}
