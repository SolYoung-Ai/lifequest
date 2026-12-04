/**
 * 本地存储层 —— IndexedDB 基础封装。
 *
 * 网站版用浏览器 IndexedDB；阶段二桌面版可换 SQLite，业务层只依赖 LocalStore 接口，
 * 不感知底层实现。所有记录统一带 `id` 主键。
 */

const DB_NAME = "lifex-local";
const DB_VERSION = 4;

export const STORE_NAMES = [
  "profiles",
  "settings",
  "goals",
  "quests",
  "skills",
  "skill_records",
  "achievements",
  "events",
  "relations",
  "guides",
  "xp_transactions",
  "onboarding",
  "ai_records",
  "finance_accounts",
  "finance_transactions",
  "finance_assets",
  "finance_liabilities",
  "inventory_items",
  "subscriptions",
  "shop_items",
  "redemptions",
  "game_wallets",
  "gold_transactions",
  "player_stats",
  "player_stat_logs",
  "journey_entries",
  "region_unlocks",
  "random_events",
  "ai_drafts",
] as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of STORE_NAMES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: "id" });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

/** 通用单表仓储：list / get / put / remove / clear。 */
export class LocalStore<T extends { id: string }> {
  constructor(private readonly name: string) {}

  private async run<R>(
    mode: IDBTransactionMode,
    fn: (store: IDBObjectStore) => IDBRequest,
  ): Promise<R> {
    const db = await openDb();
    return new Promise<R>((resolve, reject) => {
      const tx = db.transaction(this.name, mode);
      const req = fn(tx.objectStore(this.name));
      req.onsuccess = () => resolve(req.result as R);
      req.onerror = () => reject(req.error);
    });
  }

  async list(): Promise<T[]> {
    return this.run<T[]>("readonly", (s) => s.getAll());
  }

  async get(id: string): Promise<T | undefined> {
    return this.run<T | undefined>("readonly", (s) => s.get(id));
  }

  async put(record: T): Promise<void> {
    await this.run("readwrite", (s) => s.put(record));
  }

  async remove(id: string): Promise<void> {
    await this.run("readwrite", (s) => s.delete(id));
  }

  async clear(): Promise<void> {
    await this.run("readwrite", (s) => s.clear());
  }
}

/** 各表仓储聚合，业务层从这里取。 */
export const db = {
  profiles: new LocalStore<ProfileRecord>("profiles"),
  goals: new LocalStore<GoalRecord>("goals"),
  quests: new LocalStore<QuestRecord>("quests"),
  skills: new LocalStore<SkillRecord>("skills"),
  skillRecords: new LocalStore<SkillRecordRecord>("skill_records"),
  achievements: new LocalStore<AchievementRecord>("achievements"),
  events: new LocalStore<ArchiveEventRecord>("events"),
  relations: new LocalStore<RelationRecord>("relations"),
  guides: new LocalStore<GuideRecord>("guides"),
  xp: new LocalStore<XPTransactionRecord>("xp_transactions"),
  onboarding: new LocalStore<OnboardingRecord>("onboarding"),
  aiRecords: new LocalStore<AiRecord>("ai_records"),
  settings: new LocalStore<SettingsRecord>("settings"),
  financeAccounts: new LocalStore<FinanceAccountRecord>("finance_accounts"),
  financeTransactions: new LocalStore<FinanceTransactionRecord>("finance_transactions"),
  financeAssets: new LocalStore<FinanceAssetRecord>("finance_assets"),
  financeLiabilities: new LocalStore<FinanceLiabilityRecord>("finance_liabilities"),
  inventoryItems: new LocalStore<InventoryItemRecord>("inventory_items"),
  subscriptions: new LocalStore<SubscriptionRecord>("subscriptions"),
  shopItems: new LocalStore<ShopItemRecord>("shop_items"),
  redemptions: new LocalStore<RedemptionRecord>("redemptions"),
  gameWallets: new LocalStore<GameWalletRecord>("game_wallets"),
  goldTransactions: new LocalStore<GoldTransactionRecord>("gold_transactions"),
  playerStats: new LocalStore<PlayerStatRecord>("player_stats"),
  playerStatLogs: new LocalStore<PlayerStatLogRecord>("player_stat_logs"),
  journeyEntries: new LocalStore<JourneyEntryRecord>("journey_entries"),
  regionUnlocks: new LocalStore<RegionUnlockRecord>("region_unlocks"),
  randomEvents: new LocalStore<RandomEventRecord>("random_events"),
  aiDrafts: new LocalStore<AiDraftRecord>("ai_drafts"),
};

// —— 本地记录类型（对应原云端表行；视图模型仍在前端组装） ——

export interface GoalRecord {
  id: string;
  tier: string;
  title: string;
  description: string | null;
  parentGoalId: string | null;
  startDate: string | null;
  targetDate: string | null;
  priority: number;
  status: string;
  successCriteria: string | null;
  manualProgress: number;
  linkedQuestIds: string[];
  linkedSkillIds: string[];
  createdAt: string;
}

export interface QuestRecord {
  id: string;
  title: string;
  description: string | null;
  type: string;
  status: string;
  difficulty: string;
  priority: number;
  xpReward: number;
  startDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
  evidence: string | null;
  goalId: string | null;
  skillId: string | null;
  createdAt: string;
}

export interface SkillRecord {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  level: number;
  xp: number;
  mastery: string;
  state: string;
  parentSkillId: string | null;
  learningGoal: string | null;
  unlockCondition: string | null;
  linkedQuestIds: string[];
  linkedEventIds: string[];
  prerequisiteIds: string[];
  createdAt: string;
}

export interface SkillRecordRecord {
  id: string;
  skillId: string;
  changeType: string;
  amount: number;
  note: string | null;
  /** 来源引用（如任务 id）与幂等键：防止同一完成记录重复加技能经验。 */
  refId: string | null;
  idempotencyKey: string | null;
  recordedAt: string;
}

export type AchievementRarity = "common" | "rare" | "epic" | "legendary";

export interface AchievementRecord {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  tier: string;
  rarity: AchievementRarity;
  isCustom: boolean;
  isHidden: boolean;
  isFavorite: boolean;
  unlockedAt: string | null;
  sourceType: string | null;
  sourceId: string | null;
  condition: unknown | null;
  eventRefId: string | null;
  linkedEventIds: string[];
  createdAt: string;
}

export interface ArchiveEventRecord {
  id: string;
  title: string;
  entryType: string;
  reflection: string | null;
  mood: string | null;
  occurredAt: string;
  tags: string[];
  attachments: { id: string; url: string; caption: string | null }[];
  relations: { type: string; id: string; title: string }[];
  createdAt: string;
}

export interface RelationRecord {
  id: string;
  fromType: string;
  fromId: string;
  toType: string;
  toId: string;
}

export interface GuideRecord {
  id: string;
  title: string;
  scenario: string | null;
  coreContent: unknown;
  steps: unknown;
  pitfalls: string | null;
  summary: string | null;
  resources: string[];
  category: string;
  tags: string[];
  coverUrl: string | null;
  publishStatus: string;
  relations: { type: string; id: string; title: string }[];
  attachments: { id: string; url: string; caption: string | null }[];
  createdAt: string;
  updatedAt: string;
}

export interface XPTransactionRecord {
  id: string;
  refType: string;
  refId: string | null;
  xpDelta: number;
  balanceAfter: number;
  detail: unknown;
  createdAt: string;
}

export interface OnboardingRecord {
  id: string;
  kind: string;
  payload: unknown;
  updatedAt: string;
}

export interface AiRecord {
  id: string;
  purpose: string;
  provider: string | null;
  model: string | null;
  tokensUsed: number;
  status: string;
  detail: string | null;
  createdAt: string;
}

export interface ProfileRecord {
  id: string;
  displayName: string;
  personaTitle: string | null;
  values: string[] | null;
  bio: string | null;
  personaXp: number;
  personaLevel: number;
  location: string | null;
  occupation: string | null;
  lifeVision: string | null;
  gender: string | null;
  age: number | null;
  interests: string[] | null;
  /** 行为画像（六维得分 + 规则总结），结构见 lib/onboarding/types.ts BehaviorReport */
  traits: unknown | null;
  onboardingCompleted: boolean;
  // —— Phase 04：2D 角色外观组合（可组合 / 可保存 / 可恢复） ——
  avatarImageUrl: string | null;
  avatarKey: string | null;
  hairStyle: string | null;
  hairColor: string | null;
  outfit: string | null;
  accessory: string | null;
  background: string | null;
  updatedAt: string;
}

export interface SettingsRecord {
  id: string;
  aiBaseUrl: string;
  aiModel: string;
  aiApiKey: string;
  updatedAt: string;
}

// —— Phase 03：现实财务（与游戏金币分表分口径，禁止混用） ——

export type FinanceAccountType = "cash" | "bank" | "payment" | "investment" | "custom";

export interface FinanceAccountRecord {
  id: string;
  name: string;
  type: FinanceAccountType;
  currency: string;
  /** 期初余额（建档录入）；当前余额由流水联动推导。 */
  openingBalance: number;
  /** 联动推导后的当前余额（展示口径）。 */
  balance: number;
  institution: string | null;
  note: string | null;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
}

export type FinanceTxType = "income" | "expense" | "transfer";

export interface FinanceTransactionRecord {
  id: string;
  accountId: string | null;
  /** 转账目标账户（仅 transfer）；accountId 为转出方。 */
  targetAccountId: string | null;
  type: FinanceTxType;
  category: string | null;
  amount: number;
  currency: string;
  counterparty: string | null;
  note: string | null;
  occurredAt: string;
  createdAt: string;
}

export interface FinanceAssetRecord {
  id: string;
  name: string;
  category: string;
  amount: number;
  currency: string;
  valuationDate: string | null;
  /** 若挂在某账户下，前端净资产口径需避免与账户余额重复计算。 */
  sourceAccountId: string | null;
  note: string | null;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
}

export interface FinanceLiabilityRecord {
  id: string;
  name: string;
  category: string;
  amount: number;
  currency: string;
  dueDate: string | null;
  note: string | null;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
}

// —— Phase 03：现实物品 / 背包 ——

export type InventoryQuality = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type InventorySlot = "main_device" | "creative_tool" | "ai_tool" | "software" | "accessory" | "none";
export type InventoryStatus = "owned" | "equipped" | "sold" | "retired";

export interface InventoryItemRecord {
  id: string;
  name: string;
  category: string;
  quality: InventoryQuality;
  imageUrl: string | null;
  purchasePrice: number | null;
  currentValue: number | null;
  purchaseDate: string | null;
  warrantyExpires: string | null;
  subscriptionExpires: string | null;
  slot: InventorySlot;
  status: InventoryStatus;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SubscriptionPeriod = "monthly" | "yearly" | "one_time";
export type SubscriptionCategory = "gpt" | "claude" | "adobe" | "software" | "other";

export interface SubscriptionRecord {
  id: string;
  serviceName: string;
  category: SubscriptionCategory;
  startDate: string;
  expiryDate: string | null;
  period: SubscriptionPeriod;
  amount: number;
  currency: string;
  autoRenew: boolean;
  remindAt: string | null;
  note: string | null;
  status: "active" | "cancelled" | "expired";
  createdAt: string;
  updatedAt: string;
}

// —— Phase 03：商店 / 兑换 / 游戏金币钱包 ——

export interface ShopUnlockCondition {
  requiredLevel?: number;
  requiredAchievement?: string;
}

export interface ShopItemRecord {
  id: string;
  name: string;
  imageUrl: string | null;
  description: string | null;
  category: string | null;
  goldPrice: number;
  unlockCondition: ShopUnlockCondition | null;
  /** null 表示不限次。 */
  redeemLimit: number | null;
  isListed: boolean;
  isCustom: boolean;
  status: "active" | "retired";
  createdAt: string;
  updatedAt: string;
}

export interface RedemptionRecord {
  id: string;
  shopItemId: string;
  goldSpent: number;
  status: "granted" | "revoked";
  idempotencyKey: string;
  redeemedAt: string;
}

export interface GameWalletRecord {
  id: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  updatedAt: string;
}

export interface GoldTransactionRecord {
  id: string;
  /** 正为获取、负为消耗。 */
  amount: number;
  transactionType: "earn" | "spend" | "refund" | "adjust";
  sourceType: string;
  sourceId: string | null;
  description: string | null;
  balanceAfter: number;
  idempotencyKey: string;
  createdAt: string;
}

// —— Phase 04：六维属性 / 属性成长流水 / Journey 每日记录 ——

/** 六维属性键：INT 理智 / STR 体魄 / VIT 活力 / CHA 魅力 / WIS 智慧 / CRE 创造。 */
export type StatKey = "int" | "str" | "vit" | "cha" | "wis" | "cre";

export interface PlayerStatRecord {
  id: string;
  int: number;
  str: number;
  vit: number;
  cha: number;
  wis: number;
  cre: number;
  updatedAt: string;
}

export type StatSourceType = "quest" | "goal" | "skill" | "achievement" | "manual" | "admin";

export interface PlayerStatLogRecord {
  id: string;
  attribute: StatKey;
  delta: number;
  balanceAfter: number;
  sourceType: StatSourceType;
  sourceId: string | null;
  note: string | null;
  recordedAt: string;
}

export type JourneyMood = "happy" | "calm" | "tired" | "anxious" | "sad" | "angry";

export interface JourneyEntryRecord {
  id: string;
  /** 自然日 YYYY-MM-DD；同一自然日仅一条。 */
  entryDate: string;
  mood: JourneyMood | null;
  /** 主观精力 1–5；未记录为空，不自动填充。 */
  energy: number | null;
  diary: string | null;
  /** 历史日期补记标记；由发生日与当天比较得出。 */
  isBackfilled: boolean;
  /** 实际记录时间（与 entryDate 区分，补记时可见）。 */
  recordedAt: string;
  note: unknown | null;
  createdAt: string;
  updatedAt: string;
}

// —— Phase 05：世界区域解锁 / 随机事件 / AI 建议草稿 ——

/** 世界区域键，与任务书七领域一一对应。 */
export type RegionKey =
  | "home_base"
  | "knowledge_hub"
  | "creative_studio"
  | "finance_center"
  | "health_garden"
  | "exploration_zone"
  | "career_district";

export interface RegionUnlockRecord {
  id: string;
  regionKey: RegionKey;
  unlockedAt: string;
  unlockSource: "system" | "goal" | "quest" | "skill" | "event" | "finance";
  /** 解锁时的真实计数证据，便于追溯判定依据。 */
  evidence: Record<string, number | boolean>;
}

export type RandomEventType =
  | "daily_challenge"
  | "double_xp"
  | "exploration"
  | "weekend"
  | "hidden_achievement";

export type RandomEventStatus = "active" | "completed" | "claimed" | "dismissed" | "expired";

/** 奖励白名单：仅 XP / 金币 / 成就三类，且数值可兑现；不生成无法兑现的奖励。 */
export interface RandomEventReward {
  xp?: number;
  gold?: number;
  achievement?: { title: string; description?: string; rarity?: string };
}

export interface RandomEventRecord {
  id: string;
  /** 幂等键：type:date 等，同一用户同键仅一条。 */
  eventKey: string;
  eventType: RandomEventType;
  title: string;
  description: string;
  reward: RandomEventReward;
  eligibility: Record<string, unknown>;
  status: RandomEventStatus;
  /** 追溯：来源 / 种子 / 生成日期 / 领取记录。 */
  trace: {
    source: string;
    dailyDate?: string;
    seed?: string;
    generatedAt: string;
    claimedAt?: string;
    claimedReward?: RandomEventReward;
  };
  expiresAt: string | null;
  completedAt: string | null;
  claimedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AiDraftKind = "quest" | "goal" | "skill" | "event";

export type AiDraftFeature =
  | "today_suggest"
  | "goal_breakdown"
  | "stagnation_reminder"
  | "skill_advice"
  | "weekly_review"
  | "monthly_report";

export type AiDraftStatus = "pending" | "confirmed" | "dismissed";

/** AI 草稿负载：仅承载建议文本与可选关联，不含钱包/金币/经验/完成状态写入字段。 */
export interface AiDraftPayload {
  title: string;
  description?: string;
  category?: string;
  priority?: number;
  xpReward?: number;
  mood?: string;
  reflection?: string;
  skillId?: string | null;
  goalId?: string | null;
}

export interface AiDraftRecord {
  id: string;
  draftKind: AiDraftKind;
  sourceFeature: AiDraftFeature;
  prompt: string;
  payload: AiDraftPayload;
  status: AiDraftStatus;
  note: string | null;
  /** 确认落库后回填的业务记录 id，便于追溯。 */
  linkedRecordId: string | null;
  createdAt: string;
  confirmedAt: string | null;
  updatedAt: string;
}
