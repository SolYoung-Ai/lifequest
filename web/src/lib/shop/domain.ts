/**
 * SHOP 金币商店领域模型（纯类型、枚举与判定纯函数）。
 *
 * 口径红线：
 *  - 商店只使用游戏 GOLD，与现实财务货币严格分离；
 *  - 解锁条件、兑换次数、余额校验在兑换事务内统一完成；
 *  - 失败不得扣款；幂等键防重复兑换。
 */

export const SHOP_CATEGORIES = [
  "coffee",
  "book",
  "camera",
  "travel",
  "game",
  "free_time",
  "other",
] as const;
export type ShopCategory = (typeof SHOP_CATEGORIES)[number];

export const SHOP_CATEGORY_LABEL: Record<ShopCategory, string> = {
  coffee: "咖啡",
  book: "书籍",
  camera: "装备",
  travel: "旅行",
  game: "游戏",
  free_time: "自由时间",
  other: "其他愿望",
};

export interface ShopCondition {
  requiredLevel?: number;
  requiredAchievement?: string;
}

/** 解锁条件判定：条件为空视为满足；等级与成就同时给出时都要满足。 */
export function conditionMet(
  condition: ShopCondition | null,
  profile: { level: number; achievementCodes: string[] },
): boolean {
  if (!condition) return true;
  if (condition.requiredLevel != null && profile.level < condition.requiredLevel) return false;
  if (condition.requiredAchievement && !profile.achievementCodes.includes(condition.requiredAchievement)) {
    return false;
  }
  return true;
}

/** 兑换失败错误码（与云端 RPC 口径一致）。 */
export type RedeemErrorCode =
  | "ITEM_NOT_FOUND"
  | "ITEM_NOT_LISTED"
  | "CONDITION_NOT_MET"
  | "LIMIT_REACHED"
  | "INSUFFICIENT_GOLD"
  | "MISSING_IDEMPOTENCY_KEY";

export const REDEEM_ERROR_LABEL: Record<RedeemErrorCode, string> = {
  ITEM_NOT_FOUND: "商品不存在或无权兑换。",
  ITEM_NOT_LISTED: "该商品已下架。",
  CONDITION_NOT_MET: "尚未满足解锁条件。",
  LIMIT_REACHED: "已达兑换次数上限。",
  INSUFFICIENT_GOLD: "金币余额不足。",
  MISSING_IDEMPOTENCY_KEY: "缺少幂等键，兑换未执行。",
};

export interface ShopFormInput {
  name: string;
  imageUrl: string | null;
  description: string;
  category: ShopCategory;
  goldPrice: number;
  unlockCondition: ShopCondition | null;
  redeemLimit: number | null;
  isListed: boolean;
  isCustom: boolean;
}

export interface ShopItemDTO {
  id: string;
  name: string;
  imageUrl: string | null;
  description: string | null;
  category: ShopCategory | null;
  goldPrice: number;
  unlockCondition: ShopCondition | null;
  redeemLimit: number | null;
  isListed: boolean;
  isCustom: boolean;
  status: "active" | "retired";
  redeemedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RedemptionDTO {
  id: string;
  shopItemId: string;
  itemName: string;
  goldSpent: number;
  status: "granted" | "revoked";
  redeemedAt: string;
}

export interface RedeemResult {
  ok: boolean;
  alreadyRedeemed: boolean;
  redemptionId: string | null;
  goldSpent: number;
  goldBalance: number;
  error?: RedeemErrorCode;
}
