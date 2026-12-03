import { describe, it, expect } from "vitest";
import { rewardIsValid, dayKey, isWeekend } from "./domain";

describe("rewardIsValid 奖励白名单", () => {
  it("每日挑战合法 XP 奖励", () => {
    expect(rewardIsValid("daily_challenge", { xp: 15 })).toBe(true);
  });
  it("XP 超过类型上限拒绝", () => {
    expect(rewardIsValid("daily_challenge", { xp: 999 })).toBe(false);
  });
  it("负数值拒绝", () => {
    expect(rewardIsValid("daily_challenge", { xp: -5 })).toBe(false);
    expect(rewardIsValid("weekend", { gold: -1 })).toBe(false);
  });
  it("非隐藏成就类型不得附带成就奖励", () => {
    expect(
      rewardIsValid("daily_challenge", { achievement: { title: "某成就" } }),
    ).toBe(false);
  });
  it("隐藏成就类型必须给成就，且标题非空", () => {
    expect(rewardIsValid("hidden_achievement", {})).toBe(false);
    expect(
      rewardIsValid("hidden_achievement", { achievement: { title: "  " } }),
    ).toBe(false);
    expect(
      rewardIsValid("hidden_achievement", { achievement: { title: "专属徽章" } }),
    ).toBe(true);
  });
  it("周末任务合法金币奖励", () => {
    expect(rewardIsValid("weekend", { gold: 20 })).toBe(true);
    expect(rewardIsValid("weekend", { gold: 21 })).toBe(false);
  });
});

describe("dayKey / isWeekend", () => {
  it("dayKey 输出 YYYY-MM-DD", () => {
    expect(dayKey(new Date(2026, 11, 3))).toBe("2026-12-03");
  });
  it("周六 / 周日为周末", () => {
    expect(isWeekend(new Date(2026, 11, 5))).toBe(true); // 周六
    expect(isWeekend(new Date(2026, 11, 6))).toBe(true); // 周日
    expect(isWeekend(new Date(2026, 11, 3))).toBe(false); // 周四
  });
});
