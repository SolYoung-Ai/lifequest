/**
 * 经验值 → 等级的统一口径。
 *
 * 规则：每 100 XP 升一级，0 XP 为 Lv1，满 100 XP 进 Lv2，依此类推。
 * 公式：max(1, floor(xp / 100) + 1)。
 *
 * 注意：档案/任务 RPC（supabase/migrations/0007）在数据库侧执行，无法调用本
 * TS 函数，其 SQL 公式 `greatest(1, floor(xp / 100) + 1)` 必须与本函数保持一致；
 * 若调整口径，需同步修改迁移 SQL。
 */
export function levelFromXp(xp: number): number {
  const safe = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  return Math.max(1, Math.floor(safe / 100) + 1);
}
