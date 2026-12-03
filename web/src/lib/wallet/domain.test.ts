import { describe, it, expect } from "vitest";
import {
  round2,
  formatMoney,
  summarizeByCurrency,
  monthlySummary,
  accountBalance,
} from "./domain";

describe("round2 两位小数精度", () => {
  it("消除 0.1+0.2 浮点尾差", () => expect(round2(0.1 + 0.2)).toBe(0.3));
  it("四舍五入到分", () => {
    expect(round2(1234.565)).toBe(1234.57);
    expect(round2(10)).toBe(10);
  });
});

describe("formatMoney", () => {
  it("两位小数千分位", () => expect(formatMoney(1234567.8)).toBe("1,234,567.80"));
  it("负数带符号", () => expect(formatMoney(-50.3, "CNY")).toBe("-50.30 CNY"));
});

describe("summarizeByCurrency 净资产口径", () => {
  it("账户 + 未挂账户资产 − 负债 = 净资产，挂账户资产不重复计", () => {
    const rows = summarizeByCurrency(
      [{ currency: "CNY", balance: 5000 }],
      [
        { currency: "CNY", amount: 800000, sourceAccountId: null }, // 未挂账户
        { currency: "CNY", amount: 3000, sourceAccountId: "acc-1" }, // 已挂账户，不重复计
      ],
      [{ currency: "CNY", amount: 300000 }],
    );
    const cny = rows.find((r) => r.currency === "CNY")!;
    expect(cny.accounts).toBe(5000);
    expect(cny.assets).toBe(800000);
    expect(cny.assetsReused).toBe(3000);
    expect(cny.liabilities).toBe(300000);
    expect(cny.netWorth).toBe(5000 + 800000 - 300000);
  });

  it("多币种独立汇总，不跨币种折算", () => {
    const rows = summarizeByCurrency(
      [
        { currency: "CNY", balance: 5000 },
        { currency: "USD", balance: 100 },
      ],
      [],
      [],
    );
    const cny = rows.find((r) => r.currency === "CNY")!;
    const usd = rows.find((r) => r.currency === "USD")!;
    expect(cny.netWorth).toBe(5000);
    expect(usd.netWorth).toBe(100);
    // 不出现 CNY/USD 混合净额
    expect(rows.map((r) => r.currency).sort()).toEqual(["CNY", "USD"]);
  });
});

describe("monthlySummary 近 N 月收支", () => {
  const now = new Date().toISOString();
  it("收入/支出/净额按币种分开，转账不计入收支", () => {
    const out = monthlySummary([
      { type: "income", amount: 3000, currency: "CNY", occurredAt: now },
      { type: "expense", amount: 1200, currency: "CNY", occurredAt: now },
      { type: "transfer", amount: 200, currency: "CNY", occurredAt: now },
    ]);
    const cur = out.CNY;
    const last = cur[cur.length - 1];
    expect(last.income).toBe(3000);
    expect(last.expense).toBe(1200);
    expect(last.net).toBe(1800);
  });

  it("无数据月份也补空壳", () => {
    const out = monthlySummary([], 6);
    expect(out).toEqual({});
    const withData = monthlySummary(
      [{ type: "income", amount: 100, currency: "USD", occurredAt: now }],
      6,
    );
    expect(withData.USD).toHaveLength(6);
  });
});

describe("accountBalance 余额联动推导", () => {
  it("期初 + 收入 − 支出", () => {
    expect(
      accountBalance(1000, [
        { type: "income", accountId: "a", targetAccountId: null, amount: 300 },
        { type: "expense", accountId: "a", targetAccountId: null, amount: 120 },
      ], "a"),
    ).toBe(1180);
  });

  it("转账双边记账：转出方减、转入方加", () => {
    const txs = [
      { type: "transfer" as const, accountId: "a", targetAccountId: "b", amount: 200 },
    ];
    expect(accountBalance(500, txs, "a")).toBe(300);
    expect(accountBalance(0, txs, "b")).toBe(200);
  });

  it("与本账户无关的流水不计入", () => {
    expect(
      accountBalance(100, [
        { type: "income", accountId: "other", targetAccountId: null, amount: 999 },
        { type: "expense", accountId: "other", targetAccountId: null, amount: 50 },
      ], "a"),
    ).toBe(100);
  });

  it("结果两位小数，消除浮点尾差", () => {
    expect(
      accountBalance(0, [
        { type: "income", accountId: "a", targetAccountId: null, amount: 0.1 },
        { type: "income", accountId: "a", targetAccountId: null, amount: 0.2 },
      ], "a"),
    ).toBe(0.3);
  });
});
