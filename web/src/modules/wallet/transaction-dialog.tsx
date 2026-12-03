import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  TX_TYPES,
  TX_TYPE_LABEL,
  CURRENCIES,
  type TransactionFormInput,
  type TxType,
} from "@/lib/wallet/domain";
import { createTransaction, updateTransaction } from "@/storage/services";
import type { FinanceTransactionRecord } from "@/storage/db";

interface TransactionDialogProps {
  open: boolean;
  onClose: () => void;
  editing: FinanceTransactionRecord | null;
  accounts: { id: string; name: string; currency: string }[];
  onSaved: () => void;
}

const CATEGORY_SUGGESTIONS: Record<TxType, string[]> = {
  income: ["工资", "兼职", "投资收益", "红包", "其他收入"],
  expense: ["餐饮", "交通", "购物", "居住", "娱乐", "医疗", "其他支出"],
  transfer: ["转账", "内部划转"],
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

const emptyForm: TransactionFormInput = {
  accountId: null,
  targetAccountId: null,
  type: "expense",
  category: "",
  amount: 0,
  currency: "CNY",
  counterparty: "",
  note: "",
  occurredAt: today(),
};

export function TransactionDialog({ open, onClose, editing, accounts, onSaved }: TransactionDialogProps) {
  const [form, setForm] = useState<TransactionFormInput>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        accountId: editing.accountId,
        targetAccountId: editing.targetAccountId,
        type: editing.type,
        category: editing.category ?? "",
        amount: editing.amount,
        currency: editing.currency,
        counterparty: editing.counterparty ?? "",
        note: editing.note ?? "",
        occurredAt: editing.occurredAt.slice(0, 10),
      });
    } else {
      setForm({ ...emptyForm, accountId: accounts[0]?.id ?? null });
    }
  }, [open, editing, accounts]);

  function set<K extends keyof TransactionFormInput>(key: K, value: TransactionFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    if (Number.isNaN(Number(form.amount)) || Number(form.amount) <= 0) {
      setError("金额需为大于 0 的数字。");
      return;
    }
    if (!form.occurredAt) {
      setError("请选择发生日期。");
      return;
    }
    if (form.type === "transfer") {
      if (!form.accountId) {
        setError("转账需选择转出账户。");
        return;
      }
      if (!form.targetAccountId) {
        setError("转账需选择转入账户。");
        return;
      }
      if (form.targetAccountId === form.accountId) {
        setError("转入账户不能与转出账户相同。");
        return;
      }
    }
    setPending(true);
    try {
      const payload: TransactionFormInput = {
        ...form,
        amount: Number(form.amount),
        occurredAt: new Date(`${form.occurredAt}T00:00:00`).toISOString(),
      };
      if (editing) await updateTransaction(editing.id, payload);
      else await createTransaction(payload);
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
      title={editing ? "编辑记录" : "新增收支记录"}
      description="收入、支出或账户间转账；账户余额随流水自动联动计算。"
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
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">类型</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.type}
              onChange={(e) => set("type", e.target.value as TxType)}
            >
              {TX_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TX_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">
              {form.type === "transfer" ? "转出账户" : "账户"}
            </span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.accountId ?? ""}
              onChange={(e) => set("accountId", e.target.value || null)}
            >
              <option value="">不关联账户</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}（{a.currency}）
                </option>
              ))}
            </select>
          </label>
          {form.type === "transfer" && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">转入账户</span>
              <select
                className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
                value={form.targetAccountId ?? ""}
                onChange={(e) => set("targetAccountId", e.target.value || null)}
              >
                <option value="">选择转入账户</option>
                {accounts
                  .filter((a) => a.id !== form.accountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}（{a.currency}）
                    </option>
                  ))}
              </select>
            </label>
          )}
          <Input
            label="金额"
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
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">分类</span>
            <Input
              list="tx-category-suggest"
              value={form.category}
              onChange={(e) => set("category", e.target.value)}
              placeholder="选择或输入分类"
            />
            <datalist id="tx-category-suggest">
              {CATEGORY_SUGGESTIONS[form.type].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <Input
            label="对方 / 来源（可选）"
            value={form.counterparty}
            onChange={(e) => set("counterparty", e.target.value)}
            placeholder="例如：公司 / 某商家"
          />
          <Input
            label="发生日期"
            type="date"
            value={form.occurredAt}
            onChange={(e) => set("occurredAt", e.target.value)}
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
