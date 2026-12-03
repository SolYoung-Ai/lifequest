import type { ProfileRecord } from "@/storage/db";
import { levelFromXp } from "@/lib/xp";
import { AvatarDisplay } from "./avatar-display";
import { LevelProgress } from "./level-progress";
import { GoldBalance } from "./gold-balance";
import { cn } from "@/lib/utils";

interface PlayerHeaderProps {
  profile: ProfileRecord;
  /** 金币余额；null 表示钱包尚未启用，不渲染虚构数值。 */
  gold?: number | null;
  showGold?: boolean;
  className?: string;
}

/** 玩家头部：头像 + 昵称/称号 + 等级经验 + 金币，首页与状态面板复用。 */
export function PlayerHeader({ profile, gold = null, showGold = true, className }: PlayerHeaderProps) {
  const level = levelFromXp(profile.personaXp);
  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex flex-wrap items-center gap-4">
        <AvatarDisplay name={profile.displayName} title={profile.personaTitle} imageUrl={null} level={level} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-text">{profile.displayName}</h2>
            {profile.personaTitle && (
              <span className="rounded-button bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                {profile.personaTitle}
              </span>
            )}
          </div>
          {(profile.location || profile.occupation) && (
            <p className="mt-1 text-xs text-muted">
              {[profile.location, profile.occupation].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        {showGold && (
          <div className="flex flex-col items-end gap-1">
            <GoldBalance amount={gold} />
          </div>
        )}
      </div>
      <LevelProgress xp={profile.personaXp} level={level} />
    </div>
  );
}
