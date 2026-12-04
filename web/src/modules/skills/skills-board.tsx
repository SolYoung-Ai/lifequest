import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, GitBranch, CheckCircle2 } from "lucide-react";
import {
  STATE_LABEL,
  STATE_TONE,
  MASTERY_LABEL,
  type SkillDTO,
  type SkillBoardDTO,
} from "@/lib/skills/domain";
import { getSkillBoard, removeSkill } from "@/storage/services";
import { Button, Badge, EmptyState, Card, CardBody, LoadError } from "@/components/ui";
import { SkillFormDialog } from "./skill-form-dialog";

export function SkillsBoard() {
  const [board, setBoard] = useState<SkillBoardDTO | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SkillDTO | null>(null);
  const [deleting, setDeleting] = useState<SkillDTO | null>(null);
  const [parentSkill, setParentSkill] = useState<SkillDTO | null>(null);
  const [loadError, setLoadError] = useState(false);

  async function reload() {
    try {
      setBoard(await getSkillBoard());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  function openCreate(parent: SkillDTO | null) {
    setEditing(null);
    setParentSkill(parent);
    setFormOpen(true);
  }

  function openEdit(skill: SkillDTO) {
    setEditing(skill);
    setParentSkill(null);
    setFormOpen(true);
  }

  async function handleDelete() {
    if (!deleting) return;
    await removeSkill(deleting.id);
    setDeleting(null);
    await reload();
  }

  if (loadError) return <LoadError onRetry={reload} />;
  if (!board) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">技能树</h1>
          <p className="mt-0.5 text-xs text-muted">四态：未探索、学习中、已掌握、锁定；成长记录沉淀在每个技能下。</p>
        </div>
        <Button size="sm" onClick={() => openCreate(null)}>
          <Plus className="h-4 w-4" /> 新建技能
        </Button>
      </div>

      {board.skills.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title="还没有技能"
          description="把你想打磨的能力登记为技能，逐步投入并记录成长。"
          action={
            <Button size="sm" onClick={() => openCreate(null)}>
              <Plus className="h-4 w-4" /> 创建第一个技能
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {board.skills.map((skill) => (
            <SkillNode
              key={skill.id}
              skill={skill}
              depth={0}
              onEdit={openEdit}
              onDelete={setDeleting}
              onAddChild={(s) => openCreate(s)}
            />
          ))}
        </div>
      )}

      <SkillFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        parent={parentSkill}
        skills={board.skills}
        onSaved={async () => {
          setFormOpen(false);
          setEditing(null);
          setParentSkill(null);
          await reload();
        }}
      />

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDeleting(null)} aria-hidden />
          <Card className="relative w-full max-w-md">
            <CardBody className="space-y-4">
              <h2 className="text-sm font-bold text-text">删除技能</h2>
              <p className="text-xs text-muted">删除「{deleting.name}」及其子技能与成长记录。</p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDeleting(null)}>
                  取消
                </Button>
                <Button variant="ghost" onClick={handleDelete}>
                  确认删除
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}

interface SkillNodeProps {
  skill: SkillDTO;
  depth: number;
  onEdit: (skill: SkillDTO) => void;
  onDelete: (skill: SkillDTO) => void;
  onAddChild: (skill: SkillDTO) => void;
}

function SkillNode({ skill, depth, onEdit, onDelete, onAddChild }: SkillNodeProps) {
  return (
    <div className="space-y-3" style={{ marginLeft: depth * 16 }}>
      <Card>
        <CardBody className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-semibold text-text">{skill.name}</h4>
                <Badge tone={STATE_TONE[skill.state]}>{STATE_LABEL[skill.state]}</Badge>
                <Badge tone="muted">{MASTERY_LABEL[skill.mastery] ?? skill.mastery}</Badge>
                {skill.category && <span className="text-xs text-muted">{skill.category}</span>}
              </div>
              {skill.description && <p className="text-xs text-muted">{skill.description}</p>}
              <div className="flex flex-wrap gap-x-4 text-xs text-muted">
                <span className="num">Lv.{skill.level}</span>
                <span className="num">{skill.xp} XP</span>
                <span>记录 {skill.records.length}</span>
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={() => onAddChild(skill)} aria-label="添加子技能" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-primary">
                <Plus className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onEdit(skill)} aria-label="编辑" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-text">
                <Pencil className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onDelete(skill)} aria-label="删除" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-down">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          {skill.state === "mastered" && (
            <div className="inline-flex items-center gap-1 text-xs text-up">
              <CheckCircle2 className="h-3.5 w-3.5" /> 已掌握
            </div>
          )}
        </CardBody>
      </Card>
      {skill.children.map((child) => (
        <SkillNode key={child.id} skill={child} depth={depth + 1} onEdit={onEdit} onDelete={onDelete} onAddChild={onAddChild} />
      ))}
    </div>
  );
}
