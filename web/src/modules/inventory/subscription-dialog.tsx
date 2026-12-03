import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  SUB_CATEGORIES,
  SUB_CATEGORY_LABEL,
  SUB_PERIODS,
  SUB_PERIOD_LABEL,
  type SubscriptionFormInput,
  type SubCategory,
  type SubPeriod,
} from "@/lib/inventory/domain";
import { createSubscription, updateSubscription } from "@/storage/services";
import type { SubscriptionRecord } from "@/storage/db";

interface SubscriptionDialogProps {
  open: boolean;
  onClose: () => void;
  editing: SubscriptionRecord | null;
  onSaved: () => void;
}

function nowLocal(): string {
  return new Date().toISOString().slice(0, 10);
}

const emptyForm: SubscriptionFormInput = {
  serviceName: "",
  category: "software",
  startDate: nowLocal(),
  expiryDate: null,
  period: "monthly",
  amount: 0,
  currency: "CNY",
  autoRenew: false,
  remindAt: null,
  note: "",
};

export function SubscriptionDialog({ open, onClose, editing, onSaved }: SubscriptionDialogProps) {
  const [form, setForm] = useState<SubscriptionFormInput>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        serviceName: editing.serviceName,
        category: editing.category,
        startDate: editing.startDate,
        expiryDate: editing.expiryDate,
        period: editing.period,
        amount: editing.amount,
        currency: editing.currency,
        autoRenew: editing.autoRenew,
        remindAt: editing.remindAt,
        note: editing.note ?? "",
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, editing]);

  function set<K extends keyof SubscriptionFormInput>(key: K, value: SubscriptionFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.serviceName.trim()) {
      setError("服务名称不能为空。");
      return;
    }
    if (Number.isNaN(Number(form.amount)) || Number(form.amount) < 0) {
      setError("费用需为不小于 0 的数字。");
      return;
    }
    setPending(true);
    try {
      const payload: SubscriptionFormInput = { ...form, amount: Number(form.amount) };
      if (editing) await updateSubscription(editing.id, payload);
      else await createSubscription(payload);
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
      title={editing ? "编辑订阅" : "记录订阅"}
      description="仅记录与到期提醒，不会执行任何真实支付。"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>取消</Button>
          <Button onClick={handleSubmit} loading={pending}>保存</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label="服务名称" value={form.serviceName} onChange={(e) => set("serviceName", e.target.value)} placeholder="例如：ChatGPT Pro" />
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">分类</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.category}
              onChange={(e) => set("category", e.target.value as SubCategory)}
            >
              {SUB_CATEGORIES.map((c) => (
                <option key={c} value={c}>{SUB_CATEGORY_LABEL[c]}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">周期</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.period}
              onChange={(e) => set("period", e.target.value as SubPeriod)}
            >
              {SUB_PERIODS.map((p) => (
                <option key={p} value={p}>{SUB_PERIOD_LABEL[p]}</option>
              ))}
            </select>
          </label>
          <Input label="开始日期" type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
          <Input label="到期日期" type="date" value={form.expiryDate ?? ""} onChange={(e) => set("expiryDate", e.target.value || null)} />
          <Input label="费用" type="number" step="0.01" min={0} value={form.amount} onChange={(e) => set("amount", Number(e.target.value))} />
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">币种</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.currency}
              onChange={(e) => set("currency", e.target.value)}
            >
              {["CNY", "USD", "EUR", "JPY", "HKD", "GBP", "OTHER"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <Input label="下次提醒" type="datetime-local" value={form.remindAt ? form.remindAt.slice(0, 16) : ""} onChange={(e) => set("remindAt", e.target.value ? new Date(e.target.value).toISOString() : null)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-text">
          <input type="checkbox" checked={form.autoRenew} onChange={(e) => set("autoRenew", e.target.checked)} className="h-4 w-4 rounded border-line" />
          自动续费
        </label>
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
