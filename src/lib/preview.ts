/**
 * ⚠️ 开发预览数据（DEV PREVIEW ONLY）
 * ---------------------------------------------------------------
 * 本文件仅用于阶段 1 的前端骨架与视觉原型展示，与真实业务数据完全隔离。
 * 阶段 2 接入 Supabase 后，页面将改为读取服务端真实数据，本文件随之移除
 * 或降级为空态兜底。禁止把这里的样例当作正式业务功能或持久化数据。
 */

export interface PreviewProfile {
  name: string;
  title: string;
  level: number;
  xp: number;
  xpToNext: number;
  mainQuest: string;
  location: string;
}

export const previewProfile: PreviewProfile = {
  name: "Sol Young",
  title: "探索者",
  level: 12,
  xp: 3280,
  xpToNext: 4000,
  mainQuest: "在杭州建立稳定的创作与产品系统",
  location: "杭州",
};

export type PreviewQuestStatus = "open" | "in_progress" | "done";

export interface PreviewQuest {
  id: string;
  title: string;
  category: string;
  difficulty: "easy" | "normal" | "hard";
  xp: number;
  due: string;
  status: PreviewQuestStatus;
}

export const previewQuests: PreviewQuest[] = [
  { id: "q1", title: "完成本周内容选题与脚本", category: "创作", difficulty: "normal", xp: 120, due: "今天", status: "in_progress" },
  { id: "q2", title: "梳理产品路线图并写入规划", category: "产品", difficulty: "hard", xp: 180, due: "明天", status: "open" },
  { id: "q3", title: "力量训练 45 分钟", category: "健康", difficulty: "easy", xp: 80, due: "今天", status: "open" },
  { id: "q4", title: "读完《深度工作》第三章并做笔记", category: "学习", difficulty: "normal", xp: 100, due: "昨天", status: "done" },
];

export interface PreviewSkill {
  name: string;
  level: number;
  progress: number;
  mastery: string;
}

export const previewSkills: PreviewSkill[] = [
  { name: "内容编导", level: 9, progress: 64, mastery: "熟练" },
  { name: "视觉剪辑", level: 8, progress: 48, mastery: "熟练" },
  { name: "产品设计", level: 6, progress: 72, mastery: "进阶" },
  { name: "英语表达", level: 5, progress: 35, mastery: "入门" },
];

export interface PreviewAchievement {
  title: string;
  tier: "bronze" | "silver" | "gold";
  unlockedAt: string;
}

export const previewAchievements: PreviewAchievement[] = [
  { title: "连续打卡 7 天", tier: "bronze", unlockedAt: "3 天前" },
  { title: "技能突破 Lv.8", tier: "silver", unlockedAt: "1 周前" },
  { title: "完成首个长期目标", tier: "gold", unlockedAt: "2 周前" },
];

export interface PreviewTimeline {
  id: string;
  event: string;
  detail: string;
  time: string;
  type: "quest" | "skill" | "achievement" | "archive";
}

export const previewTimeline: PreviewTimeline[] = [
  { id: "t1", event: "任务完成", detail: "读完《深度工作》第三章并做笔记", time: "昨天 22:14", type: "quest" },
  { id: "t2", event: "技能成长", detail: "内容编导 经验 +120", time: "昨天 20:02", type: "skill" },
  { id: "t3", event: "成就解锁", detail: "连续打卡 7 天", time: "3 天前", type: "achievement" },
  { id: "t4", event: "存档记录", detail: "写下本周复盘与反思", time: "1 周前", type: "archive" },
];
