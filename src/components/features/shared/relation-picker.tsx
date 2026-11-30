"use client";

import type { RelatedTargetType } from "@/lib/guides/domain";

interface RelationOption {
  id: string;
  title: string;
}

interface RelationPickerProps {
  options: Record<RelatedTargetType, RelationOption[]>;
  value: Record<RelatedTargetType, string[]>;
  onChange: (next: Record<RelatedTargetType, string[]>) => void;
}

const TYPE_LABELS: Record<RelatedTargetType, string> = {
  goal: "人生目标",
  skill: "技能",
  quest: "任务",
  achievement: "成就",
  life_event: "人生事件",
};

const TYPE_ORDER: RelatedTargetType[] = ["goal", "skill", "quest", "achievement", "life_event"];

/** 通用关联对象选择器：按类型分组勾选，供攻略 / 存档表单复用。 */
export function RelationPicker({ options, value, onChange }: RelationPickerProps) {
  function toggle(type: RelatedTargetType, id: string) {
    const current = value[type] ?? [];
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    onChange({ ...value, [type]: next });
  }

  return (
    <div className="space-y-3">
      {TYPE_ORDER.map((type) => {
        const list = options[type] ?? [];
        if (list.length === 0) return null;
        return (
          <div key={type}>
            <p className="mb-1 text-xs font-medium text-ink-soft">{TYPE_LABELS[type]}</p>
            <div className="max-h-28 space-y-1.5 overflow-y-auto rounded-md border border-line p-2">
              {list.map((item) => (
                <label key={item.id} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={(value[type] ?? []).includes(item.id)}
                    onChange={() => toggle(type, item.id)}
                    className="accent-accent"
                  />
                  <span className="truncate">{item.title}</span>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
