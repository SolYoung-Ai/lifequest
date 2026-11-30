"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  type Edge,
} from "@xyflow/react";
import { Plus, GitBranch, ChevronDown, ChevronRight } from "lucide-react";
import type { SkillBoardDTO, SkillDTO } from "@/lib/skills/domain";
import { deleteSkillAction, updateSkillPositionAction } from "@/server/skills/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { STATE_LABEL, STATE_TONE, MASTERY_LABEL } from "@/lib/skills/domain";
import { SkillNode, type SkillNodeType } from "./skill-node";
import { SkillFormDialog } from "./skill-form-dialog";
import { SkillDetailPanel } from "./skill-detail-panel";

const nodeTypes = { skill: SkillNode };

interface SkillTreeViewProps {
  board: SkillBoardDTO;
}

function flatten(roots: SkillDTO[]): SkillDTO[] {
  const out: SkillDTO[] = [];
  const walk = (nodes: SkillDTO[]) => {
    for (const n of nodes) {
      out.push(n);
      walk(n.children);
    }
  };
  walk(roots);
  return out;
}

/** 计算层级布局：按深度分行，同层横向排列。 */
function computeLayout(roots: SkillDTO[]): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  let cursor = 0;
  const walk = (node: SkillDTO, depth: number): number => {
    const childXs = node.children.map((c) => walk(c, depth + 1));
    let x: number;
    if (childXs.length > 0) {
      x = (childXs[0] + childXs[childXs.length - 1]) / 2;
    } else {
      x = cursor;
      cursor += 220;
    }
    pos.set(node.id, { x, y: depth * 150 });
    return x;
  };
  roots.forEach((r) => walk(r, 0));
  return pos;
}

function SkillTreeCanvas({ board }: SkillTreeViewProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SkillDTO | null>(null);
  const [deleting, setDeleting] = useState<SkillDTO | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [deletePending, startDelete] = useTransition();

  const allSkills = useMemo(() => flatten(board.skills), [board.skills]);
  const selectedSkill = allSkills.find((s) => s.id === selectedId) ?? null;

  const questTitle = useMemo(() => new Map(board.quests.map((q) => [q.id, q.title])), [board.quests]);
  const eventTitle = useMemo(() => new Map(board.events.map((e) => [e.id, e.title])), [board.events]);

  const visibleSkills = useMemo(() => {
    const visible: SkillDTO[] = [];
    const walk = (nodes: SkillDTO[]) => {
      for (const node of nodes) {
        visible.push(node);
        if (!collapsed.has(node.id)) walk(node.children);
      }
    };
    walk(board.skills);
    return visible;
  }, [board.skills, collapsed]);

  const visibleIds = useMemo(() => new Set(visibleSkills.map((s) => s.id)), [visibleSkills]);

  const nodes = useMemo<SkillNodeType[]>(() => {
    const layout = computeLayout(board.skills);
    return visibleSkills.map((skill) => ({
      id: skill.id,
      type: "skill",
      position: layout.get(skill.id) ?? { x: 0, y: 0 },
      data: {
        name: skill.name,
        category: skill.category,
        level: skill.level,
        xp: skill.xp,
        mastery: skill.mastery,
        state: skill.state,
        hasChildren: skill.children.length > 0,
        collapsed: collapsed.has(skill.id),
        onToggleCollapse: (id: string) => {
          setCollapsed((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          });
        },
      },
    }));
  }, [visibleSkills, board.skills, collapsed]);

  const edges = useMemo<Edge[]>(() => {
    const parentEdges: Edge[] = [];
    for (const skill of visibleSkills) {
      for (const child of skill.children) {
        if (!visibleIds.has(child.id)) continue;
        parentEdges.push({
          id: `tree-${skill.id}-${child.id}`,
          source: skill.id,
          target: child.id,
          style: { stroke: "#B8A48C", strokeWidth: 1.5 },
        });
      }
    }
    const prereqEdges: Edge[] = [];
    for (const skill of visibleSkills) {
      for (const targetId of skill.prerequisiteIds) {
        if (!visibleIds.has(targetId)) continue;
        prereqEdges.push({
          id: `prereq-${skill.id}-${targetId}`,
          source: skill.id,
          target: targetId,
          style: { stroke: "#9AA7B0", strokeWidth: 1, strokeDasharray: "6 4" },
          label: "前置",
        });
      }
    }
    return [...parentEdges, ...prereqEdges];
  }, [visibleSkills, visibleIds]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(skill: SkillDTO) {
    setEditing(skill);
    setFormOpen(true);
  }

  function handleSaved() {
    setFormOpen(false);
    setEditing(null);
    router.refresh();
  }

  function confirmDelete() {
    if (!deleting) return;
    startDelete(async () => {
      const res = await deleteSkillAction(deleting.id);
      if (res.ok) {
        setDeleting(null);
        setSelectedId(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-ink">技能树</h1>
            <p className="mt-0.5 text-xs text-muted">节点连线展示父子层级与前置关系，支持拖拽、缩放与折叠。</p>
          </div>
          <Button variant="accent" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" /> 新建技能
          </Button>
        </div>

        {allSkills.length === 0 ? (
          <EmptyState
            icon={GitBranch}
            title="还没有技能"
            description="建立你的第一项技能，再逐步拆解父子层级与前置关系。"
            action={
              <Button variant="accent" size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" /> 新建第一项技能
              </Button>
            }
          />
        ) : (
          <>
            {/* 桌面端画布 */}
            <div className="hidden h-[620px] rounded-lg border border-line bg-surface lg:block">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodeClick={(_, node) => setSelectedId(node.id)}
                onNodeDragStop={(_, node) => {
                  void updateSkillPositionAction(node.id, node.position);
                }}
                fitView
                fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
                minZoom={0.4}
                maxZoom={1.6}
                proOptions={{ hideAttribution: true }}
              >
                <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} />
                <Controls position="bottom-left" />
                <MiniMap position="bottom-right" pannable zoomable />
                <Panel position="top-right">
                  <Button variant="outline" size="sm" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" /> 新建
                  </Button>
                </Panel>
              </ReactFlow>
            </div>

            {/* 手机端列表兜底 */}
            <div className="space-y-3 lg:hidden">
              <MobileSkillList
                roots={board.skills}
                collapsed={collapsed}
                onToggleCollapse={(id) =>
                  setCollapsed((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </div>
          </>
        )}
      </div>

      {/* 详情面板 */}
      <aside className="rounded-lg border border-line bg-surface p-5">
        {selectedSkill ? (
          <SkillDetailPanel
            skill={selectedSkill}
            questTitle={questTitle}
            eventTitle={eventTitle}
            onEdit={openEdit}
            onDelete={(skill) => setDeleting(skill)}
            onSaved={() => router.refresh()}
          />
        ) : (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center">
            <GitBranch className="h-6 w-6 text-muted" />
            <p className="text-sm font-medium text-ink">选择一个技能查看详情</p>
            <p className="max-w-xs text-xs text-muted">点击画布节点或列表项，查看等级、经验、关联与成长记录。</p>
          </div>
        )}
      </aside>

      <SkillFormDialog open={formOpen} onClose={() => setFormOpen(false)} board={board} editing={editing} onSaved={handleSaved} />

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/30" aria-hidden />
          <div className="relative w-full max-w-md rounded-lg border border-line bg-surface p-5 shadow-pop">
            <h2 className="text-sm font-semibold text-ink">删除技能</h2>
            <p className="mt-1 text-xs text-muted">
              仅删除该技能本身；其子技能会保留并脱离父级，关联任务与事件一并解除。
            </p>
            <p className="mt-3 text-sm text-ink">即将删除「{deleting.name}」。</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleting(null)} disabled={deletePending}>
                取消
              </Button>
              <Button variant="accent" onClick={confirmDelete} loading={deletePending}>
                确认删除
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface MobileSkillListProps {
  roots: SkillDTO[];
  collapsed: Set<string>;
  onToggleCollapse: (id: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function MobileSkillList({ roots, collapsed, onToggleCollapse, selectedId, onSelect }: MobileSkillListProps) {
  const renderNodes = (nodes: SkillDTO[], depth: number): React.ReactNode =>
    nodes.map((skill) => (
      <div key={skill.id} className={depth > 0 ? "ml-4 border-l border-line pl-3" : ""}>
        <div
          className={`flex items-center gap-2 rounded-md border px-3 py-2.5 ${
            selectedId === skill.id ? "border-accent bg-accent-soft/30" : "border-line bg-surface"
          }`}
        >
          {skill.children.length > 0 ? (
            <button
              type="button"
              aria-label="折叠/展开"
              onClick={() => onToggleCollapse(skill.id)}
              className="text-muted"
            >
              {collapsed.has(skill.id) ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          ) : (
            <span className="w-4" />
          )}
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onSelect(skill.id)}>
            <p className="truncate text-sm text-ink">{skill.name}</p>
            <p className="text-xs text-muted">
              Lv.{skill.level} · {skill.xp} XP · {MASTERY_LABEL[skill.mastery] ?? skill.mastery}
            </p>
          </button>
          <Badge tone={STATE_TONE[skill.state]}>{STATE_LABEL[skill.state]}</Badge>
        </div>
        {!collapsed.has(skill.id) && renderNodes(skill.children, depth + 1)}
      </div>
    ));

  return <div className="space-y-2">{renderNodes(roots, 0)}</div>;
}

export function SkillTreeView(props: SkillTreeViewProps) {
  return (
    <ReactFlowProvider>
      <SkillTreeCanvas {...props} />
    </ReactFlowProvider>
  );
}
