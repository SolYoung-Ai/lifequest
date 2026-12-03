import { useEffect, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  SHOP_CATEGORIES,
  SHOP_CATEGORY_LABEL,
  type ShopFormInput,
  type ShopCategory,
  type ShopCondition,
} from "@/lib/shop/domain";
import { createShopItem, updateShopItem } from "@/storage/services";
import type { ShopItemRecord } from "@/storage/db";

interface ShopItemDialogProps {
  open: boolean;
  onClose: () => void;
  editing: ShopItemRecord | null;
  achievementCodes: string[];
  onSaved: () => void;
}

interface LocalForm {
  name: string;
  imageUrl: string | null;
  description: string;
  category: ShopCategory;
  goldPrice: number;
  requireLevel: number | null;
  requireAchievement: string | null;
  redeemLimit: number | null;
  isListed: boolean;
}

const emptyForm: LocalForm = {
  name: "",
  imageUrl: null,
  description: "",
  category: "other",
  goldPrice: 10,
  requireLevel: null,
  requireAchievement: null,
  redeemLimit: null,
  isListed: true,
};

export function ShopItemDialog({ open, onClose, editing, achievementCodes, onSaved }: ShopItemDialogProps) {
  const [form, setForm] = useState<LocalForm>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      const cond = editing.unlockCondition;
      setForm({
        name: editing.name,
        imageUrl: editing.imageUrl,
        description: editing.description ?? "",
        category: (editing.category as ShopCategory) ?? "other",
        goldPrice: editing.goldPrice,
        requireLevel: cond?.requiredLevel ?? null,
        requireAchievement: cond?.requiredAchievement ?? null,
        redeemLimit: editing.redeemLimit,
        isListed: editing.isListed,
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, editing]);

  function set<K extends keyof LocalForm>(key: K, value: LocalForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("仅支持图片文件。"); return; }
    if (file.size > 500 * 1024) { setError("图片需小于 500KB。"); return; }
    const reader = new FileReader();
    reader.onload = () => set("imageUrl", reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleSubmit() {
    if (!form.name.trim()) { setError("商品名称不能为空。"); return; }
    if (Number.isNaN(Number(form.goldPrice)) || Number(form.goldPrice) < 0) { setError("GOLD 价格需为不小于 0 的整数。"); return; }
    const condition: ShopCondition | null =
      form.requireLevel == null && !form.requireAchievement
        ? null
        : {
            ...(form.requireLevel != null ? { requiredLevel: Number(form.requireLevel) } : {}),
            ...(form.requireAchievement ? { requiredAchievement: form.requireAchievement } : {}),
          };
    const payload: ShopFormInput = {
      name: form.name,
      imageUrl: form.imageUrl,
      description: form.description,
      category: form.category,
      goldPrice: Math.round(Number(form.goldPrice)),
      unlockCondition: condition,
      redeemLimit: form.redeemLimit == null ? null : Number(form.redeemLimit),
      isListed: form.isListed,
      isCustom: true,
    };
    setPending(true);
    try {
      if (editing) await updateShopItem(editing.id, payload);
      else await createShopItem(payload);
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
      title={editing ? "编辑商品" : "添加愿望商品"}
      description="用 GOLD 兑换的现实愿望：咖啡、书籍、相机、旅行、游戏或自由时间。"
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
            {form.imageUrl ? <img src={form.imageUrl} alt={form.name} className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-muted" />}
          </div>
          <div className="flex-1 space-y-2">
            <Input label="商品名称" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="例如：一杯手冲咖啡" />
            <div className="flex items-center gap-2 text-xs text-muted">
              <input type="file" accept="image/*" onChange={onPickImage} className="hidden" id="shop-image" />
              <label htmlFor="shop-image" className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-button border border-line bg-surface px-3 text-xs font-semibold text-text hover:bg-surface-2">
                <ImagePlus className="h-3.5 w-3.5" /> 上传图片
              </label>
              {form.imageUrl && (
                <button type="button" onClick={() => set("imageUrl", null)} className="inline-flex items-center gap-1 text-down hover:underline">
                  <Trash2 className="h-3.5 w-3.5" /> 移除
                </button>
              )}
            </div>
          </div>
        </div>

        <textarea
          className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          rows={2}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="描述（可选）"
        />

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">分类</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.category}
              onChange={(e) => set("category", e.target.value as ShopCategory)}
            >
              {SHOP_CATEGORIES.map((c) => (
                <option key={c} value={c}>{SHOP_CATEGORY_LABEL[c]}</option>
              ))}
            </select>
          </label>
          <Input label="GOLD 价格" type="number" min={0} step={1} value={form.goldPrice} onChange={(e) => set("goldPrice", Number(e.target.value))} />
          <Input label="兑换次数上限（留空不限）" type="number" min={1} step={1} value={form.redeemLimit ?? ""} onChange={(e) => set("redeemLimit", e.target.value === "" ? null : Number(e.target.value))} />
          <Input label="解锁等级（可选）" type="number" min={1} step={1} value={form.requireLevel ?? ""} onChange={(e) => set("requireLevel", e.target.value === "" ? null : Number(e.target.value))} />
          <label className="block col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-muted">解锁成就（可选，填成就 code）</span>
            <Input list="achievement-code-list" value={form.requireAchievement ?? ""} onChange={(e) => set("requireAchievement", e.target.value || null)} placeholder="如 first_quest" />
            <datalist id="achievement-code-list">
              {achievementCodes.map((c) => <option key={c} value={c} />)}
            </datalist>
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm text-text">
          <input type="checkbox" checked={form.isListed} onChange={(e) => set("isListed", e.target.checked)} className="h-4 w-4 rounded border-line" />
          上架（可在市场兑换）
        </label>
        {error && <p className="text-xs text-down">{error}</p>}
      </div>
    </Dialog>
  );
}
