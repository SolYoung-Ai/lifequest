import { describe, it, expect } from "vitest";
import { parseDraftPayload, draftPayloadValid } from "./draft";

describe("parseDraftPayload AI 文本 → 草稿负载", () => {
  it("首行为标题，其余行为说明，去除列表前缀", () => {
    const p = parseDraftPayload("- 完成本周复盘\n- 整理三条下一步行动", "quest");
    expect(p.title).toBe("完成本周复盘");
    expect(p.description).toBe("整理三条下一步行动");
  });
  it("skill 类草稿补默认类别", () => {
    const p = parseDraftPayload("练习剪辑", "skill");
    expect(p.category).toBe("自定义");
  });
  it("空文本标题为空", () => {
    expect(parseDraftPayload("   ", "goal").title).toBe("");
  });
});

describe("draftPayloadValid 草稿可用性", () => {
  it("有非空标题才可用", () => {
    expect(draftPayloadValid({ title: "练出薄肌" })).toBe(true);
    expect(draftPayloadValid({ title: "   " })).toBe(false);
    expect(draftPayloadValid({ title: "" })).toBe(false);
  });
});
