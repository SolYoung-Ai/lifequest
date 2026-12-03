import { describe, it, expect } from "vitest";
import { parseBackup } from "./backup";

describe("parseBackup 备份解析与校验", () => {
  it("解析新格式 { meta, data } 备份包", () => {
    const pkg = {
      meta: { app: "LifeX", formatVersion: 1, exportedAt: "2026-12-03T00:00:00.000Z" },
      data: { goals: [{ id: "g1" }], quests: [] },
    };
    expect(parseBackup(pkg)).toEqual({ goals: [{ id: "g1" }], quests: [] });
  });

  it("兼容旧格式纯表结构对象", () => {
    expect(parseBackup({ goals: [{ id: "g1" }] })).toEqual({ goals: [{ id: "g1" }] });
  });

  it("拒绝 null / 非对象输入", () => {
    expect(() => parseBackup(null)).toThrow();
    expect(() => parseBackup("not-json")).toThrow();
    expect(() => parseBackup(42)).toThrow();
  });

  it("拒绝不属于 LifeX 的备份包", () => {
    expect(() => parseBackup({ meta: { app: "OtherApp" }, data: {} })).toThrow(/LifeX/);
  });

  it("拒绝字段不是数组的损坏文件", () => {
    expect(() => parseBackup({ goals: "oops" })).toThrow(/数组/);
  });
});
