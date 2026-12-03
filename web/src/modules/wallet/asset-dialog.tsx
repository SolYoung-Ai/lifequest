import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  ASSET_CATEGORIES,
  ASSET_CATEGORY_LABEL,
  CURRENCIES,
  type AssetFormInput,
  type AssetCategory,
} from "@/lib/wallet/domain";
import { createAsset, updateAsset } from "@/storage/services";
import type { FinanceAssetRecord } from "@/storage/db";

interface AssetDialogProps {
  open: boolean;
  onClose: () => void;
  editing: FinanceAssetRecord | null;
  accounts: { id: string; name: string; currency: string }[];
  onSaved: () => void;
}

const emptyForm: AssetFormInput = {
  name: "",
  category: "other",
  amount: 0,
  currency: "CNY",
  valuationDate: null,
  sourceAccountId: null,
  note: "",
};

export function AssetDialog({ open, onClose, editing, accounts, onSaved }: AssetDialogProps) {
  const [form, setForm] = useState<AssetFormInput>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        name: editing.name,
        category: editing.category as AssetCategory,
        amount: editing.amount,
        currency: editing.currency,
        valuationDate: editing.valuationDate,
        sourceAccountId: editing.sourceAccountId,
        note: editing.note ?? "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, editing]);

  function set<K extends keyof AssetFormInput>(key: K, value: AssetFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.name.trim()) {
      setError("资产名称不能为空。");
      return;
    }
    if (Number.isNaN(Number(form.amount)) || Number(form.amount) < 0) {
      setError("估值需为不小于 0 的数字。");
      return;
    }
    setPending(true);
    try {
      const payload: AssetFormInput = { ...form, amount: Number(form.amount) };
      if (editing) await updateAsset(editing.id, payload);
      else await createAsset(payload);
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
      title={editing ? "编辑资产" : "登记资产"}
      description="房产、车辆、收藏品、投资持仓等估值；挂在账户下的价值不会与账户余额重复计算。"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            取消
          </Button>
          <Button onClick={handleSubmit} loading={pending}>
            保存
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label="资产名称" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="例如：自用房产" />
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">分类</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.category}
              onChange={(e) => set("category", e.target.value as AssetCategory)}
            >
              {ASSET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {ASSET_CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="当前估值"
            type="number"
            step="0.01"
            min={0}
            value={form.amount}
            onChange={(e) => set("amount", Number(e.target.value))}
          />
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">币种</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.currency}
              onChange={(e) => set("currency", e.target.value)}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="估值日期"
            type="date"
            value={form.valuationDate ?? ""}
            onChange={(e) => set("valuationDate", e.target.value || null)}
          />
          <label className="block col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-muted">关联账户（可选，避免重复计算）</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.sourceAccountId ?? ""}
              onChange={(e) => set("sourceAccountId", e.target.value || null)}
            >
              <option value="">未关联（计入资产估值）</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}（{a.currency}）
                </option>
              ))}
            </select>
          </label>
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
