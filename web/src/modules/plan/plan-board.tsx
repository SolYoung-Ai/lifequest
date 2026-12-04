import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, FolderTree } from "lucide-react";
import {
  TIER_LABEL,
  TIER_BADGE_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  PRIORITY_LABEL,
  type GoalDTO,
  type GoalBoardDTO,
} from "@/lib/plan/domain";
import { getGoalBoard, removeGoal } from "@/storage/services";
import { Button, Badge, EmptyState, Progress, Card, CardBody, LoadError } from "@/components/ui";
import { GoalFormDialog } from "./goal-form-dialog";
import { fmtDate } from "@/lib/format";

export function PlanBoard() {
  const [board, setBoard] = useState<GoalBoardDTO | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GoalDTO | null>(null);
  const [parent, setParent] = useState<GoalDTO | null>(null);
  const [deleting, setDeleting] = useState<GoalDTO | null>(null);
  const [loadError, setLoadError] = useState(false);

  async function reload() {
    try {
      setBoard(await getGoalBoard());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  function openCreate(p: GoalDTO | null) {
    setEditing(null);
    setParent(p);
    setFormOpen(true);
  }

  function openEdit(goal: GoalDTO) {
    setEditing(goal);
    setParent(null);
    setFormOpen(true);
  }

  async function handleDelete() {
    if (!deleting) return;
    await removeGoal(deleting.id);
    setDeleting(null);
    await reload();
  }

  if (loadError) return <LoadError onRetry={reload} />;
  if (!board) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">人生规划</h1>
          <p className="mt-0.5 text-xs text-muted">四级结构：人生愿景 → 长期目标 → 阶段里程碑 → 行动计划。</p>
        </div>
        <Button size="sm" onClick={() => openCreate(null)}>
          <Plus className="h-4 w-4" /> 新建目标
        </Button>
      </div>

      {board.goals.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title="还没有人生目标"
          description="先写下你的人生愿景，再向下拆解为长期目标、里程碑与行动计划。"
          action={
            <Button size="sm" onClick={() => openCreate(null)}>
              <Plus className="h-4 w-4" /> 创建第一个目标
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {board.goals.map((goal) => (
            <GoalNode
              key={goal.id}
              goal={goal}
              depth={0}
              onEdit={openEdit}
              onDelete={setDeleting}
              onAddChild={(g) => openCreate(g)}
            />
          ))}
        </div>
      )}

      <GoalFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        parent={parent}
        goals={board.goals}
        onSaved={async () => {
          setFormOpen(false);
          setEditing(null);
          setParent(null);
          await reload();
        }}
      />

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDeleting(null)} aria-hidden />
          <Card className="relative w-full max-w-md">
            <CardBody className="space-y-4">
              <h2 className="text-sm font-bold text-text">删除目标</h2>
              <p className="text-xs text-muted">
                删除「{deleting.title}」及其全部子目标；关联任务与技能不会被删除。
              </p>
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

interface GoalNodeProps {
  goal: GoalDTO;
  depth: number;
  onEdit: (goal: GoalDTO) => void;
  onDelete: (goal: GoalDTO) => void;
  onAddChild: (goal: GoalDTO) => void;
}

function GoalNode({ goal, depth, onEdit, onDelete, onAddChild }: GoalNodeProps) {
  return (
    <div className="space-y-3" style={{ marginLeft: depth * 16 }}>
      <Card>
        <CardBody className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-semibold text-text">{goal.title}</h4>
                <Badge tone={TIER_BADGE_TONE[goal.tier]}>{TIER_LABEL[goal.tier]}</Badge>
                <Badge tone={STATUS_TONE[goal.status]}>{STATUS_LABEL[goal.status]}</Badge>
                <span className="text-xs text-muted">优先级 {goal.priority} · {PRIORITY_LABEL[goal.priority]}</span>
              </div>
              {goal.description && <p className="text-xs text-muted">{goal.description}</p>}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <span>开始 {fmtDate(goal.startDate)}</span>
                <span>截止 {fmtDate(goal.targetDate)}</span>
                <span className="num">任务 {goal.questDone}/{goal.questTotal}</span>
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={() => onAddChild(goal)} aria-label="添加子目标" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-primary">
                <Plus className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onEdit(goal)} aria-label="编辑" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-text">
                <Pencil className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onDelete(goal)} aria-label="删除" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-down">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <Progress value={goal.progress} tone="primary" size="sm" />
        </CardBody>
      </Card>
      {goal.children.map((child) => (
        <GoalNode key={child.id} goal={child} depth={depth + 1} onEdit={onEdit} onDelete={onDelete} onAddChild={onAddChild} />
      ))}
    </div>
  );
}
