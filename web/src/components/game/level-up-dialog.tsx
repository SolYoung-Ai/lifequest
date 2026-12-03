import { ArrowRight, Sparkles } from "lucide-react";
import { Dialog, Button } from "@/components/ui";
import { LevelProgress } from "./level-progress";

interface LevelUpDialogProps {
  open: boolean;
  level: number;
  xp: number;
  unlocked: { title: string; description?: string | null }[];
  onClose: () => void;
}

/** 升级弹窗：展示新等级与经验进度，可一键跳过动画直接关闭。 */
export function LevelUpDialog({ open, level, xp, unlocked, onClose }: LevelUpDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="等级提升" description="你的人生角色成长到了新的等级。" className="max-w-sm">
      <div className="space-y-5">
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <span className="flex h-16 w-16 animate-badge-glow items-center justify-center rounded-card border border-gold/40 bg-gold/10 text-gold">
            <Sparkles className="h-8 w-8" />
          </span>
          <p className="text-2xl font-bold text-text">
            Lv.<span className="num">{level}</span>
          </p>
          <LevelProgress xp={xp} level={level} className="w-full" />
        </div>

        {unlocked.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">同步解锁成就</p>
            <ul className="space-y-2">
              {unlocked.map((a) => (
                <li key={a.title} className="rounded-button border border-line bg-surface-2 px-3 py-2">
                  <p className="text-sm font-medium text-text">{a.title}</p>
                  {a.description && <p className="text-xs text-muted">{a.description}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}

        <Button onClick={onClose} className="w-full">
          继续成长 <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </Dialog>
  );
}
