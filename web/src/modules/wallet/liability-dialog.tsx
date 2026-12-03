import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  LIABILITY_CATEGORIES,
  LIABILITY_CATEGORY_LABEL,
  CURRENCIES,
  type LiabilityFormInput,
  type LiabilityCategory,
} from "@/lib/wallet/domain";
import { createLiability, updateLiability } from "@/storage/services";
import type { FinanceLiabilityRecord } from "@/storage/db";

interface LiabilityDialogProps {
  open: boolean;
  onClose: () => void;
  editing: FinanceLiabilityRecord | null;
  onSaved: () => void;
}

const emptyForm: LiabilityFormInput = {
  name: "",
  category: "other",
  amount: 0,
  currency: "CNY",
  dueDate: null,
  note: "",
};

export function LiabilityDialog({ open, onClose, editing, onSaved }: LiabilityDialogProps) {
  const [form, setForm] = useState<LiabilityFormInput>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        name: editing.name,
        category: editing.category as LiabilityCategory,
        amount: editing.amount,
        currency: editing.currency,
        dueDate: editing.dueDate,
        note: editing.note ?? "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, editing]);

  function set<K extends keyof LiabilityFormInput>(key: K, value: LiabilityFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.name.trim()) {
      setError("负债名称不能为空。");
      return;
    }
    if (Number.isNaN(Number(form.amount)) || Number(form.amount) < 0) {
      setError("金额需为不小于 0 的数字。");
      return;
    }
    setPending(true);
    try {
      const payload: LiabilityFormInput = { ...form, amount: Number(form.amount) };
      if (editing) await updateLiability(editing.id, payload);
      else await createLiability(payload);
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
      title={editing ? "编辑负债" : "登记负债"}
      description="贷款、信用卡、借款、房贷等待偿还余额。"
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
        <Input label="负债名称" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="例如：信用卡账单" />
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">分类</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.category}
              onChange={(e) => set("category", e.target.value as LiabilityCategory)}
            >
              {LIABILITY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {LIABILITY_CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="待还金额"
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
            label="到期日期（可选）"
            type="date"
            value={form.dueDate ?? ""}
            onChange={(e) => set("dueDate", e.target.value || null)}
          />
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
