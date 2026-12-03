import { describe, it, expect } from "vitest";
import { conditionMet } from "./domain";

const profile = { level: 3, achievementCodes: ["first_quest"] };

describe("conditionMet 商店解锁条件", () => {
  it("无条件视为满足", () => {
    expect(conditionMet(null, profile)).toBe(true);
    expect(conditionMet({}, profile)).toBe(true);
  });
  it("等级不足不满足", () => {
    expect(conditionMet({ requiredLevel: 5 }, profile)).toBe(false);
  });
  it("缺指定成就不满足", () => {
    expect(conditionMet({ requiredAchievement: "rare_code" }, profile)).toBe(false);
  });
  it("等级与成就同时满足才通过", () => {
    expect(conditionMet({ requiredLevel: 3, requiredAchievement: "first_quest" }, profile)).toBe(true);
  });
});
