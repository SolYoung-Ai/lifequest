/**
 * WALLET 现实财务领域模型（纯类型、枚举与统计纯函数，不含数据读写）。
 *
 * 口径红线：
 *  - 现实财务与游戏 GOLD 分表分口径，禁止互相换算或混算余额；
 *  - 财务金额按两位小数口径处理；云端对应 NUMERIC(18,2)，不使用浮点累计；
 *  - 未接入汇率服务前，多币种只按币种独立展示，禁止假装自动换算；
 *  - 挂在某账户下的资产，其价值已体现在账户余额内，净资产不再重复计入。
 */

export const ACCOUNT_TYPES = ["cash", "bank", "payment", "investment", "custom"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  cash: "现金",
  bank: "银行卡",
  payment: "支付账户",
  investment: "投资账户",
  custom: "自定义",
};

export const TX_TYPES = ["income", "expense", "transfer"] as const;
export type TxType = (typeof TX_TYPES)[number];

export const TX_TYPE_LABEL: Record<TxType, string> = {
  income: "收入",
  expense: "支出",
  transfer: "转账",
};

export const ASSET_CATEGORIES = [
  "property",
  "vehicle",
  "collectible",
  "investment",
  "electronics",
  "other",
  "custom",
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const ASSET_CATEGORY_LABEL: Record<AssetCategory, string> = {
  property: "房产",
  vehicle: "车辆",
  collectible: "收藏品",
  investment: "投资持仓",
  electronics: "电子设备",
  other: "其他",
  custom: "自定义",
};

export const LIABILITY_CATEGORIES = [
  "loan",
  "credit",
  "credit_card",
  "borrow",
  "mortgage",
  "other",
  "custom",
] as const;
export type LiabilityCategory = (typeof LIABILITY_CATEGORIES)[number];

export const LIABILITY_CATEGORY_LABEL: Record<LiabilityCategory, string> = {
  loan: "贷款",
  credit: "信贷",
  credit_card: "信用卡",
  borrow: "借款",
  mortgage: "房贷",
  other: "其他",
  custom: "自定义",
};

export const CURRENCIES = ["CNY", "USD", "EUR", "JPY", "HKD", "GBP", "OTHER"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** 两位小数取整，避免浮点尾差（前端展示口径；云端以 NUMERIC(18,2) 为准）。 */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatMoney(n: number, currency?: string): string {
  const abs = Math.abs(round2(n));
  const sign = n < 0 ? "-" : "";
  const body = abs.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency ? `${sign}${body} ${currency}` : `${sign}${body}`;
}

// —— 汇总类型 ——

export interface AccountLike {
  currency: string;
  balance: number;
  sourceAccountId?: string | null;
}

export interface AssetLike {
  currency: string;
  amount: number;
  sourceAccountId: string | null;
}

export interface LiabilityLike {
  currency: string;
  amount: number;
}

export interface CurrencySummary {
  currency: string;
  accounts: number;
  assets: number;
  liabilities: number;
  /** 已包含在账户余额内、不重复计入的资产额。 */
  assetsReused: number;
  netWorth: number;
}

/**
 * 按币种独立汇总净资产：
 * 净资产 = 账户余额合计 + 未挂账户的资产估值合计 − 负债合计。
 * 挂账户资产计入 assetsReused（避免与账户余额重复计算），不再加进净资产。
 * 多币种不做跨币种折算。
 */
export function summarizeByCurrency(
  accounts: AccountLike[],
  assets: AssetLike[],
  liabilities: LiabilityLike[],
): CurrencySummary[] {
  const byCurrency = new Map<string, CurrencySummary>();
  const ensure = (currency: string): CurrencySummary => {
    let row = byCurrency.get(currency);
    if (!row) {
      row = { currency, accounts: 0, assets: 0, liabilities: 0, assetsReused: 0, netWorth: 0 };
      byCurrency.set(currency, row);
    }
    return row;
  };

  for (const a of accounts) {
    const row = ensure(a.currency);
    row.accounts = round2(row.accounts + a.balance);
  }
  for (const a of assets) {
    const row = ensure(a.currency);
    if (a.sourceAccountId) {
      row.assetsReused = round2(row.assetsReused + a.amount);
    } else {
      row.assets = round2(row.assets + a.amount);
    }
  }
  for (const l of liabilities) {
    const row = ensure(l.currency);
    row.liabilities = round2(row.liabilities + l.amount);
  }

  const rows = Array.from(byCurrency.values());
  for (const row of rows) {
    row.netWorth = round2(row.accounts + row.assets - row.liabilities);
  }
  return rows.sort((a, b) => a.currency.localeCompare(b.currency));
}

export interface FinanceMonthPoint {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

function monthKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${d.getFullYear()}-${mm}`;
}

/** 近 N 个月收支统计（按币种分开返回，不跨币种净额合并）。 */
export function monthlySummary(
  txs: { type: TxType; amount: number; currency: string; occurredAt: string }[],
  months = 6,
): Record<string, FinanceMonthPoint[]> {
  const now = new Date();
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const byCurrency = new Map<string, Map<string, FinanceMonthPoint>>();
  for (const key of keys) {
    const label = `${Number(key.slice(5, 7))}月`;
    // 先建空壳，保证无数据月份也出现在趋势里
    for (const tx of txs) {
      if (!byCurrency.has(tx.currency)) byCurrency.set(tx.currency, new Map());
      const map = byCurrency.get(tx.currency)!;
      if (!map.has(key)) map.set(key, { key, label, income: 0, expense: 0, net: 0 });
    }
  }
  for (const tx of txs) {
    const map = byCurrency.get(tx.currency) ?? new Map<string, FinanceMonthPoint>();
    byCurrency.set(tx.currency, map);
    const key = monthKey(tx.occurredAt);
    if (!keys.includes(key)) continue;
    let point = map.get(key);
    if (!point) {
      point = { key, label: `${Number(key.slice(5, 7))}月`, income: 0, expense: 0, net: 0 };
      map.set(key, point);
    }
    if (tx.type === "income") point.income = round2(point.income + tx.amount);
    else if (tx.type === "expense") point.expense = round2(point.expense + tx.amount);
    point.net = round2(point.income - point.expense);
  }

  const out: Record<string, FinanceMonthPoint[]> = {};
  for (const [currency, map] of byCurrency) {
    out[currency] = keys.map((key) => map.get(key) ?? { key, label: `${Number(key.slice(5, 7))}月`, income: 0, expense: 0, net: 0 });
  }
  return out;
}

// —— 表单 / DTO ——

export interface AccountFormInput {
  name: string;
  type: AccountType;
  currency: string;
  /** 期初余额（开户/建档时录入）；当前余额由流水联动推导，不再手工录入。 */
  openingBalance: number;
  institution: string;
  note: string;
}

export interface TransactionFormInput {
  accountId: string | null;
  /** 转账目标账户（仅 transfer 使用）；转出账户为 accountId，转入账户为 targetAccountId。 */
  targetAccountId: string | null;
  type: TxType;
  category: string;
  amount: number;
  currency: string;
  counterparty: string;
  note: string;
  occurredAt: string;
}

// —— 余额联动纯函数 ——

export interface BalanceTxLike {
  type: TxType;
  accountId: string | null;
  targetAccountId: string | null;
  amount: number;
}

/**
 * 推导单个账户当前余额：
 *   当前余额 = 期初余额 + 收入 − 支出 + 转入 − 转出。
 * 转账为双边记账：accountId 为转出方（减），targetAccountId 为转入方（加）。
 * 多币种不在此折算；调用方需保证同币种账户与流水口径一致。
 */
export function accountBalance(opening: number, txs: BalanceTxLike[], accountId: string): number {
  let delta = 0;
  for (const t of txs) {
    if (t.type === "income" && t.accountId === accountId) {
      delta += t.amount;
    } else if (t.type === "expense" && t.accountId === accountId) {
      delta -= t.amount;
    } else if (t.type === "transfer") {
      if (t.accountId === accountId) delta -= t.amount;
      if (t.targetAccountId === accountId) delta += t.amount;
    }
  }
  return round2(opening + delta);
}

export interface AssetFormInput {
  name: string;
  category: AssetCategory;
  amount: number;
  currency: string;
  valuationDate: string | null;
  sourceAccountId: string | null;
  note: string;
}

export interface LiabilityFormInput {
  name: string;
  category: LiabilityCategory;
  amount: number;
  currency: string;
  dueDate: string | null;
  note: string;
}
