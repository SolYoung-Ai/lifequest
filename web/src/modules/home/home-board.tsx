import { useEffect, useState } from "react";
import { Target, GitBranch, Trophy, Archive, Zap, ChevronRight, Sparkles } from "lucide-react";
import { getHomeBoard, type HomeBoardDTO } from "@/storage/services";
import { levelFromXp } from "@/lib/xp";
import { Card, CardBody, Badge, EmptyState, Progress } from "@/components/ui";
import { navigate } from "@/lib/router";
import { fmtDate } from "@/lib/format";

export function HomeBoard() {
  const [board, setBoard] = useState<HomeBoardDTO | null>(null);

  async function reload() {
    setBoard(await getHomeBoard());
  }

  useEffect(() => {
    void reload();
  }, []);

  if (!board) return null;

  const { profile, activeQuests, recentTxs, stats } = board;
  const level = levelFromXp(profile.personaXp);
  const progress = (profile.personaXp % 100) / 100;

  const statCards = [
    { label: "人生目标", value: stats.goals, icon: Target, href: "#/plan" },
    { label: "技能", value: stats.skills, icon: GitBranch, href: "#/skills" },
    { label: "成就", value: stats.achievements, icon: Trophy, href: "#/achievements" },
    { label: "存档事件", value: stats.events, icon: Archive, href: "#/archive" },
  ];

  return (
    <div className="space-y-6">
      {/* 角色卡 */}
      <Card className="card-hover">
        <CardBody className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-card border border-primary/30 bg-primary/10">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-primary/80">Lv</span>
              <span className="num text-2xl font-bold leading-none text-primary">{level}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-text">{profile.displayName}</h2>
                {profile.personaTitle && <Badge tone="primary">{profile.personaTitle}</Badge>}
              </div>
              <p className="mt-1 text-xs text-muted">
                共 <span className="num">{profile.personaXp}</span> XP · 距下一级还需{" "}
                <span className="num">{100 - (profile.personaXp % 100)}</span> XP
              </p>
            </div>
          </div>
          <Progress value={progress * 100} tone="primary" label="等级经验" />
        </CardBody>
      </Card>

      {/* 统计四格 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((s) => (
          <button key={s.label} onClick={() => navigate(s.href)} className="text-left">
            <Card className="card-hover">
              <CardBody className="space-y-2">
                <s.icon className="h-5 w-5 text-primary" />
                <p className="num text-2xl font-bold text-text">{s.value}</p>
                <p className="text-xs text-muted">{s.label}</p>
              </CardBody>
            </Card>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 进行中任务 */}
        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 className="text-sm font-bold text-text">进行中任务</h3>
            <button onClick={() => navigate("#/quests")} className="inline-flex items-center gap-1 text-xs text-muted hover:text-text">
              全部 <ChevronRight className="h-3 w-3" />
            </button>
          </div>
          <CardBody>
            {activeQuests.length === 0 ? (
              <EmptyState icon={Sparkles} title="暂无进行中任务" description="去任务页创建第一个主线或日常任务。" />
            ) : (
              <ul className="space-y-3">
                {activeQuests.slice(0, 6).map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-text">{q.title}</p>
                      <p className="text-xs text-muted">难度 {q.difficulty}</p>
                    </div>
                    <Badge tone="primary">+{q.xpReward} XP</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* 最近经验流水 */}
        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 className="text-sm font-bold text-text">最近经验</h3>
            <button onClick={() => navigate("#/insights")} className="inline-flex items-center gap-1 text-xs text-muted hover:text-text">
              洞察 <ChevronRight className="h-3 w-3" />
            </button>
          </div>
          <CardBody>
            {recentTxs.length === 0 ? (
              <EmptyState icon={Zap} title="还没有经验记录" description="完成任务后会在这里留下经验流水。" />
            ) : (
              <ul className="space-y-3">
                {recentTxs.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-text">
                        {tx.detail && typeof tx.detail === "object" && "title" in tx.detail
                          ? String((tx.detail as { title: unknown }).title)
                          : "经验记录"}
                      </p>
                      <p className="text-xs text-muted">{fmtDate(tx.createdAt)}</p>
                    </div>
                    <span className="num text-sm font-semibold text-up">+{tx.xpDelta}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
