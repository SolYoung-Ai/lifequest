import { createSupabaseServer } from "@/server/supabase/server";
import type {
  EventOptionDTO,
  QuestOptionDTO,
  SkillBoardDTO,
  SkillDTO,
  SkillRecordDTO,
  SkillState,
} from "@/lib/skills/domain";

/**
 * SKILLS 看板数据装配：读取当前登录用户的技能、父子层级、前置关系、
 * 成长记录、关联任务与人生事件，在服务端组装后下发给前端。
 *
 * 说明：等级 / 经验 / 状态均取自库中真实行；成长证据来自 skill_records，
 * 前端不据此自动推算「已掌握」，掌握状态只能由用户明确确认或证据动作写入。
 */

type SkillRow = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  level: number;
  xp: number;
  mastery: string;
  state: string;
  parent_skill_id: string | null;
  learning_goal: string | null;
  unlock_condition: string | null;
  position: { x?: number; y?: number } | null;
  created_at: string;
};

type RelationRow = { source_skill_id: string; target_skill_id: string; relation: string };
type RecordRow = { id: string; skill_id: string; change_type: string; amount: number; note: string | null; recorded_at: string };
type QuestRow = { id: string; title: string; status: string; skill_id: string | null };
type EventRow = { id: string; title: string; occurred_at: string };
type EventRelationRow = { source_id: string; target_id: string };

function asState(value: string): SkillState {
  return value === "exploring" || value === "learning" || value === "mastered" || value === "locked"
    ? value
    : "exploring";
}

export async function getSkillBoard(): Promise<SkillBoardDTO | null> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [
    { data: skillRows },
    { data: relationRows },
    { data: recordRows },
    { data: questRows },
    { data: eventRows },
    { data: eventRelationRows },
  ] = await Promise.all([
    supabase.from("skills").select("*").eq("user_id", user.id),
    supabase.from("skill_relations").select("source_skill_id, target_skill_id, relation").eq("user_id", user.id),
    supabase.from("skill_records").select("id, skill_id, change_type, amount, note, recorded_at").eq("user_id", user.id),
    supabase.from("quests").select("id, title, status, skill_id").eq("user_id", user.id),
    supabase.from("life_events").select("id, title, occurred_at").eq("user_id", user.id),
    supabase
      .from("entity_relations")
      .select("source_id, target_id")
      .eq("user_id", user.id)
      .eq("source_type", "skill")
      .eq("target_type", "life_event"),
  ]);

  const skills: SkillRow[] = skillRows ?? [];
  const relations: RelationRow[] = relationRows ?? [];
  const records: RecordRow[] = recordRows ?? [];
  const quests: QuestRow[] = questRows ?? [];
  const events: EventRow[] = eventRows ?? [];
  const eventRelations: EventRelationRow[] = eventRelationRows ?? [];

  const prereqBySource = new Map<string, string[]>();
  for (const rel of relations) {
    const list = prereqBySource.get(rel.source_skill_id) ?? [];
    if (!list.includes(rel.target_skill_id)) list.push(rel.target_skill_id);
    prereqBySource.set(rel.source_skill_id, list);
  }

  const eventsBySkill = new Map<string, string[]>();
  for (const rel of eventRelations) {
    const list = eventsBySkill.get(rel.source_id) ?? [];
    if (!list.includes(rel.target_id)) list.push(rel.target_id);
    eventsBySkill.set(rel.source_id, list);
  }

  const questsBySkill = new Map<string, QuestRow[]>();
  for (const quest of quests) {
    if (!quest.skill_id) continue;
    const list = questsBySkill.get(quest.skill_id) ?? [];
    list.push(quest);
    questsBySkill.set(quest.skill_id, list);
  }

  const recordsBySkill = new Map<string, SkillRecordDTO[]>();
  for (const record of records) {
    const dto: SkillRecordDTO = {
      id: record.id,
      changeType: record.change_type,
      amount: record.amount,
      note: record.note,
      recordedAt: record.recorded_at,
    };
    const list = recordsBySkill.get(record.skill_id) ?? [];
    list.push(dto);
    recordsBySkill.set(record.skill_id, list);
  }

  const byParent = new Map<string, SkillRow[]>();
  for (const skill of skills) {
    if (!skill.parent_skill_id) continue;
    const list = byParent.get(skill.parent_skill_id) ?? [];
    list.push(skill);
    byParent.set(skill.parent_skill_id, list);
  }

  function toDTO(skill: SkillRow): SkillDTO {
    const childRows = byParent.get(skill.id) ?? [];
    const children = childRows
      .map(toDTO)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    return {
      id: skill.id,
      name: skill.name,
      category: skill.category,
      description: skill.description,
      level: skill.level,
      xp: skill.xp,
      mastery: skill.mastery,
      state: asState(skill.state),
      parentSkillId: skill.parent_skill_id,
      learningGoal: skill.learning_goal,
      unlockCondition: skill.unlock_condition,
      linkedQuestIds: (questsBySkill.get(skill.id) ?? []).map((q) => q.id),
      linkedEventIds: eventsBySkill.get(skill.id) ?? [],
      prerequisiteIds: prereqBySource.get(skill.id) ?? [],
      children,
      records: (recordsBySkill.get(skill.id) ?? []).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)),
      createdAt: skill.created_at,
    };
  }

  const parentIds = new Set(skills.map((s) => s.parent_skill_id).filter(Boolean) as string[]);
  const roots = skills
    .filter((s) => !parentIds.has(s.id))
    .map(toDTO)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const questOptions: QuestOptionDTO[] = quests.map((q) => ({ id: q.id, title: q.title, status: q.status }));
  const eventOptions: EventOptionDTO[] = events.map((e) => ({ id: e.id, title: e.title, occurredAt: e.occurred_at }));
  const categorySet = new Set<string>();
  for (const s of skills) if (s.category) categorySet.add(s.category);

  return {
    skills: roots,
    quests: questOptions,
    events: eventOptions,
    categories: Array.from(categorySet).sort(),
  };
}
