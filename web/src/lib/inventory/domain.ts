/**
 * INVENTORY 背包 / 现实物品 / 订阅领域模型（纯类型、枚举与纯函数）。
 *
 * 口径红线：
 *  - 品质（Common…Legendary）完全由用户选择，禁止按价格自动判定；
 *  - 同一槽位同一时刻只能装备一件，槽位冲突在编辑/装备时校验；
 *  - 订阅只做记录与到期提醒，不执行真实支付。
 */

import type { InventoryQuality, InventorySlot, InventoryStatus } from "@/storage/db";

export type { InventoryQuality, InventorySlot, InventoryStatus };

export const ITEM_CATEGORIES = [
  "electronics",
  "photo",
  "ai_tool",
  "software",
  "learning",
  "lifestyle",
  "custom",
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const ITEM_CATEGORY_LABEL: Record<ItemCategory, string> = {
  electronics: "电子设备",
  photo: "摄影器材",
  ai_tool: "AI 工具",
  software: "软件会员",
  learning: "学习资源",
  lifestyle: "生活用品",
  custom: "自定义",
};

export const QUALITIES: InventoryQuality[] = ["common", "uncommon", "rare", "epic", "legendary"];

export const QUALITY_LABEL: Record<InventoryQuality, string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
};

/** 品质视觉：徽章底色 + 左侧光条，纯展示规则，与价格无关。 */
export const QUALITY_META: Record<InventoryQuality, { badge: string; bar: string; text: string }> = {
  common: { badge: "bg-surface-2 text-muted", bar: "bg-muted", text: "text-muted" },
  uncommon: { badge: "bg-up/15 text-up", bar: "bg-up", text: "text-up" },
  rare: { badge: "bg-primary/15 text-primary", bar: "bg-primary", text: "text-primary" },
  epic: { badge: "bg-violet-500/15 text-violet-400", bar: "bg-violet-400", text: "text-violet-400" },
  legendary: { badge: "bg-gold/15 text-gold", bar: "bg-gold", text: "text-gold" },
};

export const SLOTS: InventorySlot[] = [
  "main_device",
  "creative_tool",
  "ai_tool",
  "software",
  "accessory",
  "none",
];

export const SLOT_LABEL: Record<InventorySlot, string> = {
  main_device: "Main Device",
  creative_tool: "Creative Tool",
  ai_tool: "AI Tool",
  software: "Software",
  accessory: "Accessory",
  none: "未装备",
};

export const ITEM_STATUSES: InventoryStatus[] = ["owned", "equipped", "sold", "retired"];

export const ITEM_STATUS_LABEL: Record<InventoryStatus, string> = {
  owned: "持有",
  equipped: "已装备",
  sold: "已转出",
  retired: "已退役",
};

export const ITEM_STATUS_TONE: Record<InventoryStatus, "muted" | "primary" | "up" | "outline"> = {
  owned: "muted",
  equipped: "primary",
  sold: "outline",
  retired: "outline",
};

/** 槽位冲突：双方都占用同一具名槽位即冲突；none 不占槽。 */
export function slotConflict(a: InventorySlot, b: InventorySlot): boolean {
  return a !== "none" && b !== "none" && a === b;
}

// —— 订阅 ——

export const SUB_PERIODS = ["monthly", "yearly", "one_time"] as const;
export type SubPeriod = (typeof SUB_PERIODS)[number];

export const SUB_PERIOD_LABEL: Record<SubPeriod, string> = {
  monthly: "月付",
  yearly: "年付",
  one_time: "一次性",
};

export const SUB_CATEGORIES = ["gpt", "claude", "adobe", "software", "other"] as const;
export type SubCategory = (typeof SUB_CATEGORIES)[number];

export const SUB_CATEGORY_LABEL: Record<SubCategory, string> = {
  gpt: "GPT 会员",
  claude: "Claude 会员",
  adobe: "Adobe",
  software: "其他软件",
  other: "其他订阅",
};

/** 距到期天数；已过期返回负数，无到期日返回 null。 */
export function daysUntil(expiryDate: string | null): number | null {
  if (!expiryDate) return null;
  const exp = new Date(expiryDate);
  if (Number.isNaN(exp.getTime())) return null;
  const today = new Date();
  const a = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const b = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate()).getTime();
  return Math.round((b - a) / 86400000);
}

// —— 表单 / DTO ——

export interface InventoryFormInput {
  name: string;
  category: ItemCategory;
  quality: InventoryQuality;
  imageUrl: string | null;
  purchasePrice: number | null;
  currentValue: number | null;
  purchaseDate: string | null;
  warrantyExpires: string | null;
  subscriptionExpires: string | null;
  slot: InventorySlot;
  status: InventoryStatus;
  note: string;
}

export interface SubscriptionFormInput {
  serviceName: string;
  category: SubCategory;
  startDate: string;
  expiryDate: string | null;
  period: SubPeriod;
  amount: number;
  currency: string;
  autoRenew: boolean;
  remindAt: string | null;
  note: string;
}

export interface InventoryItemDTO {
  id: string;
  name: string;
  category: ItemCategory;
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

export interface SubscriptionDTO {
  id: string;
  serviceName: string;
  category: SubCategory;
  startDate: string;
  expiryDate: string | null;
  period: SubPeriod;
  amount: number;
  currency: string;
  autoRenew: boolean;
  remindAt: string | null;
  note: string | null;
  status: "active" | "cancelled" | "expired";
  createdAt: string;
  updatedAt: string;
}
