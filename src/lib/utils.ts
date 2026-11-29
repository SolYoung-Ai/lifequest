/** 合并 className，过滤空值。 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** 经验/百分比 clamp 到 0–100。 */
export function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}
