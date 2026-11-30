"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2, Plus, Lock, CheckCircle2, BookOpen } from "lucide-react";
import {
  MASTERY_LABEL,
  RECORD_TYPE_LABEL,
  STATE_LABEL,
  STATE_TONE,
  type SkillDTO,
} from "@/lib/skills/domain";
import { addSkillRecordAction, setSkillStateAction } from "@/server/skills/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/format";

interface SkillDetailPanelProps {
  skill: SkillDTO;
  questTitle: Map<string, string>;
  eventTitle: Map<string, string>;
  onEdit: (skill: SkillDTO) => void;
  onDelete: (skill: SkillDTO) => void;
  onSaved: () => void;
}

export function SkillDetailPanel({ skill, questTitle, eventTitle, onEdit, onDelete, onSaved }: SkillDetailPanelProps) {
  const [recordType, setRecordType] = useState<"gain" | "review" | "reset">("gain");
  const [amount, setAmount] = useState("10");
  const [note, setNote] = useState("");
  const [recordPending, startRecordTransition] = useTransition();
  const [statePending, startStateTransition] = useTransition();

  function addRecord() {
    const amountNum = Number(amount);
    if (!Number.isInteger(amountNum) || amountNum < 0) return;
    startRecordTransition(async () => {
      const res = await addSkillRecordAction(skill.id, { changeType: recordType, amount: amountNum, note });
      if (res.ok) {
        setNote("");
        setAmount("10");
        onSaved();
      }
    });
  }

  function changeState(state: "exploring" | "learning" | "mastered" | "locked") {
    startStateTransition(async () => {
      const res = await setSkillStateAction(skill.id, state);
      if (res.ok) onSaved();
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold tracking-tight text-ink">{skill.name}</h3>
          <Badge tone={STATE_TONE[skill.state]}>{STATE_LABEL[skill.state]}</Badge>
        </div>
        {skill.category && <p className="mt-0.5 text-xs text-muted">{skill.category}</p>}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-md bg-background px-2 py-3">
          <p className="text-lg font-semibold text-ink">Lv.{skill.level}</p>
          <p className="text-[11px] text-muted">等级</p>
        </div>
        <div className="rounded-md bg-background px-2 py-3">
          <p className="text-lg font-semibold text-ink">{skill.xp}</p>
          <p className="text-[11px] text-muted">经验</p>
        </div>
        <div className="rounded-md bg-background px-2 py-3">
          <p className="text-lg font-semibold text-ink">{MASTERY_LABEL[skill.mastery] ?? skill.mastery}</p>
          <p className="text-[11px] text-muted">掌握程度</p>
        </div>
      </div>

      {skill.description && (
        <div>
          <p className="mb-1 text-xs font-medium text-ink-soft">描述</p>
          <p className="text-sm text-ink-soft">{skill.description}</p>
        </div>
      )}

      {skill.learningGoal && (
        <div>
          <p className="mb-1 text-xs font-medium text-ink-soft">学习目标</p>
          <p className="text-sm text-ink-soft">{skill.learningGoal}</p>
        </div>
      )}

      {skill.unlockCondition && (
        <div className="rounded-md bg-bluegray/10 px-3 py-2">
          <p className="text-xs text-bluegray">解锁条件：{skill.unlockCondition}</p>
        </div>
      )}

      {skill.linkedQuestIds.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-soft">关联任务</p>
          <div className="flex flex-wrap gap-1.5">
            {skill.linkedQuestIds.map((id) => (
              <Badge key={id} tone="bluegray">{questTitle.get(id) ?? "任务"}</Badge>
            ))}
          </div>
        </div>
      )}

      {skill.linkedEventIds.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-soft">关联人生事件</p>
          <div className="flex flex-wrap gap-1.5">
            {skill.linkedEventIds.map((id) => (
              <Badge key={id} tone="brown">{eventTitle.get(id) ?? "事件"}</Badge>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="mb-1.5 text-xs font-medium text-ink-soft">成长记录</p>
        {skill.records.length === 0 ? (
          <p className="text-xs text-muted">暂无成长证据记录。</p>
        ) : (
          <ol className="space-y-2">
            {skill.records.map((record) => (
              <li key={record.id} className="rounded-md border border-line px-3 py-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-soft">{RECORD_TYPE_LABEL[record.changeType] ?? record.changeType}</span>
                  <span className="text-muted">+{record.amount} XP · {fmtDateTime(record.recordedAt)}</span>
                </div>
                {record.note && <p className="mt-0.5 text-xs text-muted">{record.note}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="space-y-3 rounded-md border border-line p-3">
        <p className="text-xs font-medium text-ink-soft">添加成长证据</p>
        <div className="grid grid-cols-2 gap-2">
          <select
            className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink"
            value={recordType}
            onChange={(e) => setRecordType(e.target.value as typeof recordType)}
          >
            <option value="gain">获得经验</option>
            <option value="review">复盘巩固</option>
            <option value="reset">经验调整</option>
          </select>
          <Input
            type="number"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="数值"
          />
        </div>
        <textarea
          className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="证据说明（可选）：做了什么、产出了什么"
        />
        <Button variant="outline" size="sm" onClick={addRecord} loading={recordPending}>
          <Plus className="h-3.5 w-3.5" /> 记录成长
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => onEdit(skill)}>
          <Pencil className="h-3.5 w-3.5" /> 编辑
        </Button>
        <Button variant="outline" size="sm" onClick={() => changeState("mastered")} loading={statePending}>
          <CheckCircle2 className="h-3.5 w-3.5" /> 标记已掌握
        </Button>
        <Button variant="outline" size="sm" onClick={() => changeState("locked")} loading={statePending}>
          <Lock className="h-3.5 w-3.5" /> 锁定
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onDelete(skill)} className="text-accent">
          <Trash2 className="h-3.5 w-3.5" /> 删除
        </Button>
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-muted">
        <BookOpen className="h-3 w-3" />
        掌握状态需明确确认；完成一次任务不会自动认定为已掌握。
      </p>
    </div>
  );
}
