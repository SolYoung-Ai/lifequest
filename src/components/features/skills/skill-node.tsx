"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { Lock, ChevronDown, ChevronRight } from "lucide-react";
import { MASTERY_LABEL, STATE_LABEL, type SkillState } from "@/lib/skills/domain";

export type SkillNodeData = {
  name: string;
  category: string | null;
  level: number;
  xp: number;
  mastery: string;
  state: SkillState;
  hasChildren: boolean;
  collapsed: boolean;
  onToggleCollapse?: (id: string) => void;
};

export type SkillNodeType = Node<SkillNodeData, "skill">;

const stateFrame: Record<SkillState, string> = {
  exploring: "border-line bg-surface/70 opacity-60",
  learning: "border-accent bg-accent-soft/40",
  mastered: "border-sage bg-[#E8EDE6]/50",
  locked: "border-bluegray/50 bg-surface/60",
};

const stateDot: Record<SkillState, string> = {
  exploring: "bg-muted",
  learning: "bg-accent",
  mastered: "bg-sage",
  locked: "bg-bluegray",
};

export function SkillNode({ data, id }: NodeProps<SkillNodeType>) {
  return (
    <div className={`w-[190px] rounded-lg border p-3 shadow-card ${stateFrame[data.state]}`}>
      <Handle type="target" position={Position.Left} className="!bg-line" />

      <div className="flex items-start gap-2">
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${stateDot[data.state]}`} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold tracking-tight text-ink">{data.name}</p>
          {data.category && <p className="mt-0.5 truncate text-xs text-muted">{data.category}</p>}
        </div>
        {data.hasChildren && (
          <button
            type="button"
            aria-label={data.collapsed ? "展开子技能" : "折叠子技能"}
            onClick={(e) => {
              e.stopPropagation();
              data.onToggleCollapse?.(id);
            }}
            className="rounded-sm p-0.5 text-muted hover:bg-line/60 hover:text-ink"
          >
            {data.collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-muted">
        <span>Lv.{data.level} · {data.xp} XP</span>
        <span>{MASTERY_LABEL[data.mastery] ?? data.mastery}</span>
      </div>

      <div className="mt-2 flex items-center gap-1.5">
        {data.state === "locked" && <Lock className="h-3 w-3 text-bluegray" />}
        <span className="text-[11px] text-muted">{STATE_LABEL[data.state]}</span>
      </div>

      <Handle type="source" position={Position.Right} className="!bg-line" />
    </div>
  );
}
