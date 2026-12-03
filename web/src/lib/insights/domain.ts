/**
 * INSIGHTS 人生洞察领域模型（纯类型，不含数据读写）。
 *
 * 所有统计数字均由本地读取真实行数据后聚合；界面不推算、不写死任何指标。
 * 无数据时按 hasAnyData 展示空状态。
 */

export interface SkillStateCount {
  key: string;
  label: string;
  count: number;
}

export interface InsightsStats {
  totalXp: number;
  level: number;
  goalsActive: number;
  goalsAchieved: number;
  goalsArchived: number;
  skillCount: number;
  skillStateDistribution: SkillStateCount[];
  achievementCount: number;
  questTotal: number;
  questDone: number;
  questOpen: number;
  questAbandoned: number;
  eventCount: number;
}

/** 月度趋势点：key=YYYY-MM，label 为中文月份。 */
export interface MonthPoint {
  key: string;
  label: string;
  xp: number;
  events: number;
}

export interface SkillGrowthPoint {
  key: string;
  label: string;
  gain: number;
}

export interface ReviewSummary {
  period: string;
  xp: number;
  questsDone: number;
  events: number;
  goalsAchieved: number;
}

export interface GoalBreakdown {
  active: number;
  achieved: number;
  archived: number;
  total: number;
}

export interface InsightsBoardDTO {
  stats: InsightsStats;
  xpTrend: MonthPoint[];
  skillGrowth: SkillGrowthPoint[];
  goalBreakdown: GoalBreakdown;
  monthlyReview: ReviewSummary;
  yearlyReview: ReviewSummary;
  hasAnyData: boolean;
}

/**
 * 年度人生回顾：所有数字来自本地真实行数据聚合。
 * 流水 / 收支类维度无记录时返回 null（不填看似真实的 0）；
 * 计数类维度返回真实 0。period 注明统计时间范围。
 */
export interface YearReviewDTO {
  period: { year: number; start: string; end: string };
  hasAnyData: boolean;
  hasFinance: boolean;
  questsDone: number;
  /** 本年获得经验；无记录为 null。 */
  xpTotal: number | null;
  /** 本年获得金币；无记录为 null。 */
  goldEarned: number | null;
  skillCount: number;
  /** 本年有记录的技能清单。 */
  skillGrowth: { skillId: string; name: string }[];
  achievementsUnlocked: number;
  lifeEvents: number;
  goalsAchieved: number;
  goalsActive: number;
  /** 收入合计；无财务记录为 null。 */
  incomeTotal: number | null;
  /** 支出合计；无财务记录为 null。 */
  expenseTotal: number | null;
  currency: string | null;
}
