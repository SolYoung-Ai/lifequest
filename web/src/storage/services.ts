import {
  db,
  type ProfileRecord,
  type QuestRecord,
  type GoalRecord,
  type SkillRecord,
  type SkillRecordRecord,
  type AchievementRecord,
  type ArchiveEventRecord,
  type GuideRecord,
  type XPTransactionRecord,
  type SettingsRecord,
  type FinanceAccountRecord,
  type FinanceTransactionRecord,
  type FinanceAssetRecord,
  type FinanceLiabilityRecord,
  type InventoryItemRecord,
  type InventorySlot,
  type SubscriptionRecord,
  type ShopItemRecord,
  type RedemptionRecord,
  type GameWalletRecord,
  type GoldTransactionRecord,
  type PlayerStatRecord,
  type PlayerStatLogRecord,
  type StatKey,
  type StatSourceType,
  type JourneyEntryRecord,
  type JourneyMood,
  type RegionUnlockRecord,
  type RandomEventRecord,
  type RandomEventReward,
  type AiDraftRecord,
  type AiDraftFeature,
} from "./db";
import { levelFromXp } from "@/lib/xp";
import {
  summarizeByCurrency,
  monthlySummary,
  round2,
  accountBalance,
  type AccountFormInput,
  type TransactionFormInput,
  type AssetFormInput,
  type LiabilityFormInput,
  type CurrencySummary,
  type FinanceMonthPoint,
} from "@/lib/wallet/domain";
import type {
  InventoryFormInput,
  SubscriptionFormInput,
} from "@/lib/inventory/domain";
import {
  conditionMet,
  type ShopFormInput,
  type ShopItemDTO,
  type RedemptionDTO,
  type RedeemResult,
  type RedeemErrorCode,
} from "@/lib/shop/domain";
import type { QuestFormInput } from "@/lib/quests/domain";
import type { GoalFormInput, GoalDTO } from "@/lib/plan/domain";
import type { SkillFormInput, SkillDTO, SkillRecordDTO } from "@/lib/skills/domain";
import {
  PRESET_ACHIEVEMENTS,
  TIER_TO_RARITY,
  RARITY_TO_TIER,
  type AchievementDTO,
  type AchievementTier,
  type AchievementRarity,
  type CustomAchievementInput,
} from "@/lib/achievements/domain";
import type { GuideFormInput, GuideDTO } from "@/lib/guides/domain";
import type { EventFormInput, ArchiveEventDTO } from "@/lib/archive/domain";
import type { StatBoardDTO, StatDTO, StatLogDTO } from "@/lib/stats/domain";
import type { DaySummary, YearReview } from "@/lib/journey/domain";
import type { InsightsBoardDTO, MonthPoint, SkillGrowthPoint, YearReviewDTO } from "@/lib/insights/domain";
import { REGIONS, skillCategoryMatches, type RegionDTO } from "@/lib/world/domain";
import { EVENT_TYPE_MAP, rewardIsValid, dayKey, isWeekend } from "@/lib/events/domain";
import { FEATURE_MAP, parseDraftPayload, draftPayloadValid } from "@/lib/ai/draft";
import { generateDraft, type AnswerMap, type OnboardingDraft } from "@/lib/onboarding";
import { genId } from "@/lib/id";

/** 生成本地记录主键。 */
function uid(): string {
  return genId();
}

function now(): string {
  return new Date().toISOString();
}

function asTier(value: string, fallback: AchievementTier = "bronze"): AchievementTier {
  return value === "bronze" || value === "silver" || value === "gold" || value === "platinum"
    ? value
    : fallback;
}

function asRarity(value: string | null | undefined, tier: AchievementTier): AchievementRarity {
  if (value === "common" || value === "rare" || value === "epic" || value === "legendary") {
    return value;
  }
  return TIER_TO_RARITY[tier];
}

// —— 档案 ——

export async function getProfile(): Promise<ProfileRecord> {
  const existing = await db.profiles.get("local");
  if (existing) {
    return {
      ...existing,
      avatarImageUrl: existing.avatarImageUrl ?? null,
      avatarKey: existing.avatarKey ?? null,
      hairStyle: existing.hairStyle ?? null,
      hairColor: existing.hairColor ?? null,
      outfit: existing.outfit ?? null,
      accessory: existing.accessory ?? null,
      background: existing.background ?? null,
      age: existing.age ?? null,
    };
  }
  const created: ProfileRecord = {
    id: "local",
    displayName: "冒险者",
    personaTitle: null,
    values: null,
    bio: null,
    personaXp: 0,
    personaLevel: 1,
    location: null,
    occupation: null,
    lifeVision: null,
    gender: null,
    age: null,
    interests: null,
    traits: null,
    onboardingCompleted: false,
    avatarImageUrl: null,
    avatarKey: null,
    hairStyle: null,
    hairColor: null,
    outfit: null,
    accessory: null,
    background: null,
    updatedAt: now(),
  };
  await db.profiles.put(created);
  return created;
}

export async function updateProfile(input: {
  displayName: string;
  personaTitle: string | null;
  values: string[];
  bio: string | null;
  age?: number | null;
  gender?: string | null;
  location?: string | null;
  occupation?: string | null;
  lifeVision?: string | null;
  interests?: string[];
}): Promise<ProfileRecord> {
  const profile = await getProfile();
  const ageValue =
    input.age === undefined
      ? profile.age
      : input.age === null || Number.isNaN(input.age)
        ? null
        : Math.max(0, Math.min(120, Math.round(input.age)));
  const next: ProfileRecord = {
    ...profile,
    displayName: input.displayName.trim() || "冒险者",
    personaTitle: input.personaTitle?.trim() || null,
    values: input.values,
    bio: input.bio?.trim() || null,
    age: ageValue,
    gender: input.gender !== undefined ? input.gender?.trim() || null : profile.gender,
    location: input.location !== undefined ? input.location?.trim() || null : profile.location,
    occupation: input.occupation !== undefined ? input.occupation?.trim() || null : profile.occupation,
    lifeVision: input.lifeVision !== undefined ? input.lifeVision?.trim() || null : profile.lifeVision,
    interests: input.interests !== undefined ? input.interests : profile.interests,
    updatedAt: now(),
  };
  await db.profiles.put(next);
  return next;
}

// —— Phase 04：Avatar 外观组合（可保存 / 可恢复） ——

export async function saveAvatarLook(input: {
  displayName?: string;
  personaTitle?: string | null;
  look: import("@/lib/avatar/domain").AvatarLook;
}): Promise<ProfileRecord> {
  const profile = await getProfile();
  const next: ProfileRecord = {
    ...profile,
    displayName: input.displayName?.trim() || profile.displayName,
    personaTitle: input.personaTitle !== undefined ? input.personaTitle?.trim() || null : profile.personaTitle,
    avatarImageUrl: input.look.avatarImageUrl,
    avatarKey: input.look.avatarKey,
    hairStyle: input.look.hairStyle,
    hairColor: input.look.hairColor,
    outfit: input.look.outfit,
    accessory: input.look.accessory,
    background: input.look.background,
    updatedAt: now(),
  };
  await db.profiles.put(next);
  return next;
}

// —— 目标（PLAN） ——

export async function listGoals() {
  return db.goals.list();
}

function recordToGoalDto(
  r: GoalRecord,
  questMap: Map<string, QuestRecord>,
  children: GoalDTO[],
): GoalDTO {
  const linkedQuests = r.linkedQuestIds.map((id) => questMap.get(id)).filter(Boolean) as QuestRecord[];
  const questTotal = linkedQuests.length;
  const questDone = linkedQuests.filter((q) => q.status === "done").length;
  return {
    id: r.id,
    tier: r.tier as GoalDTO["tier"],
    title: r.title,
    description: r.description,
    parentGoalId: r.parentGoalId,
    startDate: r.startDate,
    targetDate: r.targetDate,
    priority: r.priority,
    status: r.status as GoalDTO["status"],
    successCriteria: r.successCriteria,
    manualProgress: r.manualProgress,
    progress: Math.max(0, Math.min(100, r.manualProgress)),
    questTotal,
    questDone,
    linkedQuestIds: r.linkedQuestIds,
    linkedSkillIds: r.linkedSkillIds,
    children,
    createdAt: r.createdAt,
  };
}

function assembleGoalTree(rows: GoalRecord[], questMap: Map<string, QuestRecord>): GoalDTO[] {
  const byParent = new Map<string, GoalRecord[]>();
  for (const g of rows) {
    const key = g.parentGoalId ?? "__root__";
    const list = byParent.get(key) ?? [];
    list.push(g);
    byParent.set(key, list);
  }
  function toDto(row: GoalRecord): GoalDTO {
    const children = (byParent.get(row.id) ?? []).map(toDto);
    return recordToGoalDto(row, questMap, children);
  }
  return (byParent.get("__root__") ?? []).map(toDto);
}

export async function getGoalBoard() {
  const [goals, quests] = await Promise.all([db.goals.list(), db.quests.list()]);
  const questMap = new Map(quests.map((q) => [q.id, q]));
  return {
    goals: assembleGoalTree(goals, questMap),
    quests: quests.map((q) => ({ id: q.id, title: q.title, status: q.status })),
    skills: (await db.skills.list()).map((s) => ({ id: s.id, name: s.name, category: s.category })),
  };
}

export async function createGoal(input: GoalFormInput): Promise<string> {
  const record: GoalRecord = {
    id: uid(),
    tier: input.tier,
    title: input.title.trim(),
    description: input.description.trim() || null,
    parentGoalId: input.parentGoalId,
    startDate: input.startDate,
    targetDate: input.targetDate,
    priority: input.priority,
    status: input.status,
    successCriteria: input.successCriteria.trim() || null,
    manualProgress: input.manualProgress,
    linkedQuestIds: input.linkedQuestIds,
    linkedSkillIds: input.linkedSkillIds,
    createdAt: now(),
  };
  await db.goals.put(record);
  return record.id;
}

export async function updateGoal(goalId: string, input: GoalFormInput): Promise<void> {
  const existing = await db.goals.get(goalId);
  if (!existing) throw new Error("目标不存在或无权修改。");
  await db.goals.put({
    ...existing,
    tier: input.tier,
    title: input.title.trim(),
    description: input.description.trim() || null,
    parentGoalId: input.parentGoalId,
    startDate: input.startDate,
    targetDate: input.targetDate,
    priority: input.priority,
    status: input.status,
    successCriteria: input.successCriteria.trim() || null,
    manualProgress: input.manualProgress,
    linkedQuestIds: input.linkedQuestIds,
    linkedSkillIds: input.linkedSkillIds,
  });
}

export async function removeGoal(goalId: string): Promise<void> {
  // 级联删除子目标
  const all = await db.goals.list();
  const toRemove = new Set<string>([goalId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const g of all) {
      if (g.parentGoalId && toRemove.has(g.parentGoalId) && !toRemove.has(g.id)) {
        toRemove.add(g.id);
        changed = true;
      }
    }
  }
  for (const id of toRemove) await db.goals.remove(id);
}

// —— 任务（QUESTS） ——

export async function listQuests() {
  return db.quests.list();
}

export interface CompleteQuestResult {
  alreadyDone: boolean;
  xp: number;
  balance: number;
  level: number;
  newUnlocked: string[];
}

/** 完成任务（本地事务口径）：状态校验 → 防重复领奖 → 完成态 → 记流水 → 更新档案 → 成就检查。 */
export async function completeQuest(questId: string, evidence: string): Promise<CompleteQuestResult> {
  const quest = await db.quests.get(questId);
  if (!quest) throw new Error("任务不存在或无权操作。");
  if (quest.status === "abandoned") throw new Error("已放弃的任务不能完成。");

  const profile = await getProfile();

  if (quest.status === "done") {
    return { alreadyDone: true, xp: 0, balance: profile.personaXp, level: profile.personaLevel, newUnlocked: [] };
  }

  await db.quests.put({
    ...quest,
    status: "done",
    completedAt: now(),
    evidence: evidence || quest.evidence,
  });

  const xp = quest.xpReward;
  const balanceAfter = profile.personaXp + xp;
  const level = levelFromXp(balanceAfter);

  await db.xp.put({
    id: uid(),
    refType: "quest",
    refId: questId,
    xpDelta: xp,
    balanceAfter,
    detail: { title: quest.title, type: quest.type },
    createdAt: now(),
  });

  await db.profiles.put({
    ...profile,
    personaXp: balanceAfter,
    personaLevel: level,
    updatedAt: now(),
  });

  // 技能经验：绑定技能的任务完成后累加技能 XP 并写成长记录。
  // 幂等键绑定任务；同一完成记录不重复加技能经验（一次性任务另由 status=done 防重）。
  if (quest.skillId) {
    const skill = await db.skills.get(quest.skillId);
    if (skill) {
      const idemKey = `quest:${questId}`;
      const records = await db.skillRecords.list();
      const already = records.some((rec) => rec.idempotencyKey === idemKey);
      if (!already) {
        const nextXp = skill.xp + xp;
        await db.skills.put({ ...skill, xp: nextXp, level: levelFromXp(nextXp) });
        await db.skillRecords.put({
          id: uid(),
          skillId: skill.id,
          changeType: "gain",
          amount: xp,
          note: `quest:${quest.title}`,
          refId: questId,
          idempotencyKey: idemKey,
          recordedAt: now(),
        });
      }
    }
  }

  const newUnlocked = await unlockEligibleAchievements();
  return { alreadyDone: false, xp, balance: balanceAfter, level, newUnlocked };
}

export async function createQuest(input: QuestFormInput): Promise<string> {
  const record: QuestRecord = {
    id: uid(),
    title: input.title.trim(),
    description: input.description.trim() || null,
    type: input.type,
    status: input.status,
    difficulty: input.difficulty,
    priority: input.priority,
    xpReward: input.xpReward,
    startDate: input.startDate,
    dueDate: input.dueDate,
    completedAt: null,
    evidence: input.evidence.trim() || null,
    goalId: input.goalId,
    skillId: input.skillId,
    createdAt: now(),
  };
  await db.quests.put(record);
  return record.id;
}

export async function updateQuest(questId: string, input: QuestFormInput): Promise<void> {
  const existing = await db.quests.get(questId);
  if (!existing) throw new Error("任务不存在或无权修改。");
  await db.quests.put({
    ...existing,
    title: input.title.trim(),
    description: input.description.trim() || null,
    type: input.type,
    status: input.status,
    difficulty: input.difficulty,
    priority: input.priority,
    xpReward: input.xpReward,
    startDate: input.startDate,
    dueDate: input.dueDate,
    evidence: input.evidence.trim() || null,
    goalId: input.goalId,
    skillId: input.skillId,
  });
}

export async function removeQuest(questId: string): Promise<void> {
  await db.quests.remove(questId);
}

export async function abandonQuest(questId: string): Promise<void> {
  const existing = await db.quests.get(questId);
  if (!existing) throw new Error("任务不存在或无权操作。");
  if (existing.status === "done") throw new Error("已完成的任务不能放弃。");
  await db.quests.put({ ...existing, status: "abandoned" });
}

// —— 技能（SKILLS） ——

function recordToSkillDto(r: SkillRecord, records: SkillRecordRecord[], children: SkillDTO[]): SkillDTO {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    description: r.description,
    level: r.level,
    xp: r.xp,
    mastery: r.mastery,
    state: r.state as SkillDTO["state"],
    parentSkillId: r.parentSkillId,
    learningGoal: r.learningGoal,
    unlockCondition: r.unlockCondition,
    linkedQuestIds: r.linkedQuestIds,
    linkedEventIds: r.linkedEventIds,
    prerequisiteIds: r.prerequisiteIds,
    children,
    records: records
      .map((rec): SkillRecordDTO => ({
        id: rec.id,
        changeType: rec.changeType,
        amount: rec.amount,
        note: rec.note,
        recordedAt: rec.recordedAt,
      }))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)),
    createdAt: r.createdAt,
  };
}

export async function getSkillBoard() {
  const [skills, records, quests, events] = await Promise.all([
    db.skills.list(),
    db.skillRecords.list(),
    db.quests.list(),
    db.events.list(),
  ]);
  const recordsBySkill = new Map<string, SkillRecordRecord[]>();
  for (const rec of records) {
    const list = recordsBySkill.get(rec.skillId) ?? [];
    list.push(rec);
    recordsBySkill.set(rec.skillId, list);
  }
  const byParent = new Map<string, SkillRecord[]>();
  for (const s of skills) {
    const key = s.parentSkillId ?? "__root__";
    const list = byParent.get(key) ?? [];
    list.push(s);
    byParent.set(key, list);
  }
  function toDto(row: SkillRecord): SkillDTO {
    const children = (byParent.get(row.id) ?? []).map(toDto);
    return recordToSkillDto(row, recordsBySkill.get(row.id) ?? [], children);
  }
  const roots = (byParent.get("__root__") ?? []).map(toDto);
  const categorySet = new Set<string>();
  for (const s of skills) if (s.category) categorySet.add(s.category);

  return {
    skills: roots,
    quests: quests.map((q) => ({ id: q.id, title: q.title, status: q.status })),
    events: events.map((e) => ({ id: e.id, title: e.title, occurredAt: e.occurredAt })),
    categories: Array.from(categorySet).sort(),
  };
}

export async function createSkill(input: SkillFormInput): Promise<string> {
  const record: SkillRecord = {
    id: uid(),
    name: input.name.trim(),
    category: input.category.trim() || null,
    description: input.description.trim() || null,
    level: 1,
    xp: 0,
    mastery: "novice",
    state: input.state,
    parentSkillId: input.parentSkillId,
    learningGoal: input.learningGoal.trim() || null,
    unlockCondition: input.unlockCondition.trim() || null,
    linkedQuestIds: input.linkedQuestIds,
    linkedEventIds: input.linkedEventIds,
    prerequisiteIds: input.prerequisiteIds,
    createdAt: now(),
  };
  await db.skills.put(record);
  return record.id;
}

export async function updateSkill(skillId: string, input: SkillFormInput): Promise<void> {
  const existing = await db.skills.get(skillId);
  if (!existing) throw new Error("技能不存在或无权修改。");
  await db.skills.put({
    ...existing,
    name: input.name.trim(),
    category: input.category.trim() || null,
    description: input.description.trim() || null,
    state: input.state,
    parentSkillId: input.parentSkillId,
    learningGoal: input.learningGoal.trim() || null,
    unlockCondition: input.unlockCondition.trim() || null,
    linkedQuestIds: input.linkedQuestIds,
    linkedEventIds: input.linkedEventIds,
    prerequisiteIds: input.prerequisiteIds,
  });
}

export async function removeSkill(skillId: string): Promise<void> {
  const all = await db.skills.list();
  const toRemove = new Set<string>([skillId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const s of all) {
      if (s.parentSkillId && toRemove.has(s.parentSkillId) && !toRemove.has(s.id)) {
        toRemove.add(s.id);
        changed = true;
      }
    }
  }
  for (const id of toRemove) await db.skills.remove(id);
  const records = await db.skillRecords.list();
  for (const rec of records) {
    if (toRemove.has(rec.skillId)) await db.skillRecords.remove(rec.id);
  }
}

// —— 成就（ACHIEVEMENTS） ——

async function unlockEligibleAchievements(): Promise<string[]> {
  const [quests, goals, skills, existing] = await Promise.all([
    db.quests.list(),
    db.goals.list(),
    db.skills.list(),
    db.achievements.list(),
  ]);
  const doneCount = quests.filter((q) => q.status === "done").length;
  const existingCodes = new Set(existing.map((a) => a.code).filter(Boolean));

  const rules = [
    { code: "first_quest", met: doneCount >= 1 },
    { code: "five_quests", met: doneCount >= 5 },
    { code: "ten_quests", met: doneCount >= 10 },
    { code: "first_goal", met: goals.length >= 1 },
    { code: "first_skill", met: skills.length >= 1 },
  ];

  const newly: string[] = [];
  for (const rule of rules) {
    if (!rule.met || existingCodes.has(rule.code)) continue;
    const preset = PRESET_ACHIEVEMENTS.find((p) => p.code === rule.code);
    if (!preset) continue;
    await db.achievements.put({
      id: uid(),
      code: preset.code,
      title: preset.title,
      description: preset.description,
      icon: preset.icon,
      imageUrl: null,
      tier: preset.tier,
      rarity: preset.rarity,
      isCustom: false,
      isHidden: false,
      isFavorite: false,
      unlockedAt: now(),
      sourceType: "rule",
      sourceId: preset.code,
      condition: null,
      eventRefId: null,
      linkedEventIds: [],
      createdAt: now(),
    });
    newly.push(preset.code);
  }
  return newly;
}

function recordToAchievementDto(r: AchievementRecord, eventMap: Map<string, string>): AchievementDTO {
  const linkedEventTitles = r.linkedEventIds.map((id) => eventMap.get(id) ?? "").filter(Boolean);
  const tier = asTier(r.tier);
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    description: r.description,
    icon: r.icon,
    imageUrl: r.imageUrl,
    tier,
    rarity: asRarity(r.rarity, tier),
    isCustom: r.isCustom,
    isHidden: r.isHidden ?? false,
    isFavorite: r.isFavorite ?? false,
    unlockedAt: r.unlockedAt,
    sourceType: r.sourceType,
    sourceId: r.sourceId,
    condition: r.condition ?? null,
    eventRefId: r.eventRefId ?? null,
    linkedEventIds: r.linkedEventIds,
    linkedEventTitles,
  };
}

export async function getAchievementBoard() {
  const [rows, events] = await Promise.all([db.achievements.list(), db.events.list()]);
  const eventMap = new Map(events.map((e) => [e.id, e.title]));
  const unlockedByCode = new Map(rows.filter((r) => r.code).map((r) => [r.code as string, r]));

  const dtos: AchievementDTO[] = [];
  for (const preset of PRESET_ACHIEVEMENTS) {
    const row = unlockedByCode.get(preset.code);
    if (row) {
      dtos.push(recordToAchievementDto(row, eventMap));
    } else {
      dtos.push({
        id: `preset-${preset.code}`,
        code: preset.code,
        title: preset.title,
        description: preset.description,
        icon: preset.icon,
        imageUrl: null,
        tier: preset.tier,
        rarity: preset.rarity,
        isCustom: false,
        isHidden: false,
        isFavorite: false,
        unlockedAt: null,
        sourceType: "preset",
        sourceId: preset.code,
        condition: { label: preset.conditionLabel },
        eventRefId: null,
        linkedEventIds: [],
        linkedEventTitles: [],
      });
    }
  }
  for (const row of rows.filter((r) => r.isCustom)) {
    dtos.push(recordToAchievementDto(row, eventMap));
  }

  return {
    achievements: dtos,
    events: events.map((e) => ({ id: e.id, title: e.title })),
  };
}

export async function createCustomAchievement(input: CustomAchievementInput): Promise<string> {
  const title = input.title.trim();
  if (!title) throw new Error("成就名称不能为空。");

  // 关联事件必须来自本地已有记录（本地归属口径：存在即本人）。
  if (input.eventRefId) {
    const events = await db.events.list();
    if (!events.some((e) => e.id === input.eventRefId)) {
      throw new Error("关联事件不存在。");
    }
  }

  const record: AchievementRecord = {
    id: uid(),
    code: `custom-${uid()}`,
    title,
    description: input.description.trim() || null,
    icon: "medal",
    imageUrl: input.imageUrl.trim() || null,
    tier: RARITY_TO_TIER[input.rarity],
    rarity: input.rarity,
    isCustom: true,
    isHidden: input.isHidden,
    isFavorite: false,
    unlockedAt: now(),
    sourceType: "custom",
    sourceId: null,
    condition: null,
    eventRefId: input.eventRefId,
    linkedEventIds: input.linkedEventIds,
    createdAt: now(),
  };
  await db.achievements.put(record);
  return record.id;
}

/** 收藏 / 取消收藏成就（本地归属口径：记录存在即可操作）。 */
export async function toggleFavoriteAchievement(achievementId: string): Promise<boolean> {
  const existing = await db.achievements.get(achievementId);
  if (!existing) throw new Error("成就不存在或无权操作。");
  const next: AchievementRecord = { ...existing, isFavorite: !(existing.isFavorite ?? false) };
  await db.achievements.put(next);
  return next.isFavorite;
}

// —— 攻略（GUIDES） ——

function recordToGuideDto(r: GuideRecord): GuideDTO {
  return {
    id: r.id,
    title: r.title,
    scenario: r.scenario,
    coreContent: (r.coreContent as GuideDTO["coreContent"]) ?? null,
    steps: (r.steps as GuideDTO["steps"]) ?? null,
    pitfalls: r.pitfalls,
    summary: r.summary,
    resources: r.resources,
    category: r.category as GuideDTO["category"],
    tags: r.tags,
    coverUrl: r.coverUrl,
    publishStatus: r.publishStatus as GuideDTO["publishStatus"],
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    relations: r.relations as GuideDTO["relations"],
    attachments: r.attachments,
  };
}

function splitCsv(value: string): string[] {
  return value
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function getGuideBoard() {
  const [guides, goals, skills, quests, achievements, events] = await Promise.all([
    db.guides.list(),
    db.goals.list(),
    db.skills.list(),
    db.quests.list(),
    db.achievements.list(),
    db.events.list(),
  ]);
  return {
    guides: guides.map(recordToGuideDto),
    goals: goals.map((g) => ({ id: g.id, title: g.title })),
    skills: skills.map((s) => ({ id: s.id, title: s.name })),
    quests: quests.map((q) => ({ id: q.id, title: q.title })),
    achievements: achievements.map((a) => ({ id: a.id, title: a.title })),
    events: events.map((e) => ({ id: e.id, title: e.title })),
  };
}

export async function createGuide(input: GuideFormInput): Promise<string> {
  const record: GuideRecord = {
    id: uid(),
    title: input.title.trim(),
    scenario: input.scenario.trim() || null,
    coreContent: input.coreContent,
    steps: input.steps,
    pitfalls: input.pitfalls.trim() || null,
    summary: input.summary.trim() || null,
    resources: splitCsv(input.resources),
    category: input.category,
    tags: splitCsv(input.tags),
    coverUrl: input.coverUrl.trim() || null,
    publishStatus: input.publishStatus,
    relations: [],
    attachments: [],
    createdAt: now(),
    updatedAt: now(),
  };
  await db.guides.put(record);
  return record.id;
}

export async function updateGuide(guideId: string, input: GuideFormInput): Promise<void> {
  const existing = await db.guides.get(guideId);
  if (!existing) throw new Error("攻略不存在或无权修改。");
  await db.guides.put({
    ...existing,
    title: input.title.trim(),
    scenario: input.scenario.trim() || null,
    coreContent: input.coreContent,
    steps: input.steps,
    pitfalls: input.pitfalls.trim() || null,
    summary: input.summary.trim() || null,
    resources: splitCsv(input.resources),
    category: input.category,
    tags: splitCsv(input.tags),
    coverUrl: input.coverUrl.trim() || null,
    publishStatus: input.publishStatus,
    updatedAt: now(),
  });
}

export async function removeGuide(guideId: string): Promise<void> {
  await db.guides.remove(guideId);
}

// —— 存档（ARCHIVE） ——

function recordToEventDto(r: ArchiveEventRecord): ArchiveEventDTO {
  return {
    id: r.id,
    title: r.title,
    entryType: r.entryType as ArchiveEventDTO["entryType"],
    reflection: r.reflection,
    mood: r.mood,
    occurredAt: r.occurredAt,
    tags: r.tags,
    attachments: r.attachments,
    relations: r.relations as ArchiveEventDTO["relations"],
  };
}

export async function getArchiveBoard() {
  const [events, goals, skills, quests, achievements] = await Promise.all([
    db.events.list(),
    db.goals.list(),
    db.skills.list(),
    db.quests.list(),
    db.achievements.list(),
  ]);
  return {
    events: events.map(recordToEventDto).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    goals: goals.map((g) => ({ id: g.id, title: g.title })),
    skills: skills.map((s) => ({ id: s.id, title: s.name })),
    quests: quests.map((q) => ({ id: q.id, title: q.title })),
    achievements: achievements.map((a) => ({ id: a.id, title: a.title })),
    eventOptions: events.map((e) => ({ id: e.id, title: e.title })),
  };
}

export async function createEvent(input: EventFormInput): Promise<string> {
  const record: ArchiveEventRecord = {
    id: uid(),
    title: input.title.trim(),
    entryType: input.entryType,
    reflection: input.reflection.trim() || null,
    mood: input.mood.trim() || null,
    occurredAt: input.occurredAt,
    tags: splitCsv(input.tags),
    attachments: input.imagePaths.map((url) => ({ id: uid(), url, caption: null })).slice(0, 6),
    relations: [],
    createdAt: now(),
  };
  await db.events.put(record);
  return record.id;
}

export async function updateEvent(eventId: string, input: EventFormInput): Promise<void> {
  const existing = await db.events.get(eventId);
  if (!existing) throw new Error("存档不存在或无权修改。");
  await db.events.put({
    ...existing,
    title: input.title.trim(),
    entryType: input.entryType,
    reflection: input.reflection.trim() || null,
    mood: input.mood.trim() || null,
    occurredAt: input.occurredAt,
    tags: splitCsv(input.tags),
    attachments: input.imagePaths.map((url) => ({ id: uid(), url, caption: null })).slice(0, 6),
  });
}

export async function removeEvent(eventId: string): Promise<void> {
  await db.events.remove(eventId);
}

// —— 洞察（INSIGHTS） ——

function monthKey(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${mm}`;
}

function lastSixMonths(): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  const nowDate = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
    out.push({ key: monthKey(d), label: `${d.getMonth() + 1}月` });
  }
  return out;
}

export async function getInsightsBoard(): Promise<InsightsBoardDTO> {
  const [profile, goals, skills, achievements, quests, events, txs, records] = await Promise.all([
    getProfile(),
    db.goals.list(),
    db.skills.list(),
    db.achievements.list(),
    db.quests.list(),
    db.events.list(),
    db.xp.list(),
    db.skillRecords.list(),
  ]);

  const goalsActive = goals.filter((g) => g.status === "active").length;
  const goalsAchieved = goals.filter((g) => g.status === "achieved").length;
  const goalsArchived = goals.filter((g) => g.status === "archived").length;

  const stateDistribution = (["exploring", "learning", "mastered", "locked"] as const).map((state) => ({
    key: state,
    label: state,
    count: skills.filter((s) => s.state === state).length,
  }));

  const questDone = quests.filter((q) => q.status === "done").length;
  const questOpen = quests.filter((q) => q.status === "open" || q.status === "in_progress").length;
  const questAbandoned = quests.filter((q) => q.status === "abandoned").length;

  const months = lastSixMonths();
  const xpByMonth = new Map<string, number>();
  const eventsByMonth = new Map<string, number>();
  for (const tx of txs) {
    const key = tx.createdAt ? monthKey(new Date(tx.createdAt)) : "";
    xpByMonth.set(key, (xpByMonth.get(key) ?? 0) + tx.xpDelta);
  }
  for (const ev of events) {
    const key = ev.occurredAt ? monthKey(new Date(ev.occurredAt)) : "";
    eventsByMonth.set(key, (eventsByMonth.get(key) ?? 0) + 1);
  }
  const xpTrend: MonthPoint[] = months.map((m) => ({
    key: m.key,
    label: m.label,
    xp: xpByMonth.get(m.key) ?? 0,
    events: eventsByMonth.get(m.key) ?? 0,
  }));

  const gainByMonth = new Map<string, number>();
  for (const r of records) {
    const key = r.recordedAt ? monthKey(new Date(r.recordedAt)) : "";
    const amount = (r.changeType === "gain" ? 1 : r.changeType === "reset" ? -1 : 0) * r.amount;
    gainByMonth.set(key, (gainByMonth.get(key) ?? 0) + amount);
  }
  const skillGrowth: SkillGrowthPoint[] = months.map((m) => ({
    key: m.key,
    label: m.label,
    gain: Math.max(0, gainByMonth.get(m.key) ?? 0),
  }));

  const nowDate = new Date();
  const currentMonth = monthKey(nowDate);
  const currentYear = String(nowDate.getFullYear());

  const questsDoneIn = (predicate: (iso: string) => boolean) =>
    quests.filter((q) => q.status === "done" && q.completedAt && predicate(q.completedAt)).length;
  const eventsIn = (predicate: (iso: string) => boolean) =>
    events.filter((e) => e.occurredAt && predicate(e.occurredAt)).length;
  const xpIn = (predicate: (iso: string) => boolean) =>
    txs.filter((t) => t.createdAt && predicate(t.createdAt)).reduce((sum, t) => sum + t.xpDelta, 0);

  const monthlyReview = {
    period: currentMonth,
    xp: xpIn((iso) => monthKey(new Date(iso)) === currentMonth),
    questsDone: questsDoneIn((iso) => monthKey(new Date(iso)) === currentMonth),
    events: eventsIn((iso) => monthKey(new Date(iso)) === currentMonth),
    goalsAchieved: 0,
  };
  const yearlyReview = {
    period: currentYear,
    xp: xpIn((iso) => String(new Date(iso).getFullYear()) === currentYear),
    questsDone: questsDoneIn((iso) => String(new Date(iso).getFullYear()) === currentYear),
    events: eventsIn((iso) => String(new Date(iso).getFullYear()) === currentYear),
    goalsAchieved,
  };

  const hasAnyData = goals.length > 0 || skills.length > 0 || quests.length > 0 || events.length > 0 || txs.length > 0;

  return {
    stats: {
      totalXp: profile.personaXp,
      level: profile.personaLevel,
      goalsActive,
      goalsAchieved,
      goalsArchived,
      skillCount: skills.length,
      skillStateDistribution: stateDistribution,
      achievementCount: achievements.length,
      questTotal: quests.length,
      questDone,
      questOpen,
      questAbandoned,
      eventCount: events.length,
    },
    xpTrend,
    skillGrowth,
    goalBreakdown: { active: goalsActive, achieved: goalsAchieved, archived: goalsArchived, total: goals.length },
    monthlyReview,
    yearlyReview,
    hasAnyData,
  };
}

// —— 控制台（HOME） ——

export interface HomeStatSummary {
  key: StatKey;
  label: string;
  en: string;
  value: number;
}

export interface HomeBoardDTO {
  profile: ProfileRecord;
  activeQuests: QuestRecord[];
  recentTxs: XPTransactionRecord[];
  stats: { goals: number; skills: number; achievements: number; events: number };
  goldBalance: number;
  walletSummary: CurrencySummary[];
  statSummary: HomeStatSummary[];
}

export async function getHomeBoard(): Promise<HomeBoardDTO> {
  const [profile, quests, goals, skills, achievements, events, txs, wallet, accounts, assets, liabilities, statBoard] =
    await Promise.all([
      getProfile(),
      db.quests.list(),
      db.goals.list(),
      db.skills.list(),
      db.achievements.list(),
      db.events.list(),
      db.xp.list(),
      getGameWallet(),
      db.financeAccounts.list(),
      db.financeAssets.list(),
      db.financeLiabilities.list(),
      getStatBoard(),
    ]);
  const activeQuests = quests
    .filter((q) => q.status === "open" || q.status === "in_progress")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const recentTxs = txs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
  const walletSummary = summarizeByCurrency(
    accounts.filter((a) => a.status === "active"),
    assets.filter((a) => a.status === "active"),
    liabilities.filter((l) => l.status === "active"),
  );
  return {
    profile,
    activeQuests,
    recentTxs,
    stats: { goals: goals.length, skills: skills.length, achievements: achievements.length, events: events.length },
    goldBalance: wallet.balance,
    walletSummary,
    statSummary: statBoard.stats.map((s) => ({ key: s.key, label: s.label, en: s.en, value: s.value })),
  };
}

// —— 设置 / AI 配置 ——

export interface AppSettings {
  aiBaseUrl: string;
  aiModel: string;
  aiApiKey: string;
}

const SETTINGS_ID = "local";

export async function getSettings(): Promise<AppSettings> {
  const row = await db.settings.get(SETTINGS_ID);
  return {
    aiBaseUrl: row?.aiBaseUrl ?? "",
    aiModel: row?.aiModel ?? "",
    aiApiKey: row?.aiApiKey ?? "",
  };
}

export async function saveSettings(input: AppSettings): Promise<void> {
  const record: SettingsRecord = { id: SETTINGS_ID, ...input, updatedAt: now() };
  await db.settings.put(record);
}

// —— AI 调用留痕 ——

export async function recordAiCall(input: {
  purpose: string;
  provider: string | null;
  model: string | null;
  tokensUsed: number;
  status: string;
  detail: string | null;
}): Promise<void> {
  await db.aiRecords.put({ id: uid(), ...input, createdAt: now() });
}

// —— 引导（ONBOARDING） ——

const ONBOARDING_SESSION_ID = "local-session";

interface OnboardingSessionPayload {
  answers: AnswerMap;
  step: number;
  draft: OnboardingDraft | null;
}

export async function getOnboardingProgress(): Promise<{
  answers: AnswerMap;
  step: number;
  completed: boolean;
}> {
  const profile = await getProfile();
  if (profile.onboardingCompleted) return { answers: {}, step: 0, completed: true };
  const row = await db.onboarding.get(ONBOARDING_SESSION_ID);
  const payload = (row?.payload ?? null) as OnboardingSessionPayload | null;
  return {
    answers: payload?.answers ?? {},
    step: payload?.step ?? 0,
    completed: false,
  };
}

export async function saveOnboardingProgress(
  answers: AnswerMap,
  step: number,
  draft: OnboardingDraft | null = null,
): Promise<void> {
  await db.onboarding.put({
    id: ONBOARDING_SESSION_ID,
    kind: "session",
    payload: { answers, step, draft },
    updatedAt: now(),
  });
}

export function generateOnboardingDraft(answers: AnswerMap): OnboardingDraft {
  return generateDraft(answers);
}

const HORIZON_TO_TIER: Record<"short" | "medium" | "long", string> = {
  long: "long_term",
  medium: "milestone",
  short: "action",
};

/** 确认初始化：把预览态的档案、画像、技能与目标建议正式写入本地。 */
export async function confirmOnboarding(
  draft: OnboardingDraft,
  answers: AnswerMap,
): Promise<{ ok: boolean; error?: string }> {
  const profile = await getProfile();
  if (profile.onboardingCompleted) {
    return { ok: false, error: "已完成人生初始化，避免重复创建初始档案。" };
  }

  const gender = typeof answers.gender === "string" ? answers.gender : null;
  const interests = Array.isArray(answers.interests) ? answers.interests : [];

  await db.profiles.put({
    ...profile,
    displayName: draft.profile.displayName.trim() || "冒险者",
    personaTitle: draft.profile.personaTitle || null,
    values: draft.profile.values,
    bio: draft.profile.bio || null,
    lifeVision: draft.profile.lifeVision || null,
    location: draft.profile.location || null,
    occupation: draft.profile.occupation || null,
    gender,
    interests,
    traits: draft.behavior as unknown,
    onboardingCompleted: true,
    updatedAt: now(),
  });

  for (const skill of draft.skillSuggestions) {
    await db.skills.put({
      id: uid(),
      name: skill.name.trim(),
      category: skill.category || null,
      description: skill.description || null,
      level: 1,
      xp: 0,
      mastery: "novice",
      state: "exploring",
      parentSkillId: null,
      learningGoal: null,
      unlockCondition: null,
      linkedQuestIds: [],
      linkedEventIds: [],
      prerequisiteIds: [],
      createdAt: now(),
    });
  }

  for (const goal of draft.goalSuggestions) {
    await db.goals.put({
      id: uid(),
      tier: HORIZON_TO_TIER[goal.horizon],
      title: goal.title.trim(),
      description: goal.description || null,
      parentGoalId: null,
      startDate: null,
      targetDate: null,
      priority: 3,
      status: "active",
      successCriteria: null,
      manualProgress: 0,
      linkedQuestIds: [],
      linkedSkillIds: [],
      createdAt: now(),
    });
  }

  // 初始目标 / 技能就位后，触发一次规则成就检查。
  await unlockEligibleAchievements();
  await db.onboarding.remove(ONBOARDING_SESSION_ID);
  return { ok: true };
}

/** 放弃当前进行中的引导草稿；已落库的档案不被删除。 */
export async function resetOnboarding(): Promise<void> {
  await db.onboarding.remove(ONBOARDING_SESSION_ID);
}

/** 跳过引导：不生成初始技能 / 目标，以默认档案直接进入应用。 */
export async function skipOnboarding(): Promise<{ ok: boolean; error?: string }> {
  const profile = await getProfile();
  await db.profiles.put({
    ...profile,
    onboardingCompleted: true,
    updatedAt: now(),
  });
  await db.onboarding.remove(ONBOARDING_SESSION_ID);
  return { ok: true };
}

// —— Phase 03 · 现实钱包（WALLET，现实货币口径） ——

/** 依据期初余额与全部流水，重算各账户当前余额（联动推导，不手工录入余额）。 */
async function recomputeAllBalances(): Promise<void> {
  const accounts = await db.financeAccounts.list();
  const txs = (await db.financeTransactions.list()).map((t) => ({
    type: t.type,
    accountId: t.accountId,
    targetAccountId: t.targetAccountId,
    amount: t.amount,
  }));
  for (const a of accounts) {
    const opening = typeof a.openingBalance === "number" ? a.openingBalance : a.balance;
    const balance = accountBalance(opening, txs, a.id);
    await db.financeAccounts.put({ ...a, openingBalance: opening, balance });
  }
}

export async function listFinanceAccounts(): Promise<FinanceAccountRecord[]> {
  return db.financeAccounts.list();
}

export async function createAccount(input: AccountFormInput): Promise<string> {
  const opening = round2(Number(input.openingBalance) || 0);
  const record: FinanceAccountRecord = {
    id: uid(),
    name: input.name.trim(),
    type: input.type,
    currency: input.currency,
    openingBalance: opening,
    balance: opening,
    institution: input.institution.trim() || null,
    note: input.note.trim() || null,
    status: "active",
    createdAt: now(),
    updatedAt: now(),
  };
  await db.financeAccounts.put(record);
  return record.id;
}

export async function updateAccount(id: string, input: AccountFormInput): Promise<void> {
  const existing = await db.financeAccounts.get(id);
  if (!existing) throw new Error("账户不存在或无权修改。");
  const opening = round2(Number(input.openingBalance) || 0);
  await db.financeAccounts.put({
    ...existing,
    name: input.name.trim(),
    type: input.type,
    currency: input.currency,
    openingBalance: opening,
    institution: input.institution.trim() || null,
    note: input.note.trim() || null,
    updatedAt: now(),
  });
  await recomputeAllBalances();
}

export async function removeAccount(id: string): Promise<void> {
  // 对齐云端 FK on delete set null：保留历史流水，仅解绑账户（转出/转入两侧）。
  const linked = await db.financeTransactions.list();
  for (const tx of linked) {
    if (tx.accountId === id || tx.targetAccountId === id) {
      await db.financeTransactions.put({
        ...tx,
        accountId: tx.accountId === id ? null : tx.accountId,
        targetAccountId: tx.targetAccountId === id ? null : tx.targetAccountId,
      });
    }
  }
  await db.financeAccounts.remove(id);
  await recomputeAllBalances();
}

export async function listTransactions(): Promise<FinanceTransactionRecord[]> {
  return db.financeTransactions.list();
}

export async function createTransaction(input: TransactionFormInput): Promise<string> {
  const record: FinanceTransactionRecord = {
    id: uid(),
    accountId: input.accountId,
    targetAccountId: input.type === "transfer" ? input.targetAccountId : null,
    type: input.type,
    category: input.category.trim() || null,
    amount: round2(Number(input.amount) || 0),
    currency: input.currency,
    counterparty: input.counterparty.trim() || null,
    note: input.note.trim() || null,
    occurredAt: input.occurredAt,
    createdAt: now(),
  };
  await db.financeTransactions.put(record);
  await recomputeAllBalances();
  return record.id;
}

export async function updateTransaction(id: string, input: TransactionFormInput): Promise<void> {
  const existing = await db.financeTransactions.get(id);
  if (!existing) throw new Error("记录不存在或无权修改。");
  await db.financeTransactions.put({
    ...existing,
    accountId: input.accountId,
    targetAccountId: input.type === "transfer" ? input.targetAccountId : null,
    type: input.type,
    category: input.category.trim() || null,
    amount: round2(Number(input.amount) || 0),
    currency: input.currency,
    counterparty: input.counterparty.trim() || null,
    note: input.note.trim() || null,
    occurredAt: input.occurredAt,
  });
  await recomputeAllBalances();
}

export async function removeTransaction(id: string): Promise<void> {
  await db.financeTransactions.remove(id);
  await recomputeAllBalances();
}

export async function listFinanceAssets(): Promise<FinanceAssetRecord[]> {
  return db.financeAssets.list();
}

export async function createAsset(input: AssetFormInput): Promise<string> {
  const record: FinanceAssetRecord = {
    id: uid(),
    name: input.name.trim(),
    category: input.category,
    amount: round2(Number(input.amount) || 0),
    currency: input.currency,
    valuationDate: input.valuationDate,
    sourceAccountId: input.sourceAccountId,
    note: input.note.trim() || null,
    status: "active",
    createdAt: now(),
    updatedAt: now(),
  };
  await db.financeAssets.put(record);
  return record.id;
}

export async function updateAsset(id: string, input: AssetFormInput): Promise<void> {
  const existing = await db.financeAssets.get(id);
  if (!existing) throw new Error("资产不存在或无权修改。");
  await db.financeAssets.put({
    ...existing,
    name: input.name.trim(),
    category: input.category,
    amount: round2(Number(input.amount) || 0),
    currency: input.currency,
    valuationDate: input.valuationDate,
    sourceAccountId: input.sourceAccountId,
    note: input.note.trim() || null,
    updatedAt: now(),
  });
}

export async function removeAsset(id: string): Promise<void> {
  await db.financeAssets.remove(id);
}

export async function listLiabilities(): Promise<FinanceLiabilityRecord[]> {
  return db.financeLiabilities.list();
}

export async function createLiability(input: LiabilityFormInput): Promise<string> {
  const record: FinanceLiabilityRecord = {
    id: uid(),
    name: input.name.trim(),
    category: input.category,
    amount: round2(Number(input.amount) || 0),
    currency: input.currency,
    dueDate: input.dueDate,
    note: input.note.trim() || null,
    status: "active",
    createdAt: now(),
    updatedAt: now(),
  };
  await db.financeLiabilities.put(record);
  return record.id;
}

export async function updateLiability(id: string, input: LiabilityFormInput): Promise<void> {
  const existing = await db.financeLiabilities.get(id);
  if (!existing) throw new Error("负债不存在或无权修改。");
  await db.financeLiabilities.put({
    ...existing,
    name: input.name.trim(),
    category: input.category,
    amount: round2(Number(input.amount) || 0),
    currency: input.currency,
    dueDate: input.dueDate,
    note: input.note.trim() || null,
    updatedAt: now(),
  });
}

export async function removeLiability(id: string): Promise<void> {
  await db.financeLiabilities.remove(id);
}

export interface WalletBoardDTO {
  accounts: FinanceAccountRecord[];
  transactions: FinanceTransactionRecord[];
  assets: FinanceAssetRecord[];
  liabilities: FinanceLiabilityRecord[];
  summary: CurrencySummary[];
  monthly: Record<string, FinanceMonthPoint[]>;
}

export async function getWalletBoard(): Promise<WalletBoardDTO> {
  const [accounts, transactions, assets, liabilities] = await Promise.all([
    db.financeAccounts.list(),
    db.financeTransactions.list(),
    db.financeAssets.list(),
    db.financeLiabilities.list(),
  ]);
  const activeAccounts = accounts.filter((a) => a.status === "active");
  const activeAssets = assets.filter((a) => a.status === "active");
  const activeLiabilities = liabilities.filter((l) => l.status === "active");
  const summary = summarizeByCurrency(activeAccounts, activeAssets, activeLiabilities);
  const monthly = monthlySummary(
    transactions
      .filter((t) => t.type !== "transfer")
      .map((t) => ({ type: t.type, amount: t.amount, currency: t.currency, occurredAt: t.occurredAt })),
  );
  return { accounts, transactions, assets, liabilities, summary, monthly };
}

// —— Phase 03 · 背包（INVENTORY） ——

export async function listInventory(): Promise<InventoryItemRecord[]> {
  return db.inventoryItems.list();
}

/** 槽位占用校验：已转出/退役物品不占槽；同一具名槽位不可被两件持有中物品占用。 */
async function assertSlotFree(slot: InventorySlot, excludeId?: string): Promise<void> {
  if (slot === "none") return;
  const all = await db.inventoryItems.list();
  const conflict = all.find(
    (i) => i.id !== excludeId && i.slot === slot && (i.status === "owned" || i.status === "equipped"),
  );
  if (conflict) throw new Error(`该槽位已被「${conflict.name}」占用，请先替换或更换槽位。`);
}

export async function createInventoryItem(input: InventoryFormInput): Promise<string> {
  await assertSlotFree(input.slot);
  const record: InventoryItemRecord = {
    id: uid(),
    name: input.name.trim(),
    category: input.category,
    quality: input.quality,
    imageUrl: input.imageUrl,
    purchasePrice: input.purchasePrice == null ? null : round2(input.purchasePrice),
    currentValue: input.currentValue == null ? null : round2(input.currentValue),
    purchaseDate: input.purchaseDate,
    warrantyExpires: input.warrantyExpires,
    subscriptionExpires: input.subscriptionExpires,
    slot: input.slot,
    status: input.status,
    note: input.note.trim() || null,
    createdAt: now(),
    updatedAt: now(),
  };
  await db.inventoryItems.put(record);
  return record.id;
}

export async function updateInventoryItem(id: string, input: InventoryFormInput): Promise<void> {
  const existing = await db.inventoryItems.get(id);
  if (!existing) throw new Error("物品不存在或无权修改。");
  await assertSlotFree(input.slot, id);
  await db.inventoryItems.put({
    ...existing,
    name: input.name.trim(),
    category: input.category,
    quality: input.quality,
    imageUrl: input.imageUrl,
    purchasePrice: input.purchasePrice == null ? null : round2(input.purchasePrice),
    currentValue: input.currentValue == null ? null : round2(input.currentValue),
    purchaseDate: input.purchaseDate,
    warrantyExpires: input.warrantyExpires,
    subscriptionExpires: input.subscriptionExpires,
    slot: input.slot,
    status: input.status,
    note: input.note.trim() || null,
    updatedAt: now(),
  });
}

export async function removeInventoryItem(id: string): Promise<void> {
  await db.inventoryItems.remove(id);
}

export async function listSubscriptions(): Promise<SubscriptionRecord[]> {
  return db.subscriptions.list();
}

export async function createSubscription(input: SubscriptionFormInput): Promise<string> {
  const record: SubscriptionRecord = {
    id: uid(),
    serviceName: input.serviceName.trim(),
    category: input.category,
    startDate: input.startDate,
    expiryDate: input.expiryDate,
    period: input.period,
    amount: round2(Number(input.amount) || 0),
    currency: input.currency,
    autoRenew: input.autoRenew,
    remindAt: input.remindAt,
    note: input.note.trim() || null,
    status: "active",
    createdAt: now(),
    updatedAt: now(),
  };
  await db.subscriptions.put(record);
  return record.id;
}

export async function updateSubscription(id: string, input: SubscriptionFormInput): Promise<void> {
  const existing = await db.subscriptions.get(id);
  if (!existing) throw new Error("订阅不存在或无权修改。");
  await db.subscriptions.put({
    ...existing,
    serviceName: input.serviceName.trim(),
    category: input.category,
    startDate: input.startDate,
    expiryDate: input.expiryDate,
    period: input.period,
    amount: round2(Number(input.amount) || 0),
    currency: input.currency,
    autoRenew: input.autoRenew,
    remindAt: input.remindAt,
    note: input.note.trim() || null,
    updatedAt: now(),
  });
}

export async function removeSubscription(id: string): Promise<void> {
  await db.subscriptions.remove(id);
}

// —— Phase 03 · 游戏金币钱包（SHOP 兑换口径，与现实财务分离） ——

async function getGameWallet(): Promise<GameWalletRecord> {
  const existing = await db.gameWallets.get("local");
  if (existing) return existing;
  const created: GameWalletRecord = { id: "local", balance: 0, totalEarned: 0, totalSpent: 0, updatedAt: now() };
  await db.gameWallets.put(created);
  return created;
}

export async function getGoldBalance(): Promise<number> {
  const wallet = await getGameWallet();
  return wallet.balance;
}

/** 本地金币记账（内部使用；页面不直接改余额）。 */
async function applyGoldLocal(
  wallet: GameWalletRecord,
  amount: number,
  transactionType: GoldTransactionRecord["transactionType"],
  sourceType: string,
  sourceId: string | null,
  description: string | null,
  idempotencyKey: string,
): Promise<GameWalletRecord> {
  const balanceAfter = wallet.balance + amount;
  if (balanceAfter < 0) throw new Error("INSUFFICIENT_GOLD");
  const next: GameWalletRecord = {
    ...wallet,
    balance: balanceAfter,
    totalEarned: wallet.totalEarned + Math.max(amount, 0),
    totalSpent: wallet.totalSpent + Math.max(-amount, 0),
    updatedAt: now(),
  };
  await db.gameWallets.put(next);
  await db.goldTransactions.put({
    id: uid(),
    amount,
    transactionType,
    sourceType,
    sourceId,
    description,
    balanceAfter,
    idempotencyKey,
    createdAt: now(),
  });
  return next;
}

// —— Phase 03 · 商店（SHOP） ——

export async function listShopItems(): Promise<ShopItemRecord[]> {
  return db.shopItems.list();
}

export async function createShopItem(input: ShopFormInput): Promise<string> {
  const record: ShopItemRecord = {
    id: uid(),
    name: input.name.trim(),
    imageUrl: input.imageUrl,
    description: input.description.trim() || null,
    category: input.category,
    goldPrice: Math.max(0, Math.round(Number(input.goldPrice) || 0)),
    unlockCondition: input.unlockCondition,
    redeemLimit: input.redeemLimit == null ? null : Math.max(1, Math.round(input.redeemLimit)),
    isListed: input.isListed,
    isCustom: input.isCustom,
    status: "active",
    createdAt: now(),
    updatedAt: now(),
  };
  await db.shopItems.put(record);
  return record.id;
}

export async function updateShopItem(id: string, input: ShopFormInput): Promise<void> {
  const existing = await db.shopItems.get(id);
  if (!existing) throw new Error("商品不存在或无权修改。");
  await db.shopItems.put({
    ...existing,
    name: input.name.trim(),
    imageUrl: input.imageUrl,
    description: input.description.trim() || null,
    category: input.category,
    goldPrice: Math.max(0, Math.round(Number(input.goldPrice) || 0)),
    unlockCondition: input.unlockCondition,
    redeemLimit: input.redeemLimit == null ? null : Math.max(1, Math.round(input.redeemLimit)),
    isListed: input.isListed,
    isCustom: input.isCustom,
    updatedAt: now(),
  });
}

export async function removeShopItem(id: string): Promise<void> {
  await db.shopItems.remove(id);
}

export async function listRedemptions(): Promise<RedemptionRecord[]> {
  return db.redemptions.list();
}

export interface ShopBoardDTO {
  items: ShopItemDTO[];
  redemptions: RedemptionDTO[];
  goldBalance: number;
  level: number;
  achievementCodes: string[];
}

export async function getShopBoard(): Promise<ShopBoardDTO> {
  const [items, redemptions, wallet, profile, achievements] = await Promise.all([
    db.shopItems.list(),
    db.redemptions.list(),
    getGameWallet(),
    getProfile(),
    db.achievements.list(),
  ]);
  const countByItem = new Map<string, number>();
  for (const r of redemptions) {
    if (r.status !== "granted") continue;
    countByItem.set(r.shopItemId, (countByItem.get(r.shopItemId) ?? 0) + 1);
  }
  const itemName = new Map(items.map((i) => [i.id, i.name]));
  const dtos: ShopItemDTO[] = items.map((i) => ({
    id: i.id,
    name: i.name,
    imageUrl: i.imageUrl,
    description: i.description,
    category: (i.category as ShopItemDTO["category"]) ?? null,
    goldPrice: i.goldPrice,
    unlockCondition: i.unlockCondition,
    redeemLimit: i.redeemLimit,
    isListed: i.isListed,
    isCustom: i.isCustom,
    status: i.status,
    redeemedCount: countByItem.get(i.id) ?? 0,
    createdAt: i.createdAt,
    updatedAt: i.updatedAt,
  }));
  const redemptionDtos: RedemptionDTO[] = redemptions
    .map((r) => ({
      id: r.id,
      shopItemId: r.shopItemId,
      itemName: itemName.get(r.shopItemId) ?? "未知商品",
      goldSpent: r.goldSpent,
      status: r.status,
      redeemedAt: r.redeemedAt,
    }))
    .sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt));
  const achievementCodes = achievements.map((a) => a.code).filter((c): c is string => Boolean(c));
  return {
    items: dtos,
    redemptions: redemptionDtos,
    goldBalance: wallet.balance,
    level: profile.personaLevel,
    achievementCodes,
  };
}

/**
 * 本地兑换闭环：校验归属（本地单用户）→ 上架 → 解锁条件 → 次数 → 余额，
 * 通过后写兑换记录、扣金币、记金币流水、写本地事件；失败不产生扣款。
 * 注：真正的数据库事务 / 行锁 / 并发安全由云端 RPC redeem_shop_item 保障；
 * 本本地层为单机 IndexedDB 顺序写入，页面不得在调用前自行扣减余额。
 */
export async function redeemShopItem(itemId: string, idempotencyKey: string): Promise<RedeemResult> {
  const key = idempotencyKey.trim();
  if (!key) {
    return { ok: false, alreadyRedeemed: false, redemptionId: null, goldSpent: 0, goldBalance: 0, error: "MISSING_IDEMPOTENCY_KEY" };
  }

  const redemptions = await db.redemptions.list();
  const wallet = await getGameWallet();

  const dup = redemptions.find((r) => r.idempotencyKey === key);
  if (dup) {
    return {
      ok: true,
      alreadyRedeemed: true,
      redemptionId: dup.id,
      goldSpent: dup.goldSpent,
      goldBalance: wallet.balance,
    };
  }

  const item = await db.shopItems.get(itemId);
  if (!item) return redeemFail("ITEM_NOT_FOUND", wallet.balance);
  if (!item.isListed || item.status !== "active") return redeemFail("ITEM_NOT_LISTED", wallet.balance);

  const profile = await getProfile();
  const achievements = await db.achievements.list();
  const codes = achievements.map((a) => a.code).filter((c): c is string => Boolean(c));
  if (!conditionMet(item.unlockCondition, { level: profile.personaLevel, achievementCodes: codes })) {
    return redeemFail("CONDITION_NOT_MET", wallet.balance);
  }

  const granted = redemptions.filter((r) => r.shopItemId === itemId && r.status === "granted");
  if (item.redeemLimit != null && granted.length >= item.redeemLimit) {
    return redeemFail("LIMIT_REACHED", wallet.balance);
  }
  if (wallet.balance < item.goldPrice) {
    return redeemFail("INSUFFICIENT_GOLD", wallet.balance);
  }

  const redemption: RedemptionRecord = {
    id: uid(),
    shopItemId: itemId,
    goldSpent: item.goldPrice,
    status: "granted",
    idempotencyKey: key,
    redeemedAt: now(),
  };
  await db.redemptions.put(redemption);

  const updated = await applyGoldLocal(
    wallet,
    -item.goldPrice,
    "spend",
    "shop",
    itemId,
    item.name,
    `shop:${itemId}:${key}`,
  );

  await db.events.put({
    id: uid(),
    title: `兑换「${item.name}」`,
    entryType: "shop_redemption",
    reflection: null,
    mood: null,
    occurredAt: now(),
    tags: ["shop", "redemption"],
    attachments: [],
    relations: [],
    createdAt: now(),
  });

  return {
    ok: true,
    alreadyRedeemed: false,
    redemptionId: redemption.id,
    goldSpent: item.goldPrice,
    goldBalance: updated.balance,
  };
}

function redeemFail(error: RedeemErrorCode, balance: number): RedeemResult {
  return { ok: false, alreadyRedeemed: false, redemptionId: null, goldSpent: 0, goldBalance: balance, error };
}

// —— Phase 04：六维属性（只由有效成长记录或明确用户记录产生） ——

const STAT_KEYS: StatKey[] = ["int", "str", "vit", "cha", "wis", "cre"];

async function ensureStatRecord(): Promise<PlayerStatRecord> {
  const existing = await db.playerStats.get("local");
  if (existing) return existing;
  const seeded: PlayerStatRecord = {
    id: "local",
    int: 5, str: 5, vit: 5, cha: 5, wis: 5, cre: 5,
    updatedAt: now(),
  };
  await db.playerStats.put(seeded);
  return seeded;
}

function logsToDto(log: PlayerStatLogRecord): StatLogDTO {
  return {
    id: log.id,
    attribute: log.attribute,
    delta: log.delta,
    balanceAfter: log.balanceAfter,
    sourceType: log.sourceType,
    sourceId: log.sourceId,
    note: log.note,
    recordedAt: log.recordedAt,
  };
}

export async function getStatBoard(): Promise<StatBoardDTO> {
  const [stats, logs] = await Promise.all([ensureStatRecord(), db.playerStatLogs.list()]);
  const byAttr = new Map<StatKey, PlayerStatLogRecord[]>();
  for (const log of logs) {
    const list = byAttr.get(log.attribute) ?? [];
    list.push(log);
    byAttr.set(log.attribute, list);
  }
  const statMeta = await import("@/lib/stats/domain").then((m) => m.STAT_META);
  const statsDto: StatDTO[] = statMeta.map((meta) => {
    const attrLogs = (byAttr.get(meta.key) ?? []).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
    return {
      key: meta.key,
      label: meta.label,
      en: meta.en,
      hint: meta.hint,
      value: stats[meta.key],
      logs: attrLogs.map(logsToDto),
    };
  });
  return { stats: statsDto, logs: logs.map(logsToDto).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)) };
}

/** 明确的用户手动记录属性变动；属性不做随机增减。 */
export async function recordStatLog(input: {
  attribute: StatKey;
  delta: number;
  sourceType: StatSourceType;
  sourceId?: string | null;
  note?: string | null;
}): Promise<void> {
  const stats = await ensureStatRecord();
  const nextValue = Math.max(0, Math.min(100, Math.round(stats[input.attribute] + input.delta)));
  const next: PlayerStatRecord = {
    ...stats,
    [input.attribute]: nextValue,
    updatedAt: now(),
  };
  await db.playerStats.put(next);
  await db.playerStatLogs.put({
    id: uid(),
    attribute: input.attribute,
    delta: input.delta,
    balanceAfter: nextValue,
    sourceType: input.sourceType,
    sourceId: input.sourceId ?? null,
    note: input.note ?? null,
    recordedAt: now(),
  });
}

// —— Phase 04：Journey 人生旅程 ——

function isoDay(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return iso.slice(0, 10);
}

export async function listJourneyEntries(): Promise<JourneyEntryRecord[]> {
  const entries = await db.journeyEntries.list();
  return entries.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
}

export async function upsertJourneyEntry(input: {
  entryDate: string;
  mood: JourneyMood | null;
  energy: number | null;
  diary: string | null;
}): Promise<JourneyEntryRecord> {
  const today = new Date().toISOString().slice(0, 10);
  const existing = (await db.journeyEntries.list()).find((e) => e.entryDate === input.entryDate);
  const backfilled = input.entryDate < today;

  if (existing) {
    const next: JourneyEntryRecord = {
      ...existing,
      mood: input.mood,
      energy: input.energy,
      diary: input.diary,
      isBackfilled: existing.isBackfilled || backfilled,
      updatedAt: now(),
    };
    await db.journeyEntries.put(next);
    return next;
  }

  const record: JourneyEntryRecord = {
    id: uid(),
    entryDate: input.entryDate,
    mood: input.mood,
    energy: input.energy,
    diary: input.diary,
    isBackfilled: backfilled,
    recordedAt: now(),
    note: null,
    createdAt: now(),
    updatedAt: now(),
  };
  await db.journeyEntries.put(record);
  return record;
}

/** 某一天的真实记录聚合：旅程条目 + 当天完成任务 + 当天获得金币 + 当天人生事件。 */
export async function getJourneyDaySummary(date: string): Promise<DaySummary> {
  const [entries, quests, goldTx, events] = await Promise.all([
    db.journeyEntries.list(),
    db.quests.list(),
    db.goldTransactions.list(),
    db.events.list(),
  ]);
  const entry = entries.find((e) => e.entryDate === date) ?? null;
  const dayQuests = quests.filter((q) => isoDay(q.completedAt) === date);
  const dayGold = goldTx
    .filter((t) => t.transactionType === "earn" && isoDay(t.createdAt) === date)
    .reduce((s, t) => s + t.amount, 0);
  const eventCount = events.filter((e) => isoDay(e.occurredAt) === date).length;
  return {
    entry,
    questCount: dayQuests.length,
    doneQuestCount: dayQuests.filter((q) => q.status === "done").length,
    goldEarned: dayGold,
    eventCount,
  };
}

export async function getJourneyYearReview(year: number): Promise<YearReview> {
  const entries = await db.journeyEntries.list();
  const { summarizeYear } = await import("@/lib/journey/domain");
  return summarizeYear(entries, year);
}

export { STAT_KEYS };

// =============================================================================
// Phase 05 · 世界地图 / 随机事件 / AI 草稿 / 年度回顾（本地 IndexedDB 闭环）
// =============================================================================

// —— 世界地图 ——

/** 计算七个区域的解锁状态与领域摘要；已解锁区域补记证据到本地库。 */
export async function getWorldBoard(): Promise<{ regions: RegionDTO[]; unlockedCount: number }> {
  const [goals, quests, skills, events, financeTxs, goldTxs] = await Promise.all([
    db.goals.list(),
    db.quests.list(),
    db.skills.list(),
    db.events.list(),
    db.financeTransactions.list(),
    db.goldTransactions.list(),
  ]);

  const learnSkills = skills.filter((s) => skillCategoryMatches(s.category, "学习")).length;
  const createSkills = skills.filter((s) => skillCategoryMatches(s.category, "创造")).length;
  const healthSkills = skills.filter((s) => skillCategoryMatches(s.category, "健康")).length;
  const doneQuests = quests.filter((q) => q.status === "done").length;
  const lifeEvents = events.length;
  const activeGoals = goals.filter((g) => g.status === "active" || g.status === "achieved").length;
  const financeRows = financeTxs.length;
  const goldEarned = goldTxs.filter((g) => g.transactionType === "earn").reduce((sum, g) => sum + g.amount, 0);

  const evaluate = (key: string): { unlocked: boolean; source: RegionUnlockRecord["unlockSource"]; evidence: Record<string, number | boolean> } => {
    switch (key) {
      case "home_base":
        return { unlocked: true, source: "system", evidence: { default: true } };
      case "knowledge_hub":
        return learnSkills >= 1
          ? { unlocked: true, source: "skill", evidence: { learnSkills, doneQuests } }
          : { unlocked: doneQuests >= 3, source: "quest", evidence: { learnSkills, doneQuests } };
      case "creative_studio":
        return { unlocked: createSkills >= 1, source: "skill", evidence: { createSkills } };
      case "finance_center":
        return financeRows >= 1 || goldEarned > 0
          ? { unlocked: true, source: "finance", evidence: { financeRows, goldEarned } }
          : { unlocked: false, source: "finance", evidence: { financeRows, goldEarned } };
      case "health_garden":
        return { unlocked: healthSkills >= 1, source: "skill", evidence: { healthSkills } };
      case "exploration_zone":
        return { unlocked: lifeEvents >= 2, source: "event", evidence: { lifeEvents } };
      case "career_district":
        return { unlocked: activeGoals >= 1, source: "goal", evidence: { activeGoals } };
      default:
        return { unlocked: false, source: "system", evidence: {} };
    }
  };

  const existing = await db.regionUnlocks.list();
  const existingByKey = new Map(existing.map((r) => [r.regionKey, r]));

  const regions: RegionDTO[] = REGIONS.map((meta) => {
    const evalResult = evaluate(meta.key);
    if (evalResult.unlocked) {
      const prior = existingByKey.get(meta.key);
      if (!prior) {
        void db.regionUnlocks.put({
          id: uid(),
          regionKey: meta.key,
          unlockedAt: now(),
          unlockSource: evalResult.source,
          evidence: evalResult.evidence,
        });
      } else {
        void db.regionUnlocks.put({ ...prior, evidence: evalResult.evidence, unlockedAt: prior.unlockedAt });
      }
    }
    return {
      key: meta.key,
      label: meta.label,
      en: meta.en,
      domain: meta.domain,
      description: meta.description,
      unlockHint: meta.unlockHint,
      motif: meta.motif,
      tint: meta.tint,
      unlocked: evalResult.unlocked,
      unlockSource: evalResult.unlocked ? evalResult.source : null,
      evidence: evalResult.evidence,
      summary: {
        goals: goals.filter((g) => g.status === "active" || g.status === "achieved").length,
        quests: quests.filter((q) => q.status === "done").length,
        skills: skills.length,
        events: events.length,
      },
    };
  });

  return { regions, unlockedCount: regions.filter((r) => r.unlocked).length };
}

// —— 随机事件 ——

export async function listRandomEvents(): Promise<RandomEventRecord[]> {
  const all = await db.randomEvents.list();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** 按当日日期与真实数据生成幂等的每日事件；已存在同键事件不重复生成。 */
export async function ensureDailyEvents(): Promise<RandomEventRecord[]> {
  const today = dayKey(new Date());
  const existing = await db.randomEvents.list();
  const keys = new Set(existing.map((e) => e.eventKey));
  const created: RandomEventRecord[] = [];

  const seeds: { type: RandomEventRecord["eventType"]; key: string; reward: RandomEventReward }[] = [
    { type: "daily_challenge", key: `daily:${today}`, reward: { xp: 15 } },
  ];
  if (isWeekend(new Date())) {
    seeds.push({ type: "weekend", key: `weekend:${today}`, reward: { gold: 10 } });
  }

  for (const seed of seeds) {
    const eventKey = seed.key;
    if (keys.has(eventKey)) continue;
    if (!rewardIsValid(seed.type, seed.reward)) continue;
    const meta = EVENT_TYPE_MAP[seed.type];
    const record: RandomEventRecord = {
      id: uid(),
      eventKey,
      eventType: seed.type,
      title: meta.label,
      description: meta.description,
      reward: seed.reward,
      eligibility: {},
      status: "active",
      trace: { source: "daily", dailyDate: today, generatedAt: now() },
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      completedAt: null,
      claimedAt: null,
      createdAt: now(),
      updatedAt: now(),
    };
    await db.randomEvents.put(record);
    created.push(record);
  }

  return listRandomEvents();
}

/** 用户关闭随机事件（不落奖励）。 */
export async function dismissRandomEvent(eventId: string): Promise<void> {
  const event = await db.randomEvents.get(eventId);
  if (!event) throw new Error("事件不存在或无权操作。");
  if (event.status !== "active" && event.status !== "completed") throw new Error("该事件当前状态不可关闭。");
  await db.randomEvents.put({ ...event, status: "dismissed", updatedAt: now() });
}

/** 领取事件奖励：仅兑现白名单内、可落地的 XP / 金币 / 成就；全程可追溯，防重复。 */
export async function claimRandomEvent(eventId: string): Promise<{ xp: number; gold: number; achievementId: string | null }> {
  const event = await db.randomEvents.get(eventId);
  if (!event) throw new Error("事件不存在或无权操作。");
  if (event.status === "claimed") throw new Error("奖励已领取。");
  if (event.status !== "active" && event.status !== "completed") throw new Error("该事件当前状态不可领取。");
  if (!rewardIsValid(event.eventType, event.reward)) throw new Error("事件奖励无效，无法兑现。");

  const xp = event.reward.xp ?? 0;
  const gold = event.reward.gold ?? 0;
  let achievementId: string | null = null;

  if (xp > 0) {
    const profile = await getProfile();
    const balanceAfter = profile.personaXp + xp;
    await db.xp.put({
      id: uid(),
      refType: "random_event",
      refId: event.id,
      xpDelta: xp,
      balanceAfter,
      detail: { title: event.title, eventType: event.eventType },
      createdAt: now(),
    });
    await db.profiles.put({ ...profile, personaXp: balanceAfter, personaLevel: levelFromXp(balanceAfter), updatedAt: now() });
  }

  if (gold > 0) {
    const wallet = await getGameWallet();
    await applyGoldLocal(wallet, gold, "earn", "event", event.id, event.title, `event:${event.eventKey}`);
  }

  if (event.reward.achievement?.title) {
    const ach = event.reward.achievement;
    const rarity = ach.rarity === "common" || ach.rarity === "rare" || ach.rarity === "epic" || ach.rarity === "legendary"
      ? ach.rarity
      : "common";
    achievementId = uid();
    await db.achievements.put({
      id: achievementId,
      code: `event_${event.eventKey}`,
      title: ach.title,
      description: ach.description ?? event.description,
      icon: "medal",
      imageUrl: null,
      tier: RARITY_TO_TIER[rarity],
      rarity,
      isCustom: true,
      isHidden: true,
      isFavorite: false,
      unlockedAt: now(),
      sourceType: "event",
      sourceId: event.id,
      condition: null,
      eventRefId: null,
      linkedEventIds: [],
      createdAt: now(),
    });
  }

  await db.randomEvents.put({
    ...event,
    status: "claimed",
    claimedAt: now(),
    completedAt: event.completedAt ?? now(),
    trace: { ...event.trace, claimedAt: now(), claimedReward: event.reward },
    updatedAt: now(),
  });

  return { xp, gold, achievementId };
}

// —— AI 建议草稿（确认后才入库；不触碰钱包 / 金币 / 经验 / 完成状态） ——

export async function listAiDrafts(): Promise<AiDraftRecord[]> {
  const all = await db.aiDrafts.list();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * 根据 AI 返回文本创建草稿。复盘类特性不落业务表，返回 null；
 * 其余按特性类型生成 pending 草稿，等待用户确认。
 */
export async function createAiDraft(input: {
  feature: AiDraftFeature;
  prompt: string;
  text: string;
}): Promise<AiDraftRecord | null> {
  const meta = FEATURE_MAP[input.feature];
  if (!meta || !meta.draftKind) return null;

  const payload = parseDraftPayload(input.text, meta.draftKind);
  if (!draftPayloadValid(payload)) return null;

  const record: AiDraftRecord = {
    id: uid(),
    draftKind: meta.draftKind,
    sourceFeature: input.feature,
    prompt: input.prompt,
    payload,
    status: "pending",
    note: null,
    linkedRecordId: null,
    createdAt: now(),
    confirmedAt: null,
    updatedAt: now(),
  };
  await db.aiDrafts.put(record);
  return record;
}

/** 确认草稿：按类型写入对应业务表并回填关联记录。 */
export async function confirmAiDraft(draftId: string): Promise<string> {
  const draft = await db.aiDrafts.get(draftId);
  if (!draft) throw new Error("草稿不存在或无权操作。");
  if (draft.status !== "pending") throw new Error("草稿已处理。");

  const p = draft.payload;
  let linkedId: string;

  if (draft.draftKind === "goal") {
    linkedId = await createGoal({
      title: p.title,
      tier: "long_term",
      description: p.description ?? "",
      parentGoalId: null,
      startDate: null,
      targetDate: null,
      priority: p.priority ?? 3,
      status: "active",
      successCriteria: "",
      manualProgress: 0,
      linkedQuestIds: [],
      linkedSkillIds: [],
    });
  } else if (draft.draftKind === "quest") {
    linkedId = await createQuest({
      title: p.title,
      description: p.description ?? "",
      type: "side",
      status: "open",
      difficulty: "easy",
      priority: p.priority ?? 3,
      xpReward: p.xpReward ?? 10,
      startDate: null,
      dueDate: null,
      goalId: p.goalId ?? null,
      skillId: p.skillId ?? null,
      evidence: "",
    });
  } else if (draft.draftKind === "skill") {
    linkedId = await createSkill({
      name: p.title,
      category: p.category ?? "自定义",
      description: p.description ?? "",
      parentSkillId: null,
      state: "exploring",
      learningGoal: "",
      unlockCondition: "",
      linkedQuestIds: [],
      linkedEventIds: [],
      prerequisiteIds: [],
    });
  } else {
    linkedId = await createEvent({
      title: p.title,
      entryType: "journal",
      reflection: p.description ?? "",
      mood: p.mood ?? "calm",
      occurredAt: now(),
      tags: "",
      imagePaths: [],
      linked: { goal: [], skill: [], quest: [], achievement: [], life_event: [] },
    });
  }

  await db.aiDrafts.put({
    ...draft,
    status: "confirmed",
    linkedRecordId: linkedId,
    confirmedAt: now(),
    updatedAt: now(),
  });
  return linkedId;
}

/** 拒绝草稿：不落任何业务表。 */
export async function dismissAiDraft(draftId: string): Promise<void> {
  const draft = await db.aiDrafts.get(draftId);
  if (!draft) throw new Error("草稿不存在或无权操作。");
  if (draft.status !== "pending") throw new Error("草稿已处理。");
  await db.aiDrafts.put({ ...draft, status: "dismissed", updatedAt: now() });
}

// —— 年度人生回顾 ——

/** 按自然年聚合真实数据；缺失流水 / 收支返回 null，计数返回真实 0。 */
export async function getYearlyReview(year: number): Promise<YearReviewDTO> {
  const [goals, quests, skills, achievements, events, xpTxs, goldTxs, financeTxs] = await Promise.all([
    db.goals.list(),
    db.quests.list(),
    db.skills.list(),
    db.achievements.list(),
    db.events.list(),
    db.xp.list(),
    db.goldTransactions.list(),
    db.financeTransactions.list(),
  ]);

  const start = new Date(year, 0, 1);
  const end = new Date(year + 1, 0, 1);
  const inYear = (iso: string | null) => {
    if (!iso) return false;
    const d = new Date(iso);
    return d >= start && d < end;
  };

  const questsDone = quests.filter((q) => q.status === "done" && inYear(q.completedAt)).length;
  const xpIn = xpTxs.filter((t) => inYear(t.createdAt));
  const xpTotal = xpIn.length > 0 ? xpIn.reduce((sum, t) => sum + t.xpDelta, 0) : null;
  const goldIn = goldTxs.filter((g) => g.transactionType === "earn" && inYear(g.createdAt));
  const goldEarned = goldIn.length > 0 ? goldIn.reduce((sum, g) => sum + g.amount, 0) : null;
  const achievementsUnlocked = achievements.filter((a) => inYear(a.unlockedAt)).length;
  const lifeEvents = events.filter((e) => inYear(e.occurredAt)).length;
  const goalsAchieved = goals.filter((g) => g.status === "achieved" && inYear(g.createdAt)).length;
  const goalsActive = goals.filter((g) => g.status === "active").length;

  const incomeIn = financeTxs.filter((f) => f.type === "income" && inYear(f.occurredAt));
  const expenseIn = financeTxs.filter((f) => f.type === "expense" && inYear(f.occurredAt));
  const hasFinance = financeTxs.length > 0;
  const incomeTotal = incomeIn.length > 0 ? incomeIn.reduce((s, f) => s + f.amount, 0) : null;
  const expenseTotal = expenseIn.length > 0 ? expenseIn.reduce((s, f) => s + f.amount, 0) : null;
  const currency = incomeIn[0]?.currency ?? expenseIn[0]?.currency ?? null;

  const hasAnyData = goals.length > 0 || quests.length > 0 || skills.length > 0 || events.length > 0 || xpTxs.length > 0;

  return {
    period: { year, start: start.toISOString(), end: end.toISOString() },
    hasAnyData,
    hasFinance,
    questsDone,
    xpTotal,
    goldEarned,
    skillCount: skills.length,
    skillGrowth: skills.map((s) => ({ skillId: s.id, name: s.name })),
    achievementsUnlocked,
    lifeEvents,
    goalsAchieved,
    goalsActive,
    incomeTotal,
    expenseTotal,
    currency,
  };
}




