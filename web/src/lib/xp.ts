/**
 * 经验值 → 等级的统一口径。
 *
 * 规则：每 100 XP 升一级，0 XP 为 Lv1，满 100 XP 进 Lv2，依此类推。
 * 公式：max(1, floor(xp / 100) + 1)。本地领奖事务必须与本口径一致。
 */
export function levelFromXp(xp: number): number {
  const safe = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  return Math.max(1, Math.floor(safe / 100) + 1);
}
