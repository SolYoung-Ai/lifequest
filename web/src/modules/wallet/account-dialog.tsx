import { useEffect, useState } from "react";
import { Dialog, Button, Input } from "@/components/ui";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_LABEL,
  CURRENCIES,
  type AccountFormInput,
  type AccountType,
} from "@/lib/wallet/domain";
import { createAccount, updateAccount } from "@/storage/services";
import type { FinanceAccountRecord } from "@/storage/db";

interface AccountDialogProps {
  open: boolean;
  onClose: () => void;
  editing: FinanceAccountRecord | null;
  onSaved: () => void;
}

const emptyForm: AccountFormInput = {
  name: "",
  type: "cash",
  currency: "CNY",
  openingBalance: 0,
  institution: "",
  note: "",
};

export function AccountDialog({ open, onClose, editing, onSaved }: AccountDialogProps) {
  const [form, setForm] = useState<AccountFormInput>(emptyForm);
  const [balanceRaw, setBalanceRaw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      const balance = editing.openingBalance ?? editing.balance;
      setForm({
        name: editing.name,
        type: editing.type,
        currency: editing.currency,
        openingBalance: balance,
        institution: editing.institution ?? "",
        note: editing.note ?? "",
      });
      setBalanceRaw(balance === 0 ? "" : String(balance));
    } else {
      setForm(emptyForm);
      setBalanceRaw("");
    }
  }, [open, editing]);

  function set<K extends keyof AccountFormInput>(key: K, value: AccountFormInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit() {
    if (!form.name.trim()) {
      setError("账户名称不能为空。");
      return;
    }
    const trimmed = balanceRaw.trim();
    const balance = trimmed === "" ? 0 : Number(trimmed);
    if (Number.isNaN(balance) || balance < 0) {
      setError("期初余额需为不小于 0 的数字，留空视为 0。");
      return;
    }
    const payload: AccountFormInput = { ...form, openingBalance: balance };
    setPending(true);
    try {
      if (editing) await updateAccount(editing.id, payload);
      else await createAccount(payload);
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
      title={editing ? "编辑账户" : "新建资金账户"}
      description="录入开户期初余额；当前余额由收支与转账流水自动联动计算。"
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
        <Input label="账户名称" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="例如：招商银行储蓄卡" />
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted">类型</span>
            <select
              className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={form.type}
              onChange={(e) => set("type", e.target.value as AccountType)}
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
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
            label="期初余额"
            type="number"
            step="0.01"
            min={0}
            value={balanceRaw}
            onChange={(e) => setBalanceRaw(e.target.value)}
          />
          <Input
            label="机构 / 渠道（可选）"
            value={form.institution}
            onChange={(e) => set("institution", e.target.value)}
            placeholder="例如：支付宝"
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
