import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  LayoutGrid,
  List,
  Backpack,
  BellRing,
  ImageIcon,
  CalendarDays,
  ShieldCheck,
  RefreshCcw,
} from "lucide-react";
import { Button, Badge, EmptyState, Dialog, Input } from "@/components/ui";
import {
  ITEM_CATEGORIES,
  ITEM_CATEGORY_LABEL,
  QUALITY_LABEL,
  QUALITY_META,
  SLOT_LABEL,
  ITEM_STATUS_LABEL,
  ITEM_STATUS_TONE,
  SUB_CATEGORY_LABEL,
  SUB_PERIOD_LABEL,
  daysUntil,
  type ItemCategory,
} from "@/lib/inventory/domain";
import {
  listInventory,
  listSubscriptions,
  removeInventoryItem,
  removeSubscription,
} from "@/storage/services";
import type { InventoryItemRecord, SubscriptionRecord } from "@/storage/db";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { ItemDialog } from "./item-dialog";
import { SubscriptionDialog } from "./subscription-dialog";

type Tab = "items" | "subscriptions";
type ViewMode = "grid" | "list";

export function InventoryBoard() {
  const [items, setItems] = useState<InventoryItemRecord[]>([]);
  const [subs, setSubs] = useState<SubscriptionRecord[]>([]);
  const [tab, setTab] = useState<Tab>("items");
  const [view, setView] = useState<ViewMode>("grid");
  const [category, setCategory] = useState<ItemCategory | "all">("all");
  const [query, setQuery] = useState("");

  const [itemOpen, setItemOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItemRecord | null>(null);
  const [editingSub, setEditingSub] = useState<SubscriptionRecord | null>(null);
  const [detail, setDetail] = useState<InventoryItemRecord | null>(null);
  const [deleting, setDeleting] = useState<{ kind: Tab; id: string; title: string } | null>(null);

  async function reload() {
    try {
      setItems(await listInventory());
      setSubs(await listSubscriptions());
    } catch {
      setItems([]);
      setSubs([]);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => (category === "all" ? true : i.category === category))
      .filter((i) => {
        if (!q) return true;
        return [i.name, i.note, ITEM_CATEGORY_LABEL[i.category as ItemCategory]].join(" ").toLowerCase().includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [items, category, query]);

  async function handleDelete() {
    if (!deleting) return;
    if (deleting.kind === "items") await removeInventoryItem(deleting.id);
    else await removeSubscription(deleting.id);
    setDeleting(null);
    setDetail(null);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">背包</h1>
          <p className="mt-0.5 text-xs text-muted">现实装备、订阅与物品管理；品质由你设定，槽位冲突会在保存时拦截。</p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            if (tab === "items") { setEditingItem(null); setItemOpen(true); }
            else { setEditingSub(null); setSubOpen(true); }
          }}
        >
          <Plus className="h-4 w-4" /> {tab === "items" ? "新增装备" : "记录订阅"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTab("items")}
          className={tab === "items" ? "rounded-full border border-primary bg-primary px-3 py-1.5 text-xs text-on-primary" : "rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted hover:text-text"}
        >
          装备背包
        </button>
        <button
          type="button"
          onClick={() => setTab("subscriptions")}
          className={tab === "subscriptions" ? "rounded-full border border-primary bg-primary px-3 py-1.5 text-xs text-on-primary" : "rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted hover:text-text"}
        >
          订阅追踪
        </button>
      </div>

      {tab === "items" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <Input className="pl-9" placeholder="搜索装备名称、备注" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <select
              className="h-10 rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
              value={category}
              onChange={(e) => setCategory(e.target.value as ItemCategory | "all")}
            >
              <option value="all">全部分类</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>{ITEM_CATEGORY_LABEL[c]}</option>
              ))}
            </select>
            <div className="flex gap-1 rounded-button border border-line bg-surface-2 p-0.5">
              <button type="button" onClick={() => setView("grid")} aria-label="网格视图" className={view === "grid" ? "rounded-button bg-surface p-1.5 text-primary" : "p-1.5 text-muted"}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setView("list")} aria-label="列表视图" className={view === "list" ? "rounded-button bg-surface p-1.5 text-primary" : "p-1.5 text-muted"}>
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <EmptyState icon={Backpack} title="背包是空的" description="添加你的电子设备、摄影器材、AI 工具、软件会员或生活用品。" />
          ) : view === "grid" ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filteredItems.map((i) => (
                <ItemCard key={i.id} item={i} onOpen={() => setDetail(i)} />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredItems.map((i) => (
                <ItemRow key={i.id} item={i} onOpen={() => setDetail(i)} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "subscriptions" && <SubscriptionList subs={subs} onEdit={(s) => { setEditingSub(s); setSubOpen(true); }} onDelete={(s) => setDeleting({ kind: "subscriptions", id: s.id, title: s.serviceName })} />}

      {/* 详情 */}
      <Dialog
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail?.name ?? "装备详情"}
        footer={
          <>
            <Button variant="outline" onClick={() => setDetail(null)}>关闭</Button>
            <Button variant="ghost" onClick={() => detail && setDeleting({ kind: "items", id: detail.id, title: detail.name })}>删除</Button>
            <Button onClick={() => { if (detail) { setEditingItem(detail); setItemOpen(true); setDetail(null); } }}>编辑</Button>
          </>
        }
      >
        {detail && <ItemDetail item={detail} />}
      </Dialog>

      <ItemDialog
        open={itemOpen}
        onClose={() => { setItemOpen(false); setEditingItem(null); }}
        editing={editingItem}
        onSaved={async () => { setItemOpen(false); setEditingItem(null); await reload(); }}
      />
      <SubscriptionDialog
        open={subOpen}
        onClose={() => { setSubOpen(false); setEditingSub(null); }}
        editing={editingSub}
        onSaved={async () => { setSubOpen(false); setEditingSub(null); await reload(); }}
      />

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="删除"
        description="删除后不可恢复。"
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

function QualityBadge({ quality }: { quality: InventoryItemRecord["quality"] }) {
  const meta = QUALITY_META[quality];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.bar}`} />
      {QUALITY_LABEL[quality]}
    </span>
  );
}

function ItemCard({ item, onOpen }: { item: InventoryItemRecord; onOpen: () => void }) {
  const meta = QUALITY_META[item.quality];
  return (
    <button type="button" onClick={onOpen} className="group overflow-hidden rounded-card border border-line bg-surface text-left transition-colors hover:border-primary/40">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-surface-2">
        {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <ImageIcon className="h-8 w-8 text-muted" />}
      </div>
      <div className="space-y-1.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold text-text">{item.name}</p>
          <QualityBadge quality={item.quality} />
        </div>
        <p className="text-[11px] text-muted">{ITEM_CATEGORY_LABEL[item.category as ItemCategory]} · {SLOT_LABEL[item.slot]}</p>
        <div className="flex items-center justify-between text-[11px] text-muted">
          <span className={meta.text}>{QUALITY_LABEL[item.quality]}</span>
          {item.currentValue != null && <span className="num">估值 {item.currentValue.toFixed(2)}</span>}
        </div>
      </div>
    </button>
  );
}

function ItemRow({ item, onOpen }: { item: InventoryItemRecord; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-card border border-line bg-surface p-3 text-left hover:border-primary/40">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-button bg-surface-2">
        {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <ImageIcon className="h-5 w-5 text-muted" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-text">{item.name}</p>
          <QualityBadge quality={item.quality} />
          <Badge tone={ITEM_STATUS_TONE[item.status]}>{ITEM_STATUS_LABEL[item.status]}</Badge>
        </div>
        <p className="mt-0.5 text-xs text-muted">
          {ITEM_CATEGORY_LABEL[item.category as ItemCategory]} · {SLOT_LABEL[item.slot]}
          {item.currentValue != null ? ` · 估值 ${item.currentValue.toFixed(2)}` : ""}
        </p>
      </div>
    </button>
  );
}

function ItemDetail({ item }: { item: InventoryItemRecord }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-button border border-line bg-surface-2">
          {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <ImageIcon className="h-8 w-8 text-muted" />}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <QualityBadge quality={item.quality} />
            <Badge tone={ITEM_STATUS_TONE[item.status]}>{ITEM_STATUS_LABEL[item.status]}</Badge>
          </div>
          <p className="mt-1 text-xs text-muted">{ITEM_CATEGORY_LABEL[item.category as ItemCategory]} · {SLOT_LABEL[item.slot]}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-xs text-muted">购买价格</dt><dd className="num mt-0.5 text-text">{item.purchasePrice != null ? item.purchasePrice.toFixed(2) : "—"}</dd></div>
        <div><dt className="text-xs text-muted">当前估值</dt><dd className="num mt-0.5 text-text">{item.currentValue != null ? item.currentValue.toFixed(2) : "—"}</dd></div>
        <div><dt className="text-xs text-muted">购买日期</dt><dd className="mt-0.5 text-text">{fmtDate(item.purchaseDate)}</dd></div>
        <div><dt className="text-xs text-muted">保修到期</dt><dd className="mt-0.5 text-text">{fmtDate(item.warrantyExpires)}</dd></div>
        <div><dt className="text-xs text-muted">订阅到期</dt><dd className="mt-0.5 text-text">{fmtDate(item.subscriptionExpires)}</dd></div>
      </dl>
      {item.note && <p className="rounded-button bg-surface-2 px-3 py-2 text-xs text-muted">{item.note}</p>}
    </div>
  );
}

function SubscriptionList({
  subs, onEdit, onDelete,
}: {
  subs: SubscriptionRecord[];
  onEdit: (s: SubscriptionRecord) => void;
  onDelete: (s: SubscriptionRecord) => void;
}) {
  if (subs.length === 0) {
    return <EmptyState icon={BellRing} title="还没有订阅记录" description="记录 GPT、Claude、Adobe 等会员；只做提醒，不执行真实支付。" />;
  }
  const sorted = [...subs].sort((a, b) => (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"));
  return (
    <div className="space-y-2">
      {sorted.map((s) => {
        const days = daysUntil(s.expiryDate);
        const expired = days != null && days < 0;
        const soon = days != null && days >= 0 && days <= 7;
        return (
          <div key={s.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-text">{s.serviceName}</p>
                <Badge tone="muted">{SUB_CATEGORY_LABEL[s.category]}</Badge>
                <Badge tone="muted">{SUB_PERIOD_LABEL[s.period]}</Badge>
                {s.autoRenew && <Badge tone="primary">自动续费</Badge>}
                {expired && <Badge tone="down">已过期</Badge>}
                {soon && !expired && <Badge tone="primary">即将到期</Badge>}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                <span className="num">{s.amount.toFixed(2)} {s.currency}</span>
                <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" /> 开始 {fmtDate(s.startDate)}</span>
                <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> 到期 {fmtDate(s.expiryDate)}</span>
                {days != null && !expired && <span>剩余 {days} 天</span>}
                {s.remindAt && <span className="inline-flex items-center gap-1"><RefreshCcw className="h-3 w-3" /> 提醒 {fmtDateTime(s.remindAt)}</span>}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={() => onEdit(s)} aria-label="编辑" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-text">
                <Pencil className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onDelete(s)} aria-label="删除" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-down">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
