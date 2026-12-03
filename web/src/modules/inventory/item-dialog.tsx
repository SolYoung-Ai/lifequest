import { useEffect, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  ITEM_CATEGORIES,
  ITEM_CATEGORY_LABEL,
  QUALITIES,
  QUALITY_LABEL,
  QUALITY_META,
  SLOTS,
  SLOT_LABEL,
  ITEM_STATUSES,
  ITEM_STATUS_LABEL,
  type InventoryFormInput,
  type ItemCategory,
  type InventoryQuality,
  type InventorySlot,
  type InventoryStatus,
} from "@/lib/inventory/domain";
import { createInventoryItem, updateInventoryItem } from "@/storage/services";
import type { InventoryItemRecord } from "@/storage/db";

interface ItemDialogProps {
  open: boolean;
  onClose: () => void;
  editing: InventoryItemRecord | null;
  onSaved: () => void;
}

const emptyForm: InventoryFormInput = {
  name: "",
  category: "lifestyle",
  quality: "common",
  imageUrl: null,
  purchasePrice: null,
  currentValue: null,
  purchaseDate: null,
  warrantyExpires: null,
  subscriptionExpires: null,
  slot: "none",
  status: "owned",
  note: "",
};

export function ItemDialog({ open, onClose, editing, onSaved }: ItemDialogProps) {
  const [form, setForm] = useState<InventoryFormInput>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        name: editing.name,
        category: editing.category as ItemCategory,
        quality: editing.quality,
        imageUrl: editing.imageUrl,
        purchasePrice: editing.purchasePrice,
        currentValue: editing.currentValue,
        purchaseDate: editing.purchaseDate,
        warrantyExpires: editing.warrantyExpires,
        subscriptionExpires: editing.subscriptionExpires,
        slot: editing.slot,
        status: editing.status,
        note: editing.note ?? "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, editing]);

  function set<K extends keyof InventoryFormInput>(key: K, value: InventoryFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("仅支持图片文件。");
      return;
    }
    if (file.size > 500 * 1024) {
      setError("图片需小于 500KB。");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set("imageUrl", reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleSubmit() {
    if (!form.name.trim()) {
      setError("物品名称不能为空。");
      return;
    }
    setPending(true);
    try {
      if (editing) await updateInventoryItem(editing.id, form);
      else await createInventoryItem(form);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "编辑装备" : "新增装备"}
      description="品质由你手动选择，不会按价格自动判定。"
      className="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>取消</Button>
          <Button onClick={handleSubmit} loading={pending}>保存</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-button border border-line bg-surface-2">
            {form.imageUrl ? (
              <img src={form.imageUrl} alt={form.name} className="h-full w-full object-cover" />
            ) : (
              <ImagePlus className="h-5 w-5 text-muted" />
            )}
          </div>
          <div className="flex-1 space-y-2">
            <Input label="物品名称" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="例如：索尼 A7M4" />
            <label className="inline-flex items-center gap-2 text-xs text-muted">
              <input type="file" accept="image/*" onChange={onPickImage} className="hidden" id="item-image" />
              <label
                htmlFor="item-image"
                className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-button border border-line bg-surface px-3 text-xs font-semibold text-text hover:bg-surface-2"
              >
                <ImagePlus className="h-3.5 w-3.5" /> 上传图片
              </label>
              {form.imageUrl && (
                <button type="button" onClick={() => set("imageUrl", null)} className="inline-flex items-center gap-1 text-down hover:underline">
                  <Trash2 className="h-3.5 w-3.5" /> 移除
                </button>
              )}
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">分类</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.category}
              onChange={(e) => set("category", e.target.value as ItemCategory)}
            >
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>{ITEM_CATEGORY_LABEL[c]}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">装备槽位</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.slot}
              onChange={(e) => set("slot", e.target.value as InventorySlot)}
            >
              {SLOTS.map((s) => (
                <option key={s} value={s}>{SLOT_LABEL[s]}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">状态</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.status}
              onChange={(e) => set("status", e.target.value as InventoryStatus)}
            >
              {ITEM_STATUSES.map((s) => (
                <option key={s} value={s}>{ITEM_STATUS_LABEL[s]}</option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-muted">品质</span>
          <div className="flex flex-wrap gap-1.5">
            {QUALITIES.map((q) => {
              const meta = QUALITY_META[q];
              const active = form.quality === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => set("quality", q as InventoryQuality)}
                  className={
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors " +
                    (active ? `${meta.badge} border-transparent` : "border-line bg-surface-2 text-muted")
                  }
                >
                  {QUALITY_LABEL[q]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input label="购买价格" type="number" step="0.01" min={0} value={form.purchasePrice ?? ""} onChange={(e) => set("purchasePrice", e.target.value === "" ? null : Number(e.target.value))} />
          <Input label="当前估值" type="number" step="0.01" min={0} value={form.currentValue ?? ""} onChange={(e) => set("currentValue", e.target.value === "" ? null : Number(e.target.value))} />
          <Input label="购买日期" type="date" value={form.purchaseDate ?? ""} onChange={(e) => set("purchaseDate", e.target.value || null)} />
          <Input label="保修到期" type="date" value={form.warrantyExpires ?? ""} onChange={(e) => set("warrantyExpires", e.target.value || null)} />
          <Input label="订阅到期" type="date" value={form.subscriptionExpires ?? ""} onChange={(e) => set("subscriptionExpires", e.target.value || null)} />
        </div>

        <textarea
          className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          rows={2}
          value={form.note}
          onChange={(e) => set("note", e.target.value)}
          placeholder="备注（可选）"
        />
        {error && <p className="text-xs text-down">{error}</p>}
      </div>
    </Dialog>
  );
}
