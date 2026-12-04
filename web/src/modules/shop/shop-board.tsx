import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Store,
  Heart,
  History,
  Coins,
  ImageIcon,
  Lock,
  CheckCircle2,
} from "lucide-react";
import { Button, Badge, EmptyState, Dialog, Input } from "@/components/ui";
import { GoldBalance } from "@/components/game";
import {
  SHOP_CATEGORIES,
  SHOP_CATEGORY_LABEL,
  conditionMet,
  REDEEM_ERROR_LABEL,
  type ShopItemDTO,
  type ShopCategory,
  type RedeemErrorCode,
} from "@/lib/shop/domain";
import {
  getShopBoard,
  redeemShopItem,
  removeShopItem,
  updateShopItem,
  type ShopBoardDTO,
} from "@/storage/services";
import { fmtDateTime } from "@/lib/format";
import { genId } from "@/lib/id";
import { ShopItemDialog } from "./shop-item-dialog";

type Tab = "market" | "wishes" | "history";

export function ShopBoard() {
  const [board, setBoard] = useState<ShopBoardDTO | null>(null);
  const [tab, setTab] = useState<Tab>("market");
  const [category, setCategory] = useState<ShopCategory | "all">("all");
  const [query, setQuery] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ShopItemDTO | null>(null);
  const [detail, setDetail] = useState<ShopItemDTO | null>(null);
  const [redeemTarget, setRedeemTarget] = useState<ShopItemDTO | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ShopItemDTO | null>(null);
  const [pending, setPending] = useState(false);

  async function reload() {
    try {
      setBoard(await getShopBoard());
    } catch {
      setBoard(null);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  const items = board?.items ?? [];
  const redemptions = board?.redemptions ?? [];
  const goldBalance = board?.goldBalance ?? 0;
  const profile = { level: board?.level ?? 1, achievementCodes: board?.achievementCodes ?? [] };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => (category === "all" ? true : i.category === category))
      .filter((i) => {
        if (!q) return true;
        return [i.name, i.description].filter(Boolean).join(" ").toLowerCase().includes(q);
      });
  }, [items, category, query]);

  const market = visible.filter((i) => i.isListed && i.status === "active");
  const wishes = visible.filter((i) => i.isCustom);

  function canRedeem(i: ShopItemDTO): { ok: boolean; reason: string | null } {
    if (!conditionMet(i.unlockCondition, profile)) return { ok: false, reason: "未满足解锁条件" };
    if (i.redeemLimit != null && i.redeemedCount >= i.redeemLimit) return { ok: false, reason: "已达兑换上限" };
    if (goldBalance < i.goldPrice) return { ok: false, reason: "金币不足" };
    return { ok: true, reason: null };
  }

  async function confirmRedeem() {
    if (!redeemTarget) return;
    setPending(true);
    setRedeemError(null);
    try {
      const key = `redeem:${redeemTarget.id}:${genId()}`;
      const result = await redeemShopItem(redeemTarget.id, key);
      if (!result.ok) {
        setRedeemError(REDEEM_ERROR_LABEL[(result.error as RedeemErrorCode) ?? "ITEM_NOT_FOUND"]);
        return;
      }
      setFeedback(result.alreadyRedeemed ? "该兑换已存在，未重复扣款。" : `已兑换「${redeemTarget.name}」，−${result.goldSpent} GOLD。`);
      setRedeemTarget(null);
      await reload();
    } catch (err) {
      setRedeemError(err instanceof Error ? err.message : "兑换失败，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  async function toggleListed(item: ShopItemDTO) {
    await updateShopItem(item.id, {
      name: item.name,
      imageUrl: item.imageUrl,
      description: item.description ?? "",
      category: item.category ?? "other",
      goldPrice: item.goldPrice,
      unlockCondition: item.unlockCondition,
      redeemLimit: item.redeemLimit,
      isListed: !item.isListed,
      isCustom: item.isCustom,
    });
    await reload();
  }

  async function handleDelete() {
    if (!deleting) return;
    await removeShopItem(deleting.id);
    setDeleting(null);
    setDetail(null);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">商店</h1>
          <p className="mt-0.5 text-xs text-muted">用游戏 GOLD 兑换愿望；兑换在服务校验后统一扣款，失败不产生扣费。</p>
        </div>
        <div className="flex items-center gap-3">
          <GoldBalance amount={goldBalance} />
          <Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="h-4 w-4" /> 添加愿望
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-button border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-text">
          <CheckCircle2 className="h-4 w-4 text-primary" /> {feedback}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <TabButton active={tab === "market"} onClick={() => setTab("market")} icon={Store} label={`市场 ${market.length}`} />
        <TabButton active={tab === "wishes"} onClick={() => setTab("wishes")} icon={Heart} label={`愿望清单 ${wishes.length}`} />
        <TabButton active={tab === "history"} onClick={() => setTab("history")} icon={History} label={`兑换历史 ${redemptions.length}`} />
      </div>

      {tab !== "history" && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input className="pl-9" placeholder="搜索商品名称、描述" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select
            className="h-10 rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
            value={category}
            onChange={(e) => setCategory(e.target.value as ShopCategory | "all")}
          >
            <option value="all">全部分类</option>
            {SHOP_CATEGORIES.map((c) => (
              <option key={c} value={c}>{SHOP_CATEGORY_LABEL[c]}</option>
            ))}
          </select>
        </div>
      )}

      {tab === "market" && (
        market.length === 0 ? (
          <EmptyState icon={Store} title="市场暂无上架商品" description="在愿望清单里把商品上架，或添加一个新的愿望。" />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {market.map((i) => {
              const check = canRedeem(i);
              return <ShopCard key={i.id} item={i} check={check} onOpen={() => setDetail(i)} onRedeem={() => { setRedeemError(null); setRedeemTarget(i); }} />;
            })}
          </div>
        )
      )}

      {tab === "wishes" && (
        wishes.length === 0 ? (
          <EmptyState icon={Heart} title="愿望清单是空的" description="记下想奖励自己的东西：咖啡、书籍、相机、旅行、游戏或自由时间。" />
        ) : (
          <div className="space-y-2">
            {wishes.map((i) => (
              <WishRow
                key={i.id}
                item={i}
                onEdit={() => { setEditing(i); setFormOpen(true); }}
                onToggle={() => toggleListed(i)}
                onDelete={() => setDeleting(i)}
              />
            ))}
          </div>
        )
      )}

      {tab === "history" && <HistoryList redemptions={redemptions} />}

      {/* 详情 */}
      <Dialog
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail?.name ?? "商品详情"}
        footer={
          <>
            <Button variant="outline" onClick={() => setDetail(null)}>关闭</Button>
            {detail && (
              <>
                <Button variant="ghost" onClick={() => { setEditing(detail); setFormOpen(true); setDetail(null); }}>编辑</Button>
                <Button
                  onClick={() => { setRedeemError(null); setRedeemTarget(detail); setDetail(null); }}
                  disabled={!canRedeem(detail).ok}
                >
                  兑换
                </Button>
              </>
            )}
          </>
        }
      >
        {detail && <ShopDetail item={detail} check={canRedeem(detail)} />}
      </Dialog>

      {/* 兑换确认 */}
      <Dialog
        open={redeemTarget !== null}
        onClose={() => setRedeemTarget(null)}
        title="确认兑换"
        description="校验通过后才会扣减 GOLD；失败不产生任何扣款。"
        footer={
          <>
            <Button variant="outline" onClick={() => setRedeemTarget(null)} disabled={pending}>取消</Button>
            <Button onClick={confirmRedeem} loading={pending} disabled={redeemTarget ? !canRedeem(redeemTarget).ok : false}>
              确认兑换
            </Button>
          </>
        }
      >
        {redeemTarget && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-button bg-surface-2">
                {redeemTarget.imageUrl ? <img src={redeemTarget.imageUrl} alt={redeemTarget.name} className="h-full w-full object-cover" /> : <ImageIcon className="h-6 w-6 text-muted" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-text">{redeemTarget.name}</p>
                <p className="num mt-0.5 inline-flex items-center gap-1 text-text"><Coins className="h-3.5 w-3.5" /> {redeemTarget.goldPrice} GOLD</p>
              </div>
            </div>
            <p className="text-xs text-muted">当前余额 {goldBalance} GOLD</p>
            {redeemTarget.description && <p className="text-sm text-muted">{redeemTarget.description}</p>}
            {redeemError && <p className="text-xs text-down">{redeemError}</p>}
          </div>
        )}
      </Dialog>

      <ShopItemDialog
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        editing={editing}
        achievementCodes={profile.achievementCodes}
        onSaved={async () => { setFormOpen(false); setEditing(null); await reload(); }}
      />

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="删除商品"
        description="删除后不可恢复；已产生的兑换历史保留。"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)}>取消</Button>
            <Button variant="ghost" onClick={handleDelete}>确认删除</Button>
          </>
        }
      >
        {deleting && <p className="text-sm text-text">即将删除「{deleting.name}」。</p>}
      </Dialog>
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: typeof Store; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={active
        ? "inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary px-3 py-1.5 text-xs text-on-primary"
        : "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted hover:text-text"}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );
}

function conditionText(item: ShopItemDTO): string | null {
  const c = item.unlockCondition;
  if (!c) return null;
  const parts: string[] = [];
  if (c.requiredLevel != null) parts.push(`等级 ≥ ${c.requiredLevel}`);
  if (c.requiredAchievement) parts.push(`成就 ${c.requiredAchievement}`);
  return parts.length ? parts.join(" · ") : null;
}

function ShopCard({ item, check, onOpen, onRedeem }: { item: ShopItemDTO; check: { ok: boolean; reason: string | null }; onOpen: () => void; onRedeem: () => void }) {
  const cond = conditionText(item);
  const remaining = item.redeemLimit == null ? null : item.redeemLimit - item.redeemedCount;
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <button type="button" onClick={onOpen} className="block w-full">
        <div className="flex aspect-[4/3] items-center justify-center bg-surface-2">
          {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <ImageIcon className="h-8 w-8 text-muted" />}
        </div>
      </button>
      <div className="space-y-1.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold text-text">{item.name}</p>
          <span className="num inline-flex items-center gap-1 text-text"><Coins className="h-3.5 w-3.5" />{item.goldPrice}</span>
        </div>
        {cond && (
          <p className="inline-flex items-center gap-1 text-[11px] text-muted"><Lock className="h-3 w-3" /> {cond}</p>
        )}
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-muted">
            {remaining == null ? "不限次数" : `剩余 ${remaining} 次`}
          </span>
          <Button size="sm" variant={check.ok ? "primary" : "outline"} disabled={!check.ok} onClick={onRedeem}>
            {check.ok ? "兑换" : check.reason}
          </Button>
        </div>
      </div>
    </div>
  );
}

function WishRow({ item, onEdit, onToggle, onDelete }: { item: ShopItemDTO; onEdit: () => void; onToggle: () => void; onDelete: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-button bg-surface-2">
          {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <Heart className="h-5 w-5 text-muted" />}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-text">{item.name}</p>
            {!item.isListed && <Badge tone="muted">未上架</Badge>}
            <Badge tone="muted">{SHOP_CATEGORY_LABEL[item.category ?? "other"]}</Badge>
          </div>
          <p className="num mt-0.5 text-xs text-muted">{item.goldPrice} GOLD · 已兑 {item.redeemedCount}{item.redeemLimit != null ? ` / ${item.redeemLimit}` : ""}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button size="sm" variant="outline" onClick={onToggle}>{item.isListed ? "下架" : "上架"}</Button>
        <button type="button" onClick={onEdit} aria-label="编辑" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-text"><Pencil className="h-4 w-4" /></button>
        <button type="button" onClick={onDelete} aria-label="删除" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-down"><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

function ShopDetail({ item, check }: { item: ShopItemDTO; check: { ok: boolean; reason: string | null } }) {
  const cond = conditionText(item);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-button border border-line bg-surface-2">
          {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <ImageIcon className="h-8 w-8 text-muted" />}
        </div>
        <div>
          <p className="num inline-flex items-center gap-1 text-text"><Coins className="h-4 w-4" /> {item.goldPrice} GOLD</p>
          <p className="mt-1 text-xs text-muted">
            {item.redeemLimit == null ? "不限次数" : `上限 ${item.redeemLimit} 次`} · 已兑 {item.redeemedCount}
          </p>
        </div>
      </div>
      {item.description && <p className="text-sm text-muted">{item.description}</p>}
      {cond && <p className="inline-flex items-center gap-1 text-xs text-muted"><Lock className="h-3 w-3" /> 解锁条件：{cond}</p>}
      {!check.ok && <p className="text-xs text-down">{check.reason}</p>}
    </div>
  );
}

function HistoryList({ redemptions }: { redemptions: ShopBoardDTO["redemptions"] }) {
  if (redemptions.length === 0) {
    return <EmptyState icon={History} title="还没有兑换记录" description="兑换市场商品后，这里会保留兑换历史与扣币流水。" />;
  }
  return (
    <div className="space-y-2">
      {redemptions.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4">
          <div>
            <p className="text-sm font-semibold text-text">{r.itemName}</p>
            <p className="mt-0.5 text-xs text-muted">{fmtDateTime(r.redeemedAt)} · {r.status === "granted" ? "已兑换" : "已退回"}</p>
          </div>
          <p className="num text-sm font-bold text-down">−{r.goldSpent} GOLD</p>
        </div>
      ))}
    </div>
  );
}
