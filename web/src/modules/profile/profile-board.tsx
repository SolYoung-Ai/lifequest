import { useEffect, useState } from "react";
import { User, Save } from "lucide-react";
import { getProfile, updateProfile } from "@/storage/services";
import { levelFromXp } from "@/lib/xp";
import { Button, Input, Card, CardBody, Badge, Progress } from "@/components/ui";
import type { ProfileRecord } from "@/storage/db";
import { BEHAVIOR_LABELS, type BehaviorKey, type BehaviorReport } from "@/lib/onboarding";

const BEHAVIOR_KEYS: BehaviorKey[] = [
  "autonomy",
  "planning",
  "exploration",
  "decision",
  "learning",
  "drive",
];

export function ProfileBoard() {
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [personaTitle, setPersonaTitle] = useState("");
  const [values, setValues] = useState("");
  const [bio, setBio] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function reload() {
    const p = await getProfile();
    setProfile(p);
    setDisplayName(p.displayName);
    setPersonaTitle(p.personaTitle ?? "");
    setValues((p.values ?? []).join(", "));
    setBio(p.bio ?? "");
  }

  useEffect(() => {
    void reload();
  }, []);

  if (!profile) return null;

  const level = levelFromXp(profile.personaXp);
  const progress = (profile.personaXp % 100) / 100;
  const traits = profile.traits as BehaviorReport | null;
  const locationOccupation = [profile.location, profile.occupation].filter(Boolean).join(" · ");

  async function handleSave() {
    if (!displayName.trim()) {
      setError("昵称不能为空。");
      return;
    }
    setError(null);
    const valueList = values
      .split(/[,，]/)
      .map((v) => v.trim())
      .filter(Boolean);
    await updateProfile({ displayName, personaTitle, values: valueList, bio });
    setSaved(true);
    await reload();
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-text">个人档案</h1>
        <p className="mt-0.5 text-xs text-muted">这份档案只保存在你自己的浏览器本地，不上传任何服务器。</p>
      </div>

      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-card border border-primary/30 bg-primary/10 text-primary">
              <User className="h-7 w-7" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-text">{profile.displayName}</h2>
                {profile.personaTitle && <Badge tone="primary">{profile.personaTitle}</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Lv.{level} · <span className="num">{profile.personaXp}</span> XP
              </p>
            </div>
          </div>
          <Progress value={progress * 100} tone="primary" label={`距下一级还需 ${100 - (profile.personaXp % 100)} XP`} />
        </CardBody>
      </Card>

      {(locationOccupation || profile.lifeVision || (profile.interests ?? []).length > 0 || traits) && (
        <Card>
          <CardBody className="space-y-4">
            <h3 className="text-sm font-bold text-text">基础信息与行为画像</h3>

            {locationOccupation && <p className="text-xs text-muted">{locationOccupation}</p>}

            {profile.lifeVision && (
              <p className="rounded-button border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
                <span className="font-semibold text-text">人生愿景：</span>
                {profile.lifeVision}
              </p>
            )}

            {profile.interests && profile.interests.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {profile.interests.map((v) => (
                  <Badge key={v} tone="outline">{v}</Badge>
                ))}
              </div>
            )}

            {traits && (
              <div className="space-y-3 border-t border-line pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {BEHAVIOR_KEYS.map((key) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted">{BEHAVIOR_LABELS[key]}</span>
                        <span className="num text-muted">{traits.scores[key]}</span>
                      </div>
                      <Progress value={traits.scores[key]} tone="primary" size="sm" />
                    </div>
                  ))}
                </div>

                {traits.strengths.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-muted">潜在优势</p>
                    <div className="flex flex-wrap gap-1.5">
                      {traits.strengths.map((s) => (
                        <Badge key={s} tone="up">{s}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid gap-2 text-xs text-muted sm:grid-cols-2">
                  <p className="rounded-button border border-line bg-surface-2 px-3 py-2">任务偏好：{traits.taskPreference}</p>
                  <p className="rounded-button border border-line bg-surface-2 px-3 py-2">学习偏好：{traits.learningPreference}</p>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="space-y-4">
          <Input label="昵称" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          <Input label="称号" value={personaTitle} onChange={(e) => setPersonaTitle(e.target.value)} placeholder="例如：野心互联工作室" />
          <Input label="价值观（逗号分隔）" value={values} onChange={(e) => setValues(e.target.value)} placeholder="例如：自由, 成长, 专注" />
          <textarea
            className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="自我介绍 / 人生信条"
          />
          {error && <p className="text-xs text-down">{error}</p>}
          <div className="flex items-center gap-3">
            <Button onClick={handleSave}>
              <Save className="h-4 w-4" /> 保存档案
            </Button>
            {saved && <span className="text-xs text-up">已保存到本地</span>}
          </div>
        </CardBody>
      </Card>

      {profile.values && profile.values.length > 0 && (
        <Card>
          <CardBody>
            <h3 className="mb-2 text-sm font-bold text-text">我的价值观</h3>
            <div className="flex flex-wrap gap-2">
              {profile.values.map((v) => (
                <Badge key={v} tone="outline">{v}</Badge>
              ))}
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
