import { MapPin, Compass, Briefcase } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { HomeProfile } from "@/server/home/load";

interface ProfileCardProps {
  profile: HomeProfile;
}

export function ProfileCard({ profile }: ProfileCardProps) {
  const initial = profile.displayName.trim().charAt(0).toUpperCase() || "冒";

  return (
    <Card>
      <CardBody className="space-y-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brown/30 text-lg font-semibold text-ink">
            {initial}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-ink">{profile.displayName}</h2>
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
          <div className="ml-auto text-right">
            <p className="text-2xl font-semibold text-ink">Lv.{profile.level}</p>
            <p className="text-xs text-muted">经验 {profile.xp} XP</p>
          </div>
        </div>

        {profile.lifeVision && (
          <div className="rounded-md bg-background px-4 py-3">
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
