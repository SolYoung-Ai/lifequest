import { describe, it, expect } from "vitest";
import { skillCategoryMatches } from "./domain";

describe("skillCategoryMatches 类别宽松匹配", () => {
  it("包含关键词即命中", () => {
    expect(skillCategoryMatches("创造", "创造")).toBe(true);
    expect(skillCategoryMatches("健康养生", "健康")).toBe(true);
  });
  it("类别为空或不匹配返回 false", () => {
    expect(skillCategoryMatches(null, "学习")).toBe(false);
    expect(skillCategoryMatches(undefined, "学习")).toBe(false);
    expect(skillCategoryMatches("事业", "学习")).toBe(false);
  });
});
