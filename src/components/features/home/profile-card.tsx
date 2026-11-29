import { MapPin, Compass } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { previewProfile } from "@/lib/preview";

export function ProfileCard() {
  const { name, title, level, xp, xpToNext, mainQuest, location } = previewProfile;
  const progress = (xp / xpToNext) * 100;

  return (
    <Card>
      <CardBody className="space-y-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brown/30 text-lg font-semibold text-ink">
            SY
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-ink">{name}</h2>
              <Badge tone="accent">{title}</Badge>
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
              <MapPin className="h-3 w-3" /> {location}
            </p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-2xl font-semibold text-ink">Lv.{level}</p>
            <p className="text-xs text-muted">人生等级</p>
          </div>
        </div>

        <Progress value={progress} tone="accent" label={`经验 ${xp} / ${xpToNext}`} />

        <div className="rounded-md bg-background px-4 py-3">
          <p className="mb-1 flex items-center gap-1.5 text-xs text-muted">
            <Compass className="h-3.5 w-3.5" /> 当前人生主线
          </p>
          <p className="text-sm text-ink-soft">{mainQuest}</p>
        </div>
      </CardBody>
    </Card>
  );
}
