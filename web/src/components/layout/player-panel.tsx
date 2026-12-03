import { useEffect, useState } from "react";
import { Heart, Zap, Trophy, Target, Crown, Compass } from "lucide-react";
import {
  getProfile,
  getAchievementBoard,
  getGoalBoard,
  listQuests,
} from "@/storage/services";
import type { ProfileRecord } from "@/storage/db";
import type { AchievementDTO } from "@/lib/achievements/domain";
import type { GoalDTO } from "@/lib/plan/domain";
import type { BehaviorReport, BehaviorKey } from "@/lib/onboarding";
import { BEHAVIOR_LABELS } from "@/lib/onboarding";
import { AvatarDisplay, GoldBalance, StatBar, AchievementBadge, EquipmentCard, EmptyGameState, LevelProgress } from "@/components/game";
import { navigate } from "@/lib/router";

const BEHAVIOR_KEYS: BehaviorKey[] = ["autonomy", "planning", "exploration", "decision", "learning", "drive"];

interface PanelState {
  profile: ProfileRecord | null;
  achievements: AchievementDTO[];
  goals: GoalDTO[];
  openQuestCount: number;
}

/** 右侧玩家状态面板：全部来自真实本地数据；未接入的状态条显示占位，不造假。 */
export function PlayerPanel() {
  const [state, setState] = useState<PanelState>({ profile: null, achievements: [], goals: [], openQuestCount: 0 });

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getProfile(), getAchievementBoard(), getGoalBoard(), listQuests()]).then(
      ([profile, achievements, goals, quests]) => {
        if (cancelled) return;
        const unlocked = achievements.achievements
          .filter((a) => a.unlockedAt)
          .sort((a, b) => (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""));
        const activeGoals = goals.goals.filter((g) => g.status === "active").slice(0, 3);
        const openQuestCount = quests.filter((q) => q.status === "open" || q.status === "in_progress").length;
        setState({ profile, achievements: unlocked, goals: activeGoals, openQuestCount });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const { profile, achievements, goals, openQuestCount } = state;
  const traits = (profile?.traits ?? null) as BehaviorReport | null;

  return (
    <aside className="space-y-4">
      {/* 角色卡 */}
      <section className="rounded-card border border-line bg-surface p-4">
        {profile && (
          <div className="flex items-center gap-3">
            <AvatarDisplay name={profile.displayName} title={profile.personaTitle} level={profile.personaLevel} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-text">{profile.displayName}</p>
              {profile.personaTitle && (
                <p className="truncate text-xs text-primary">{profile.personaTitle}</p>
              )}
              <p className="num text-[11px] text-muted">{profile.personaXp} XP</p>
            </div>
          </div>
        )}
        {profile && <LevelProgress xp={profile.personaXp} level={profile.personaLevel} className="mt-3" />}
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <GoldBalance amount={null} />
          <span className="num text-xs text-muted">{openQuestCount} 进行中</span>
        </div>
      </section>

      {/* 状态条（HP / Energy 尚未接入真实数值，占位展示） */}
      <section className="space-y-3 rounded-card border border-line bg-surface p-4">
        <StatBar label="HP 生命" icon={Heart} value={null} tone="forest" />
        <StatBar label="Energy 精力" icon={Zap} value={null} tone="gold" />
      </section>

      {/* 玩家属性（六维行为画像） */}
      <section className="rounded-card border border-line bg-surface p-4">
        <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
          <Compass className="h-3.5 w-3.5" /> 玩家属性
        </h3>
        {traits ? (
          <div className="space-y-2.5">
            {BEHAVIOR_KEYS.map((key) => (
              <StatBar key={key} label={BEHAVIOR_LABELS[key]} value={traits.scores[key]} max={100} tone="primary" />
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted">完成人生初始化后，这里会生成你的行为倾向画像。</p>
        )}
      </section>

      {/* 当前装备 */}
      <section className="space-y-2 rounded-card border border-line bg-surface p-4">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
          <Crown className="h-3.5 w-3.5" /> 当前装备
        </h3>
        <EquipmentCard slot="称号" item={profile?.personaTitle ? { title: profile.personaTitle, icon: Crown } : null} />
        <EquipmentCard slot="外观" item={null} />
      </section>

      {/* 最近成就 */}
      <section className="rounded-card border border-line bg-surface p-4">
        <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
          <Trophy className="h-3.5 w-3.5" /> 最近成就
        </h3>
        {achievements.length === 0 ? (
          <p className="text-xs text-muted">暂无已解锁成就。</p>
        ) : (
          <div className="space-y-3">
            {achievements.slice(0, 3).map((a) => (
              <AchievementBadge key={a.id} achievement={a} size="sm" />
            ))}
          </div>
        )}
      </section>

      {/* 近期目标 */}
      <section className="rounded-card border border-line bg-surface p-4">
        <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
          <Target className="h-3.5 w-3.5" /> 近期目标
        </h3>
        {goals.length === 0 ? (
          <EmptyGameState icon={Target} title="暂无进行中目标" description="去人生目标页建立你的第一个方向。" compact />
        ) : (
          <div className="space-y-2">
            {goals.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => navigate("#/plan")}
                className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-left hover:border-primary/40"
              >
                <p className="truncate text-sm text-text">{g.title}</p>
                <p className="num mt-0.5 text-[11px] text-muted">{g.progress}%</p>
              </button>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
}
