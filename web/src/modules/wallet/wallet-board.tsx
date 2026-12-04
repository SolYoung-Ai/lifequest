import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUpLeft,
  ArrowDownRight,
  ArrowLeftRight,
  Wallet as WalletIcon,
  Landmark,
  Boxes,
  Scale,
  Search,
  AlertTriangle,
} from "lucide-react";
import { Button, Badge, EmptyState, Dialog, Input } from "@/components/ui";
import {
  ACCOUNT_TYPE_LABEL,
  TX_TYPE_LABEL,
  ASSET_CATEGORY_LABEL,
  LIABILITY_CATEGORY_LABEL,
  formatMoney,
  type TxType,
} from "@/lib/wallet/domain";
import {
  getWalletBoard,
  removeAccount,
  removeTransaction,
  removeAsset,
  removeLiability,
} from "@/storage/services";
import type {
  FinanceAccountRecord,
  FinanceTransactionRecord,
  FinanceAssetRecord,
  FinanceLiabilityRecord,
} from "@/storage/db";
import { AccountDialog } from "./account-dialog";
import { TransactionDialog } from "./transaction-dialog";
import { AssetDialog } from "./asset-dialog";
import { LiabilityDialog } from "./liability-dialog";

type Tab = "accounts" | "transactions" | "assets" | "liabilities";
type TxFilter = "all" | TxType;
type RangeFilter = "all" | "30" | "90";

const TABS: { key: Tab; label: string; icon: typeof WalletIcon }[] = [
  { key: "accounts", label: "资金账户", icon: Landmark },
  { key: "transactions", label: "收支记录", icon: ArrowLeftRight },
  { key: "assets", label: "资产管理", icon: Boxes },
  { key: "liabilities", label: "负债管理", icon: Scale },
];

const TX_ICON: Record<TxType, typeof ArrowUpLeft> = {
  income: ArrowUpLeft,
  expense: ArrowDownRight,
  transfer: ArrowLeftRight,
};

interface DeletingState {
  kind: Tab;
  id: string;
  title: string;
}

export function WalletBoard() {
  const [accounts, setAccounts] = useState<FinanceAccountRecord[]>([]);
  const [transactions, setTransactions] = useState<FinanceTransactionRecord[]>([]);
  const [assets, setAssets] = useState<FinanceAssetRecord[]>([]);
  const [liabilities, setLiabilities] = useState<FinanceLiabilityRecord[]>([]);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getWalletBoard>>["summary"]>([]);
  const [monthly, setMonthly] = useState<Awaited<ReturnType<typeof getWalletBoard>>["monthly"]>({});

  const [tab, setTab] = useState<Tab>("accounts");
  const [query, setQuery] = useState("");
  const [txFilter, setTxFilter] = useState<TxFilter>("all");
  const [range, setRange] = useState<RangeFilter>("all");

  const [accountOpen, setAccountOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);
  const [assetOpen, setAssetOpen] = useState(false);
  const [liabilityOpen, setLiabilityOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinanceAccountRecord | null>(null);
  const [editingTx, setEditingTx] = useState<FinanceTransactionRecord | null>(null);
  const [editingAsset, setEditingAsset] = useState<FinanceAssetRecord | null>(null);
  const [editingLiability, setEditingLiability] = useState<FinanceLiabilityRecord | null>(null);
  const [deleting, setDeleting] = useState<DeletingState | null>(null);

  async function reload() {
    try {
      const board = await getWalletBoard();
      setAccounts(board.accounts);
      setTransactions(board.transactions);
      setAssets(board.assets);
      setLiabilities(board.liabilities);
      setSummary(board.summary);
      setMonthly(board.monthly);
    } catch {
      setAccounts([]);
      setTransactions([]);
      setAssets([]);
      setLiabilities([]);
      setSummary([]);
      setMonthly({});
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  const accountOptions = useMemo(
    () => accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency })),
    [accounts],
  );

  const filteredTx = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cutoff =
      range === "all" ? null : Date.now() - Number(range) * 86400000;
    const accountName = new Map(accounts.map((a) => [a.id, a.name]));
    return transactions
      .filter((t) => (txFilter === "all" ? true : t.type === txFilter))
      .filter((t) => (cutoff ? new Date(t.occurredAt).getTime() >= cutoff : true))
      .filter((t) => {
        if (!q) return true;
        const hay = [t.category, t.note, t.counterparty, accountName.get(t.accountId ?? "")]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [transactions, txFilter, range, query, accounts]);

  async function handleDelete() {
    if (!deleting) return;
    if (deleting.kind === "accounts") await removeAccount(deleting.id);
    else if (deleting.kind === "transactions") await removeTransaction(deleting.id);
    else if (deleting.kind === "assets") await removeAsset(deleting.id);
    else await removeLiability(deleting.id);
    setDeleting(null);
    await reload();
  }

  function primaryAction() {
    if (tab === "accounts") {
      setEditingAccount(null);
      setAccountOpen(true);
    } else if (tab === "transactions") {
      setEditingTx(null);
      setTxOpen(true);
    } else if (tab === "assets") {
      setEditingAsset(null);
      setAssetOpen(true);
    } else {
      setEditingLiability(null);
      setLiabilityOpen(true);
    }
  }

  const primaryLabel: Record<Tab, string> = {
    accounts: "新建账户",
    transactions: "新增记录",
    assets: "登记资产",
    liabilities: "登记负债",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">钱包</h1>
          <p className="mt-0.5 text-xs text-muted">现实财富管理；与游戏 GOLD 严格分账，多币种独立展示，未接入汇率前不做折算。</p>
        </div>
        <Button size="sm" onClick={primaryAction}>
          <Plus className="h-4 w-4" /> {primaryLabel[tab]}
        </Button>
      </div>

      {/* 财富总览：按币种分组 */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {summary.length === 0 ? (
          <EmptyState
            icon={WalletIcon}
            title="还没有财务数据"
            description="先登记一个资金账户或一笔资产，这里会按币种汇总净资产。"
            className="sm:col-span-2 lg:col-span-3"
          />
        ) : (
          summary.map((row) => (
            <div key={row.currency} className="rounded-card border border-line bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted">{row.currency}</span>
                <Badge tone="muted">净资产</Badge>
              </div>
              <p className="num mt-2 text-2xl font-bold tracking-tight text-text">{formatMoney(row.netWorth, row.currency)}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-muted">账户</p>
                  <p className="num mt-0.5 text-text">{formatMoney(row.accounts)}</p>
                </div>
                <div>
                  <p className="text-muted">资产</p>
                  <p className="num mt-0.5 text-text">{formatMoney(row.assets)}</p>
                </div>
                <div>
                  <p className="text-muted">负债</p>
                  <p className="num mt-0.5 text-down">{formatMoney(row.liabilities)}</p>
                </div>
              </div>
              {row.assetsReused > 0 && (
                <p className="mt-2 flex items-center gap-1 text-[11px] text-muted">
                  <AlertTriangle className="h-3 w-3" /> {formatMoney(row.assetsReused)} 已含于账户余额，未重复计入
                </p>
              )}
            </div>
          ))
        )}
      </section>

      {/* 月度统计 */}
      <section className="rounded-card border border-line bg-surface p-4">
        <h2 className="text-sm font-bold text-text">近 6 个月收支</h2>
        {Object.keys(monthly).length === 0 ? (
          <p className="mt-3 text-xs text-muted">暂无收支流水，记账后这里展示月度收入、支出与净额。</p>
        ) : (
          <div className="mt-3 space-y-4">
            {Object.entries(monthly).map(([currency, points]) => (
              <div key={currency}>
                <p className="mb-1.5 text-xs font-semibold text-muted">{currency}</p>
                <div className="grid grid-cols-6 gap-2">
                  {points.map((p) => (
                    <div key={p.key} className="text-center">
                      <p className="text-[11px] text-muted">{p.label}</p>
                      <p className={`num mt-0.5 text-xs font-semibold ${p.net >= 0 ? "text-up" : "text-down"}`}>
                        {p.net === 0 ? "—" : formatMoney(p.net)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 分区标签 */}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors " +
              (tab === t.key ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-muted hover:text-text")
            }
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "accounts" && (
        <AccountList
          items={accounts}
          onEdit={(a) => { setEditingAccount(a); setAccountOpen(true); }}
          onDelete={(a) => setDeleting({ kind: "accounts", id: a.id, title: a.name })}
        />
      )}

      {tab === "transactions" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <Input
                className="pl-9"
                placeholder="搜索分类、备注、对方"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              className="h-10 rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={txFilter}
              onChange={(e) => setTxFilter(e.target.value as TxFilter)}
            >
              <option value="all">全部类型</option>
              <option value="income">收入</option>
              <option value="expense">支出</option>
              <option value="transfer">转账</option>
            </select>
            <select
              className="h-10 rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={range}
              onChange={(e) => setRange(e.target.value as RangeFilter)}
            >
              <option value="all">全部时间</option>
              <option value="30">近 30 天</option>
              <option value="90">近 90 天</option>
            </select>
          </div>
          <TransactionList
            items={filteredTx}
            accountName={(id) => accounts.find((a) => a.id === id)?.name ?? null}
            onEdit={(t) => { setEditingTx(t); setTxOpen(true); }}
            onDelete={(t) => setDeleting({ kind: "transactions", id: t.id, title: t.category ?? TX_TYPE_LABEL[t.type] })}
          />
        </div>
      )}

      {tab === "assets" && (
        <AssetList
          items={assets}
          accountName={(id) => accounts.find((a) => a.id === id)?.name ?? null}
          onEdit={(a) => { setEditingAsset(a); setAssetOpen(true); }}
          onDelete={(a) => setDeleting({ kind: "assets", id: a.id, title: a.name })}
        />
      )}

      {tab === "liabilities" && (
        <LiabilityList
          items={liabilities}
          onEdit={(l) => { setEditingLiability(l); setLiabilityOpen(true); }}
          onDelete={(l) => setDeleting({ kind: "liabilities", id: l.id, title: l.name })}
        />
      )}

      {/* 弹窗 */}
      <AccountDialog
        open={accountOpen}
        onClose={() => { setAccountOpen(false); setEditingAccount(null); }}
        editing={editingAccount}
        onSaved={async () => { setAccountOpen(false); setEditingAccount(null); await reload(); }}
      />
      <TransactionDialog
        open={txOpen}
        onClose={() => { setTxOpen(false); setEditingTx(null); }}
        editing={editingTx}
        accounts={accountOptions}
        onSaved={async () => { setTxOpen(false); setEditingTx(null); await reload(); }}
      />
      <AssetDialog
        open={assetOpen}
        onClose={() => { setAssetOpen(false); setEditingAsset(null); }}
        editing={editingAsset}
        accounts={accountOptions}
        onSaved={async () => { setAssetOpen(false); setEditingAsset(null); await reload(); }}
      />
      <LiabilityDialog
        open={liabilityOpen}
        onClose={() => { setLiabilityOpen(false); setEditingLiability(null); }}
        editing={editingLiability}
        onSaved={async () => { setLiabilityOpen(false); setEditingLiability(null); await reload(); }}
      />

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="删除记录"
        description={deleting?.kind === "accounts"
          ? "删除后不可恢复；关联流水将解绑并保留，不会被级联删除。"
          : "删除后不可恢复。"}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)}>取消</Button>
            <Button variant="ghost" onClick={handleDelete}>确认删除</Button>
          </>
        }
      >
        {deleting && <p className="text-sm text-text">即将删除「{deleting.title}」。</p>}
      </Dialog>
    </div>
  );
}

// —— 分区列表 ——

function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex shrink-0 gap-1">
      <button type="button" onClick={onEdit} aria-label="编辑" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-text">
        <Pencil className="h-4 w-4" />
      </button>
      <button type="button" onClick={onDelete} aria-label="删除" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-down">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function AccountList({
  items, onEdit, onDelete,
}: {
  items: FinanceAccountRecord[];
  onEdit: (a: FinanceAccountRecord) => void;
  onDelete: (a: FinanceAccountRecord) => void;
}) {
  if (items.length === 0) return <EmptyState icon={Landmark} title="还没有资金账户" description="登记现金、银行卡、支付或投资账户。" />;
  return (
    <div className="space-y-3">
      {items.map((a) => (
        <div key={a.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-text">{a.name}</h4>
              <Badge tone="muted">{ACCOUNT_TYPE_LABEL[a.type]}</Badge>
            </div>
            {a.institution && <p className="mt-0.5 text-xs text-muted">{a.institution}</p>}
            {a.note && <p className="mt-0.5 text-xs text-muted">{a.note}</p>}
          </div>
          <div className="flex items-center gap-3">
            <p className="num text-base font-bold text-text">{formatMoney(a.balance, a.currency)}</p>
            <RowActions onEdit={() => onEdit(a)} onDelete={() => onDelete(a)} />
          </div>
        </div>
      ))}
    </div>
  );
}

function TransactionList({
  items, accountName, onEdit, onDelete,
}: {
  items: FinanceTransactionRecord[];
  accountName: (id: string | null) => string | null;
  onEdit: (t: FinanceTransactionRecord) => void;
  onDelete: (t: FinanceTransactionRecord) => void;
}) {
  if (items.length === 0) return <EmptyState icon={ArrowLeftRight} title="没有匹配的收支记录" description="调整筛选条件，或新增一笔收入、支出或转账。" />;
  return (
    <div className="space-y-2">
      {items.map((t) => {
        const Icon = TX_ICON[t.type];
        const sign = t.type === "income" ? "+" : t.type === "expense" ? "−" : "·";
        return (
          <div key={t.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-button bg-surface-2">
                <Icon className="h-4 w-4 text-muted" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-text">{t.category ?? TX_TYPE_LABEL[t.type]}</p>
                  <Badge tone="muted">{TX_TYPE_LABEL[t.type]}</Badge>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {accountName(t.accountId) ?? "未关联账户"} · {t.counterparty ?? "—"} · {new Date(t.occurredAt).toLocaleDateString("zh-CN")}
                  {t.note ? ` · ${t.note}` : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <p className={`num text-sm font-bold ${t.type === "income" ? "text-up" : t.type === "expense" ? "text-down" : "text-text"}`}>
                {sign}{formatMoney(t.amount, t.currency)}
              </p>
              <RowActions onEdit={() => onEdit(t)} onDelete={() => onDelete(t)} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AssetList({
  items, accountName, onEdit, onDelete,
}: {
  items: FinanceAssetRecord[];
  accountName: (id: string | null) => string | null;
  onEdit: (a: FinanceAssetRecord) => void;
  onDelete: (a: FinanceAssetRecord) => void;
}) {
  if (items.length === 0) return <EmptyState icon={Boxes} title="还没有登记资产" description="房产、车辆、收藏品、投资持仓等估值。" />;
  return (
    <div className="space-y-3">
      {items.map((a) => (
        <div key={a.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-text">{a.name}</h4>
              <Badge tone="muted">{ASSET_CATEGORY_LABEL[a.category as keyof typeof ASSET_CATEGORY_LABEL] ?? a.category}</Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {a.valuationDate ? `估值日 ${new Date(a.valuationDate).toLocaleDateString("zh-CN")}` : "未填估值日"}
              {a.sourceAccountId ? ` · 已计入账户「${accountName(a.sourceAccountId) ?? "—"}」` : ""}
              {a.note ? ` · ${a.note}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <p className="num text-base font-bold text-text">{formatMoney(a.amount, a.currency)}</p>
            <RowActions onEdit={() => onEdit(a)} onDelete={() => onDelete(a)} />
          </div>
        </div>
      ))}
    </div>
  );
}

function LiabilityList({
  items, onEdit, onDelete,
}: {
  items: FinanceLiabilityRecord[];
  onEdit: (l: FinanceLiabilityRecord) => void;
  onDelete: (l: FinanceLiabilityRecord) => void;
}) {
  if (items.length === 0) return <EmptyState icon={Scale} title="还没有登记负债" description="贷款、信用卡、借款、房贷等待偿还余额。" />;
  return (
    <div className="space-y-3">
      {items.map((l) => (
        <div key={l.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-text">{l.name}</h4>
              <Badge tone="down">{LIABILITY_CATEGORY_LABEL[l.category as keyof typeof LIABILITY_CATEGORY_LABEL] ?? l.category}</Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {l.dueDate ? `到期 ${new Date(l.dueDate).toLocaleDateString("zh-CN")}` : "未填到期日"}
              {l.note ? ` · ${l.note}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <p className="num text-base font-bold text-down">{formatMoney(l.amount, l.currency)}</p>
            <RowActions onEdit={() => onEdit(l)} onDelete={() => onDelete(l)} />
          </div>
        </div>
      ))}
    </div>
  );
}
