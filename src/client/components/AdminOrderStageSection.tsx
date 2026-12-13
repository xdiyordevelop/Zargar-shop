import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Pencil } from "lucide-react";
import type { OrderRecord, OrderStatus } from "../../worker/types";
import { StatusBadge } from "./StatusBadge";
import { CATEGORY_LABELS, formatDateShort, formatUzs, formatWeight } from "../utils/format";

export type OrderStageTone = "amber" | "gold" | "emerald" | "neutral";

interface AdminOrderStageSectionProps {
  title: string;
  subtitle: string;
  tone: OrderStageTone;
  orders: OrderRecord[];
  showQueueControls?: boolean;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  emptyText?: string;
  onSelectOrder: (orderId: number) => void;
  onQuickAction: (order: OrderRecord) => void;
  onMoveQueue: (orderId: number, direction: "up" | "down") => void;
}

const TONE_STYLES: Record<
  OrderStageTone,
  { border: string; headerBg: string; dot: string; badge: string }
> = {
  amber: {
    border: "border-amber-200",
    headerBg: "bg-amber-50/80",
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-900",
  },
  gold: {
    border: "border-[#DFC99B]",
    headerBg: "bg-[#FAF4E6]",
    dot: "bg-[#B8862D]",
    badge: "bg-[#221D17] text-[#F8E7BE]",
  },
  emerald: {
    border: "border-emerald-200",
    headerBg: "bg-emerald-50/80",
    dot: "bg-emerald-600",
    badge: "bg-emerald-100 text-emerald-900",
  },
  neutral: {
    border: "border-[#E6DAC2]",
    headerBg: "bg-[#F7F2E9]",
    dot: "bg-[#8C7B68]",
    badge: "bg-[#EAE0CD] text-[#4D4337]",
  },
};

const SOURCE_LABELS: Record<string, string> = {
  web: "Sayt",
  telegram: "Bot",
  admin: "Admin",
};

function isDueSoonOrOverdue(dueDate: string | null, status: OrderStatus): boolean {
  if (!dueDate || status === "topshirildi" || status === "bekor_qilindi") return false;
  const due = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(due.getTime())) return false;
  const limit = new Date();
  limit.setHours(0, 0, 0, 0);
  limit.setDate(limit.getDate() + 2);
  return due.getTime() <= limit.getTime();
}

function getQuickActionLabel(o: OrderRecord): string | null {
  if (o.status === "kutilmoqda") return "✅ Tasdiqlash";
  if (o.status === "tasdiqlandi") return "🔨 Ishga olish";
  if (o.status === "jarayonda") return "💎 Tayyor";
  if (o.status === "tayyor") return "🤝 Topshirish";
  return null;
}

export function AdminOrderStageSection({
  title,
  subtitle,
  tone,
  orders,
  showQueueControls = false,
  collapsible = false,
  defaultCollapsed = false,
  emptyText = "Bu bo'limda zakaz yo'q.",
  onSelectOrder,
  onQuickAction,
  onMoveQueue,
}: AdminOrderStageSectionProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const style = TONE_STYLES[tone];

  return (
    <section className={`luxury-card overflow-hidden rounded-2xl border sm:rounded-3xl ${style.border}`}>
      <div
        onClick={collapsible ? () => setCollapsed((v) => !v) : undefined}
        className={`flex items-center justify-between gap-2.5 border-b border-[#EFE6D6] px-3.5 py-2.5 sm:px-5 sm:py-3.5 ${style.headerBg} ${
          collapsible ? "cursor-pointer select-none" : ""
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-serif-display truncate text-base font-bold text-[#221D17] sm:text-xl">
                {title}
              </h2>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold sm:px-2.5 sm:text-xs ${style.badge}`}>
                {orders.length} ta
              </span>
            </div>
            <p className="truncate text-[11px] text-[#6E6254] sm:text-xs">{subtitle}</p>
          </div>
        </div>

        {collapsible && (
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DFD2B8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4D4337] sm:px-3 sm:text-xs"
          >
            <span>{collapsed ? "Ko'rish" : "Yopish"}</span>
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {!collapsed && (
        <>
          {orders.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[#8C7B68]">{emptyText}</div>
          ) : (
            <>
              {/* Telefon uchun ixcham kartochkalar */}
              <div className="divide-y divide-[#F3ECE0] md:hidden">
                {orders.map((o, idx) => {
                  const urgent = isDueSoonOrOverdue(o.due_date, o.status);
                  const quickLabel = getQuickActionLabel(o);
                  const canMoveUp = showQueueControls && idx > 0 && orders[idx - 1].priority === o.priority;
                  const canMoveDown =
                    showQueueControls && idx < orders.length - 1 && orders[idx + 1].priority === o.priority;

                  return (
                    <div
                      key={o.id}
                      onClick={() => onSelectOrder(o.id)}
                      className="cursor-pointer space-y-2.5 p-4 transition-colors hover:bg-[#FAF5EB]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {showQueueControls && o.queue_rank && (
                              <span className="rounded-full bg-[#221D17] px-2 py-0.5 text-[11px] font-bold text-[#F8E7BE]">
                                #{o.queue_rank}
                              </span>
                            )}
                            <span className="whitespace-nowrap text-sm font-bold text-[#8C6419]">
                              {o.order_code}
                            </span>
                            {o.priority === "shoshilinch" && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                ⚡ Shoshilinch
                              </span>
                            )}
                            <span className="rounded bg-[#F3ECE1] px-1.5 py-0.5 text-[10px] font-medium text-[#6E6254]">
                              {SOURCE_LABELS[o.source] ?? o.source}
                            </span>
                          </div>
                          <p className="mt-1 font-semibold text-[#221D17]">{o.title}</p>
                          <p className="text-xs text-[#5C5144]">
                            {o.customer_name} • <span className="whitespace-nowrap">{o.customer_phone}</span>
                          </p>
                        </div>
                        <StatusBadge status={o.status} />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5144]">
                        <span>
                          {o.final_weight_g > 0
                            ? formatWeight(o.final_weight_g)
                            : `~${formatWeight(o.estimated_weight_g)}`}
                          {o.has_lom ? ` (Lom: ${formatWeight(o.lom_weight_g)})` : ""}
                        </span>
                        <span className="font-semibold text-[#221D17]">
                          {o.total_price_uzs > 0 ? formatUzs(o.total_price_uzs) : "Kelishiladi"}
                          {o.remaining_debt_uzs > 0 && (
                            <span className="ml-1.5 text-rose-700">
                              (Qarz: {formatUzs(o.remaining_debt_uzs)})
                            </span>
                          )}
                        </span>
                        {o.due_date && (
                          <span className={urgent ? "font-semibold text-rose-700" : ""}>
                            Muddat: {formatDateShort(o.due_date)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3ECE0] pt-2.5">
                        <div className="flex items-center gap-1">
                          {showQueueControls && (
                            <>
                              <button
                                type="button"
                                disabled={!canMoveUp}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveQueue(o.id, "up");
                                }}
                                title="Navbatda yuqoriga"
                                className="rounded-lg border border-[#DFD2B8] bg-white p-1.5 text-[#5C5144] disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={!canMoveDown}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveQueue(o.id, "down");
                                }}
                                title="Navbatda pastga"
                                className="rounded-lg border border-[#DFD2B8] bg-white p-1.5 text-[#5C5144] disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectOrder(o.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-[#DFD2B8] bg-white px-3 py-1 text-xs font-semibold text-[#4D4337]"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Ochish</span>
                          </button>
                          {quickLabel && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickAction(o);
                              }}
                              className="rounded-full border border-[#D8B979] bg-[#FAF4E6] px-3 py-1 text-xs font-semibold text-[#8C6419]"
                            >
                              {quickLabel}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Kompyuter uchun aniq jadval */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EFE6D6] bg-[#FAF7F2] text-[11px] uppercase tracking-wide text-[#7C6E5D]">
                    <tr>
                      <th className="px-4 py-2.5">{showQueueControls ? "Navbat / Kod" : "Kod"}</th>
                      <th className="px-4 py-2.5">Mijoz</th>
                      <th className="px-4 py-2.5">Buyum va Vazn</th>
                      <th className="px-4 py-2.5">Summa / Qarz</th>
                      <th className="px-4 py-2.5">Holat / Muddat</th>
                      <th className="px-4 py-2.5 text-right">Amallar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3ECE0]">
                    {orders.map((o, idx) => {
                      const urgent = isDueSoonOrOverdue(o.due_date, o.status);
                      const quickLabel = getQuickActionLabel(o);
                      const canMoveUp = showQueueControls && idx > 0 && orders[idx - 1].priority === o.priority;
                      const canMoveDown =
                        showQueueControls && idx < orders.length - 1 && orders[idx + 1].priority === o.priority;

                      return (
                        <tr
                          key={o.id}
                          onClick={() => onSelectOrder(o.id)}
                          className="cursor-pointer transition-colors hover:bg-[#FAF5EB]"
                        >
                          <td className="px-4 py-3 align-top">
                            <div className="flex items-center gap-2">
                              {showQueueControls && o.queue_rank && (
                                <span className="whitespace-nowrap rounded-full bg-[#221D17] px-2.5 py-0.5 text-xs font-bold text-[#F8E7BE]">
                                  #{o.queue_rank}
                                </span>
                              )}
                              <span className="whitespace-nowrap font-bold text-[#8C6419]">
                                {o.order_code}
                              </span>
                              {showQueueControls && (
                                <span className="inline-flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={!canMoveUp}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onMoveQueue(o.id, "up");
                                    }}
                                    title="Navbatda yuqoriga"
                                    className="rounded p-0.5 text-[#7C6E5D] hover:bg-[#EFE4CC] hover:text-[#221D17] disabled:opacity-25 disabled:hover:bg-transparent"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!canMoveDown}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onMoveQueue(o.id, "down");
                                    }}
                                    title="Navbatda pastga"
                                    className="rounded p-0.5 text-[#7C6E5D] hover:bg-[#EFE4CC] hover:text-[#221D17] disabled:opacity-25 disabled:hover:bg-transparent"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              <span className="rounded bg-[#F3ECE1] px-1.5 py-0.5 text-[10px] font-semibold text-[#6E6254]">
                                {SOURCE_LABELS[o.source] ?? o.source}
                              </span>
                              {o.priority === "shoshilinch" && (
                                <span className="whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  ⚡ Shoshilinch
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3 align-top">
                            <p className="font-semibold text-[#221D17]">{o.customer_name}</p>
                            <p className="whitespace-nowrap text-xs text-[#6E6254]">
                              {o.customer_phone}
                            </p>
                            {o.customer_telegram_chat_id && (
                              <span className="mt-0.5 inline-block text-[10px] font-medium text-emerald-700">
                                • Telegram ulangan
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 align-top">
                            <p className="font-medium text-[#221D17]">{o.title}</p>
                            <p className="text-xs text-[#6E6254]">
                              {CATEGORY_LABELS[o.category]} • {o.proba} •{" "}
                              <strong className="text-[#221D17]">
                                {o.final_weight_g > 0
                                  ? formatWeight(o.final_weight_g)
                                  : `~${formatWeight(o.estimated_weight_g)}`}
                              </strong>
                            </p>
                            {o.has_lom && (
                              <p className="text-xs text-[#9A7228]">
                                Lom: {formatWeight(o.lom_weight_g)} ({o.lom_proba})
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3 align-top text-xs">
                            <p className="whitespace-nowrap font-semibold text-[#221D17]">
                              {o.total_price_uzs > 0 ? formatUzs(o.total_price_uzs) : "Kelishiladi"}
                            </p>
                            {o.remaining_debt_uzs > 0 ? (
                              <p className="whitespace-nowrap font-medium text-rose-700">
                                Qarz: {formatUzs(o.remaining_debt_uzs)}
                              </p>
                            ) : o.total_price_uzs > 0 ? (
                              <p className="text-emerald-700">To&apos;langan ✅</p>
                            ) : null}
                          </td>

                          <td className="px-4 py-3 align-top">
                            <StatusBadge status={o.status} />
                            <p
                              className={`mt-1 whitespace-nowrap text-xs ${
                                urgent ? "font-bold text-rose-700" : "text-[#6E6254]"
                              }`}
                            >
                              {o.due_date ? `Muddat: ${formatDateShort(o.due_date)}` : "Muddat yo'q"}
                            </p>
                          </td>

                          <td className="px-4 py-3 text-right align-top">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {quickLabel && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onQuickAction(o);
                                  }}
                                  className="whitespace-nowrap rounded-full border border-[#D8B979] bg-[#FAF4E6] px-3 py-1 text-xs font-semibold text-[#8C6419] transition-colors hover:bg-[#B8862D] hover:text-white"
                                >
                                  {quickLabel}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectOrder(o.id);
                                }}
                                title="Batafsil ko'rish va tahrirlash"
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#DFD2B8] bg-white px-3 py-1 text-xs font-semibold text-[#4D4337] hover:border-[#B8862D] hover:text-[#221D17]"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Ochish</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
