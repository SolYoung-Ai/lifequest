import { MapPin, Compass, Briefcase } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { HomeProfile } from "@/server/home/load";

interface ProfileCardProps {
  profile: HomeProfile;
}

export function ProfileCard({ profile }: ProfileCardProps) {
  const initial = profile.displayName.trim().charAt(0).toUpperCase() || "冒";
  const xpInLevel = profile.xp % 100;

  return (
    <Card>
      <CardBody className="space-y-5">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm border-2 border-ink bg-ink text-xl font-bold text-accent">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-ink">{profile.displayName}</h2>
              {profile.personaTitle && <Badge tone="accent">{profile.personaTitle}</Badge>}
              {profile.stageLabel && <Badge tone="bluegray">{profile.stageLabel}</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {profile.location}
                </span>
              )}
              {profile.occupation && (
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-3 w-3" /> {profile.occupation}
                </span>
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="pixel-hud text-2xl font-bold text-ink">Lv.{profile.level}</p>
            <p className="pixel-hud text-xs text-muted">{profile.xp} XP</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted">
            <span>下级经验</span>
            <span className="pixel-hud">{xpInLevel}/100</span>
          </div>
          <Progress value={xpInLevel} tone="accent" />
        </div>

        {profile.lifeVision && (
          <div className="rounded-sm border-2 border-line bg-background px-4 py-3">
            <p className="mb-1 flex items-center gap-1.5 text-xs text-muted">
              <Compass className="h-3.5 w-3.5" /> 人生愿景
            </p>
            <p className="text-sm text-ink-soft">{profile.lifeVision}</p>
          </div>
        )}

        {profile.bio && <p className="text-sm text-muted">{profile.bio}</p>}
      </CardBody>
    </Card>
  );
}
