import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { GameRewardToast, type RewardToast } from "./game-reward-toast";
import { LevelUpDialog } from "./level-up-dialog";

export interface UnlockedAchievement {
  title: string;
  description?: string | null;
}

export interface RewardInput {
  xp?: number;
  gold?: number;
  level: number;
  xpBalance: number;
  leveledUp: boolean;
  unlocked: UnlockedAchievement[];
}

interface LevelUpState {
  level: number;
  xp: number;
  unlocked: UnlockedAchievement[];
}

interface FeedbackContextValue {
  reward: (input: RewardInput) => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

/** 全局奖励反馈通道：EXP / GOLD 浮动提示、升级弹窗、成就解锁动画。 */
export function GameFeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<RewardToast[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUpState | null>(null);
  const idRef = useRef(0);

  const pushToast = useCallback((toast: Omit<RewardToast, "id">) => {
    const id = `reward-${++idRef.current}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 1500);
  }, []);

  const reward = useCallback(
    (input: RewardInput) => {
      if (input.xp && input.xp > 0) {
        pushToast({ kind: "xp", label: "经验", delta: input.xp });
      }
      if (input.gold && input.gold > 0) {
        pushToast({ kind: "gold", label: "金币", delta: input.gold });
      }
      for (const a of input.unlocked) {
        pushToast({ kind: "achievement", label: a.title });
      }
      if (input.leveledUp) {
        setLevelUp({ level: input.level, xp: input.xpBalance, unlocked: input.unlocked });
      }
    },
    [pushToast],
  );

  const value = useMemo(() => ({ reward }), [reward]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <GameRewardToast toasts={toasts} />
      <LevelUpDialog
        open={levelUp !== null}
        level={levelUp?.level ?? 1}
        xp={levelUp?.xp ?? 0}
        unlocked={levelUp?.unlocked ?? []}
        onClose={() => setLevelUp(null)}
      />
    </FeedbackContext.Provider>
  );
}

export function useGameFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error("useGameFeedback 必须在 GameFeedbackProvider 内使用");
  return ctx;
}
