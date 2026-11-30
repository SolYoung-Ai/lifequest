/**
 * ARCHIVE 人生存档领域模型（纯类型与静态文案，不含数据读写）。
 *
 * 存档以时间线记录重要经历：事件分类、发生时间、文字记录、图片附件、关联对象；
 * 支持按年份、月份、类型筛选。所有事件均为当前登录用户的真实行数据。
 */

export const EVENT_TYPES = ["journal", "event", "experience", "lesson"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  journal: "日记",
  event: "事件",
  experience: "经历",
  lesson: "复盘",
};

export interface ArchiveRelation {
  type: "goal" | "skill" | "quest" | "achievement" | "life_event";
  id: string;
  title: string;
}

export interface ArchiveAttachment {
  id: string;
  url: string;
  caption: string | null;
}

/** 服务端组装后下发的存档事件。 */
export interface ArchiveEventDTO {
  id: string;
  title: string;
  entryType: EventType;
  reflection: string | null;
  mood: string | null;
  occurredAt: string;
  tags: string[];
  attachments: ArchiveAttachment[];
  relations: ArchiveRelation[];
}

/** 存档事件表单入参（标签为逗号分隔字符串；imagePaths 为已上传到 Storage 的对象路径）。 */
export interface EventFormInput {
  title: string;
  entryType: EventType;
  reflection: string;
  mood: string;
  occurredAt: string;
  tags: string;
  imagePaths: string[];
  linked: Record<"goal" | "skill" | "quest" | "achievement" | "life_event", string[]>;
}

export interface ArchiveOption {
  id: string;
  title: string;
}

export interface ArchiveBoardDTO {
  events: ArchiveEventDTO[];
  goals: ArchiveOption[];
  skills: ArchiveOption[];
  quests: ArchiveOption[];
  achievements: ArchiveOption[];
  eventOptions: ArchiveOption[];
}
