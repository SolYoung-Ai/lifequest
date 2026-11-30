/**
 * INSIGHTS 人生洞察领域模型（纯类型，不含数据读写）。
 *
 * 所有统计数字均由服务端读取真实库行后聚合；前端不推算、不写死任何指标。
 * 无数据时前端按 hasAnyData 展示空状态。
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
