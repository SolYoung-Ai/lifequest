/**
 * 本地存储层 —— IndexedDB 基础封装。
 *
 * 网站版用浏览器 IndexedDB；阶段二桌面版可换 SQLite，业务层只依赖 LocalStore 接口，
 * 不感知底层实现。所有记录统一带 `id` 主键。
 */

const DB_NAME = "lifequest-local";
const DB_VERSION = 1;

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
  recordedAt: string;
}

export interface AchievementRecord {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  tier: string;
  isCustom: boolean;
  unlockedAt: string | null;
  sourceType: string | null;
  sourceId: string | null;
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
  interests: string[] | null;
  /** 行为画像（六维得分 + 规则总结），结构见 lib/onboarding/types.ts BehaviorReport */
  traits: unknown | null;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface SettingsRecord {
  id: string;
  aiBaseUrl: string;
  aiModel: string;
  aiApiKey: string;
  updatedAt: string;
}
