import { useEffect, useMemo, useState } from "react";
import { User, Save, Shirt, Trophy, Backpack, ImagePlus, X } from "lucide-react";
import {
  getProfile,
  updateProfile,
  saveAvatarLook,
  getStatBoard,
  listInventory,
} from "@/storage/services";
import { levelFromXp } from "@/lib/xp";
import { Button, Input, Card, CardBody, Badge, Progress, LoadError } from "@/components/ui";
import { AvatarDisplay, EquipmentCard, EmptyGameState } from "@/components/game";
import type { ProfileRecord, InventoryItemRecord } from "@/storage/db";
import {
  HAIR_STYLES,
  HAIR_COLORS,
  OUTFITS,
  ACCESSORIES,
  BACKGROUNDS,
  describeLook,
  type AvatarLook,
} from "@/lib/avatar/domain";
import { STAT_META, STAT_SOURCE_LABEL, type StatBoardDTO } from "@/lib/stats/domain";
import { SLOT_LABEL, type InventorySlot } from "@/lib/inventory/domain";
import { BEHAVIOR_LABELS, type BehaviorKey, type BehaviorReport } from "@/lib/onboarding";

const BEHAVIOR_KEYS: BehaviorKey[] = [
  "autonomy",
  "planning",
  "exploration",
  "decision",
  "learning",
  "drive",
];

const GENDER_OPTIONS: { key: string; label: string }[] = [
  { key: "female", label: "女" },
  { key: "male", label: "男" },
  { key: "other", label: "其他" },
  { key: "undisclosed", label: "不愿透露" },
];
const GENDER_LABEL: Record<string, string> = Object.fromEntries(
  GENDER_OPTIONS.map((o) => [o.key, o.label]),
);

function OptionChips({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[];
  value: string | null;
  onChange: (key: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(value === o.key ? null : o.key)}
          className={
            "rounded-button border px-2.5 py-1 text-xs transition-all " +
            (value === o.key
              ? "border-primary/50 bg-primary/15 text-primary"
              : "border-line bg-surface-2 text-muted hover:text-text")
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ProfileBoard() {
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [stats, setStats] = useState<StatBoardDTO | null>(null);
  const [inventory, setInventory] = useState<InventoryItemRecord[]>([]);

  // 基础信息表单
  const [displayName, setDisplayName] = useState("");
  const [personaTitle, setPersonaTitle] = useState("");
  const [values, setValues] = useState("");
  const [bio, setBio] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<string | null>(null);
  const [location, setLocation] = useState("");
  const [occupation, setOccupation] = useState("");
  const [lifeVision, setLifeVision] = useState("");
  const [interests, setInterests] = useState("");
  const [infoError, setInfoError] = useState<string | null>(null);
  const [infoSaved, setInfoSaved] = useState(false);

  // 外观组合表单
  const [look, setLook] = useState<AvatarLook>({
    hairStyle: null,
    hairColor: null,
    outfit: null,
    accessory: null,
    background: null,
    avatarImageUrl: null,
    avatarKey: null,
  });
  const [lookSaved, setLookSaved] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [loadError, setLoadError] = useState(false);

  async function reload() {
    try {
      const [p, statBoard, items] = await Promise.all([
        getProfile(),
        getStatBoard(),
        listInventory(),
      ]);
      setProfile(p);
      setStats(statBoard);
      setInventory(items);
      setDisplayName(p.displayName);
      setPersonaTitle(p.personaTitle ?? "");
      setValues((p.values ?? []).join(", "));
      setBio(p.bio ?? "");
      setAge(p.age == null ? "" : String(p.age));
      setGender(p.gender);
      setLocation(p.location ?? "");
      setOccupation(p.occupation ?? "");
      setLifeVision(p.lifeVision ?? "");
      setInterests((p.interests ?? []).join(", "));
      setLook({
        hairStyle: p.hairStyle,
        hairColor: p.hairColor,
        outfit: p.outfit,
        accessory: p.accessory,
        background: p.background,
        avatarImageUrl: p.avatarImageUrl,
        avatarKey: p.avatarKey,
      });
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  const equipped = useMemo(
    () => inventory.filter((i) => i.status === "equipped"),
    [inventory],
  );

  if (loadError) return <LoadError onRetry={reload} />;
  if (!profile) return null;

  const level = levelFromXp(profile.personaXp);
  const progress = (profile.personaXp % 100) / 100;
  const traits = profile.traits as BehaviorReport | null;
  const lookTags = describeLook(look);
  const identityMeta = [
    profile.age != null ? `${profile.age} 岁` : null,
    profile.gender ? GENDER_LABEL[profile.gender] ?? null : null,
    profile.location,
    profile.occupation,
  ].filter(Boolean) as string[];

  async function handleSaveInfo() {
    if (!displayName.trim()) {
      setInfoError("昵称不能为空。");
      return;
    }
    const ageTrim = age.trim();
    const ageNum = ageTrim === "" ? null : Number(ageTrim);
    if (
      ageNum !== null &&
      (Number.isNaN(ageNum) || !Number.isInteger(ageNum) || ageNum < 0 || ageNum > 120)
    ) {
      setInfoError("年龄需为 0–120 之间的整数，或留空。");
      return;
    }
    setInfoError(null);
    const valueList = values.split(/[,，]/).map((v) => v.trim()).filter(Boolean);
    const interestList = interests.split(/[,，]/).map((v) => v.trim()).filter(Boolean);
    await updateProfile({
      displayName,
      personaTitle,
      values: valueList,
      bio,
      age: ageTrim === "" ? null : Number(ageTrim),
      gender,
      location,
      occupation,
      lifeVision,
      interests: interestList,
    });
    setInfoSaved(true);
    await reload();
    setTimeout(() => setInfoSaved(false), 2000);
  }

  async function handleSaveLook() {
    await saveAvatarLook({ look });
    setLookSaved(true);
    await reload();
    setTimeout(() => setLookSaved(false), 2000);
  }

  function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAvatarError("仅支持图片文件（JPG / PNG / GIF / WebP 等）。");
      e.target.value = "";
      return;
    }
    if (file.size > 500 * 1024) {
      setAvatarError("图片不能超过 500KB，请压缩后再上传。");
      e.target.value = "";
      return;
    }
    setAvatarError(null);
    const reader = new FileReader();
    reader.onload = () => setLook((l) => ({ ...l, avatarImageUrl: reader.result as string, avatarKey: null }));
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-text">玩家档案</h1>
        <p className="mt-0.5 text-xs text-muted">角色外观与信息只保存在你自己的浏览器本地，不上传任何服务器。</p>
      </div>

      {/* 角色展示 + 外观组合 */}
      <Card>
        <CardBody className="space-y-5">
          <div className="flex flex-wrap items-center gap-4">
            <AvatarDisplay
              name={profile.displayName}
              title={profile.personaTitle}
              imageUrl={look.avatarImageUrl}
              level={level}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-text">{profile.displayName}</h2>
                {profile.personaTitle && <Badge tone="primary">{profile.personaTitle}</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Lv.{level} · <span className="num">{profile.personaXp}</span> XP
              </p>
              {identityMeta.length > 0 && (
                <p className="mt-0.5 text-xs text-muted">{identityMeta.join(" · ")}</p>
              )}
              {lookTags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {lookTags.map((t) => (
                    <Badge key={t} tone="outline">{t}</Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
          <Progress value={progress * 100} tone="primary" label={`距下一级还需 ${100 - (profile.personaXp % 100)} XP`} />

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted">
                <ImagePlus className="h-3.5 w-3.5" /> 角色头像
              </span>
              <input type="file" accept="image/*" onChange={onPickImage} className="hidden" id="avatar-image" />
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => document.getElementById("avatar-image")?.click()}>
                  上传图片
                </Button>
                {look.avatarImageUrl && (
                  <Button size="sm" variant="ghost" onClick={() => setLook((l) => ({ ...l, avatarImageUrl: null }))}>
                    <X className="h-3.5 w-3.5" /> 清除
                  </Button>
                )}
              </div>
              {avatarError && <p className="mt-1.5 text-xs text-down">{avatarError}</p>}
            </label>
          </div>

          <div className="space-y-4 border-t border-line pt-4">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted">发型</p>
              <OptionChips options={HAIR_STYLES} value={look.hairStyle} onChange={(k) => setLook((l) => ({ ...l, hairStyle: k }))} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted">发色</p>
              <OptionChips options={HAIR_COLORS} value={look.hairColor} onChange={(k) => setLook((l) => ({ ...l, hairColor: k }))} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted">服装</p>
              <OptionChips options={OUTFITS} value={look.outfit} onChange={(k) => setLook((l) => ({ ...l, outfit: k }))} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted">配饰</p>
              <OptionChips options={ACCESSORIES} value={look.accessory} onChange={(k) => setLook((l) => ({ ...l, accessory: k }))} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted">背景</p>
              <OptionChips options={BACKGROUNDS} value={look.background} onChange={(k) => setLook((l) => ({ ...l, background: k }))} />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={handleSaveLook}>
              <Shirt className="h-4 w-4" /> 保存外观
            </Button>
            {lookSaved && <span className="text-xs text-up">已保存到本地</span>}
          </div>
        </CardBody>
      </Card>

      {/* 装备展示 */}
      <Card>
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <Backpack className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-bold text-text">已装备</h3>
        </div>
        <CardBody>
          {equipped.length === 0 ? (
            <EmptyGameState icon={Backpack} title="暂无已装备物品" description="在背包中将物品设为已装备后，会展示在这里。" compact />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {equipped.map((item) => (
                <EquipmentCard
                  key={item.id}
                  slot={SLOT_LABEL[item.slot as InventorySlot] ?? item.slot}
                  item={{ title: item.name }}
                />
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* 六维属性与成长历史 */}
      <Card>
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <Trophy className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-bold text-text">六维属性</h3>
          <span className="text-[11px] text-muted">游戏内成长记录口径，不代表真实健康 / 智力 / 心理测量</span>
        </div>
        <CardBody className="space-y-5">
          {stats?.stats.map((s) => {
            const meta = STAT_META.find((m) => m.key === s.key);
            return (
              <div key={s.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-text">
                    {s.label} <span className="num text-muted">{s.en}</span>
                  </span>
                  <span className="num text-muted">{s.value} / 100</span>
                </div>
                <Progress value={s.value} tone="primary" size="sm" />
                <p className="text-[11px] text-muted">{meta?.hint}</p>
                {s.logs.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {s.logs.slice(0, 2).map((log) => (
                      <li key={log.id} className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                        <Badge tone="muted">{STAT_SOURCE_LABEL[log.sourceType]}</Badge>
                        <span className="num">{log.delta > 0 ? `+${log.delta}` : log.delta}</span>
                        <span>→ {log.balanceAfter}</span>
                        {log.note && <span className="truncate">{log.note}</span>}
                        <span className="ml-auto">{new Date(log.recordedAt).toLocaleDateString("zh-CN")}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </CardBody>
      </Card>

      {/* 基础信息编辑 */}
      <Card>
        <CardBody className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="昵称" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="希望系统怎么称呼你" />
            <Input label="称号" value={personaTitle} onChange={(e) => setPersonaTitle(e.target.value)} placeholder="例如：野心互联工作室" />
            <Input label="年龄" type="number" min={0} max={120} value={age} onChange={(e) => setAge(e.target.value)} placeholder="选填" />
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted">性别（选填）</p>
              <OptionChips options={GENDER_OPTIONS} value={gender} onChange={setGender} />
            </div>
            <Input label="所在城市" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="选填" />
            <Input label="职业 / 岗位" value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="选填" />
          </div>
          <Input label="价值观（逗号分隔）" value={values} onChange={(e) => setValues(e.target.value)} placeholder="例如：自由, 成长, 专注" />
          <Input label="兴趣方向（逗号分隔）" value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="例如：创作, 健康, 科技" />
          <Input label="一年后的愿景" value={lifeVision} onChange={(e) => setLifeVision(e.target.value)} placeholder="你想达成的状态" />
          <textarea
            className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="自我介绍 / 人生信条"
          />
          {infoError && <p className="text-xs text-down">{infoError}</p>}
          <div className="flex items-center gap-3">
            <Button onClick={handleSaveInfo}>
              <Save className="h-4 w-4" /> 保存档案
            </Button>
            {infoSaved && <span className="text-xs text-up">已保存到本地</span>}
          </div>
        </CardBody>
      </Card>

      {traits && (
        <Card>
          <CardBody className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <User className="h-4 w-4 text-primary" /> 行为画像
            </h3>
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
          </CardBody>
        </Card>
      )}
    </div>
  );
}
