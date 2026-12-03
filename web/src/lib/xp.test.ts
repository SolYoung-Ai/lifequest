import { describe, it, expect } from "vitest";
import { levelFromXp } from "./xp";

describe("levelFromXp 等级公式（与云端 floor(xp/100)+1 一致）", () => {
  it("0 XP 为 Lv.1", () => expect(levelFromXp(0)).toBe(1));
  it("99 XP 仍 Lv.1", () => expect(levelFromXp(99)).toBe(1));
  it("100 XP 进 Lv.2", () => expect(levelFromXp(100)).toBe(2));
  it("110 XP 为 Lv.2", () => expect(levelFromXp(110)).toBe(2));
  it("200 XP 为 Lv.3", () => expect(levelFromXp(200)).toBe(3));
  it("负数与非有限值兜底为 Lv.1", () => {
    expect(levelFromXp(-50)).toBe(1);
    expect(levelFromXp(Number.NaN)).toBe(1);
  });
});
