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
} from "./db";
import { levelFromXp } from "@/lib/xp";
import type { QuestFormInput } from "@/lib/quests/domain";
import type { GoalFormInput, GoalDTO } from "@/lib/plan/domain";
import type { SkillFormInput, SkillDTO, SkillRecordDTO } from "@/lib/skills/domain";
import {
  PRESET_ACHIEVEMENTS,
  type AchievementDTO,
  type AchievementTier,
  type CustomAchievementInput,
} from "@/lib/achievements/domain";
import type { GuideFormInput, GuideDTO } from "@/lib/guides/domain";
import type { EventFormInput, ArchiveEventDTO } from "@/lib/archive/domain";
import type { InsightsBoardDTO, MonthPoint, SkillGrowthPoint } from "@/lib/insights/domain";
import { generateDraft, type AnswerMap, type OnboardingDraft } from "@/lib/onboarding";

/** 生成本地记录主键。 */
function uid(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

function asTier(value: string, fallback: AchievementTier = "bronze"): AchievementTier {
  return value === "bronze" || value === "silver" || value === "gold" || value === "platinum"
    ? value
    : fallback;
}

// —— 档案 ——

export async function getProfile(): Promise<ProfileRecord> {
  const existing = await db.profiles.get("local");
  if (existing) return existing;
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
    interests: null,
    traits: null,
    onboardingCompleted: false,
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
}): Promise<ProfileRecord> {
  const profile = await getProfile();
  const next: ProfileRecord = {
    ...profile,
    displayName: input.displayName.trim() || "冒险者",
    personaTitle: input.personaTitle?.trim() || null,
    values: input.values,
    bio: input.bio?.trim() || null,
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
      isCustom: false,
      unlockedAt: now(),
      sourceType: "rule",
      sourceId: preset.code,
      linkedEventIds: [],
      createdAt: now(),
    });
    newly.push(preset.code);
  }
  return newly;
}

function recordToAchievementDto(r: AchievementRecord, eventMap: Map<string, string>): AchievementDTO {
  const linkedEventTitles = r.linkedEventIds.map((id) => eventMap.get(id) ?? "").filter(Boolean);
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    description: r.description,
    icon: r.icon,
    imageUrl: r.imageUrl,
    tier: asTier(r.tier),
    isCustom: r.isCustom,
    unlockedAt: r.unlockedAt,
    sourceType: r.sourceType,
    sourceId: r.sourceId,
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
        isCustom: false,
        unlockedAt: null,
        sourceType: "preset",
        sourceId: preset.code,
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
  const record: AchievementRecord = {
    id: uid(),
    code: null,
    title: input.title.trim(),
    description: input.description.trim() || null,
    icon: "medal",
    imageUrl: input.imageUrl.trim() || null,
    tier: input.tier,
    isCustom: true,
    unlockedAt: now(),
    sourceType: "custom",
    sourceId: null,
    linkedEventIds: input.linkedEventIds,
    createdAt: now(),
  };
  await db.achievements.put(record);
  return record.id;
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

export interface HomeBoardDTO {
  profile: ProfileRecord;
  activeQuests: QuestRecord[];
  recentTxs: XPTransactionRecord[];
  stats: { goals: number; skills: number; achievements: number; events: number };
}

export async function getHomeBoard(): Promise<HomeBoardDTO> {
  const [profile, quests, goals, skills, achievements, events, txs] = await Promise.all([
    getProfile(),
    db.quests.list(),
    db.goals.list(),
    db.skills.list(),
    db.achievements.list(),
    db.events.list(),
    db.xp.list(),
  ]);
  const activeQuests = quests
    .filter((q) => q.status === "open" || q.status === "in_progress")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const recentTxs = txs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
  return {
    profile,
    activeQuests,
    recentTxs,
    stats: { goals: goals.length, skills: skills.length, achievements: achievements.length, events: events.length },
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


