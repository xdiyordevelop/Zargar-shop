import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type {
  OrderPriority,
  OrderRecord,
  OrderStatus,
  PaymentKind,
  PaymentMethod,
} from "../../worker/types";
import { api, type PublicInfo } from "../api";
import { StatusBadge } from "./StatusBadge";
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
  formatDateShort,
  formatUzs,
  formatWeight,
} from "../utils/format";

interface AdminOrderDetailModalProps {
  orderId: number | null;
  info: PublicInfo | null;
  onClose: () => void;
  onUpdated: () => void;
}

const SOURCE_LABELS: Record<string, string> = {
  web: "Sayt orqali",
  telegram: "Telegram bot orqali",
  admin: "Admin qo'shgan",
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function AdminOrderDetailModal({
  orderId,
  info,
  onClose,
  onUpdated,
}: AdminOrderDetailModalProps) {
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState(false);

  // Tahrirlash maydonlari
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [ringSize, setRingSize] = useState("");
  const [status, setStatus] = useState<OrderStatus>("kutilmoqda");
  const [priority, setPriority] = useState<OrderPriority>("oddiy");
  const [estimatedWeight, setEstimatedWeight] = useState("");
  const [finalWeight, setFinalWeight] = useState("");
  const [hasLom, setHasLom] = useState(false);
  const [hasStones, setHasStones] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [lomWeight, setLomWeight] = useState("");
  const [lomProba, setLomProba] = useState("585");
  const [ugorPercent, setUgorPercent] = useState("8");
  const [goldPricePerG, setGoldPricePerG] = useState("950000");
  const [stoneDetails, setStoneDetails] = useState("");
  const [stonePrice, setStonePrice] = useState("0");
  const [laborPrice, setLaborPrice] = useState("0");
  const [totalPrice, setTotalPrice] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [notifyCustomer, setNotifyCustomer] = useState(true);

  // To'lov qo'shish
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("naqd");
  const [payKind, setPayKind] = useState<PaymentKind>("tolov");
  const [photoType, setPhotoType] = useState<"eskiz" | "tayyor" | "lom">("tayyor");
  const [deliverMethod, setDeliverMethod] = useState<PaymentMethod>("naqd");
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickCustomMsg, setQuickCustomMsg] = useState("");
  const [feedback, setFeedback] = useState("");
  const [detailTab, setDetailTab] = useState<"asosiy" | "tolov" | "rasm">("asosiy");

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      return;
    }
    setLoading(true);
    setFeedback("");
    setConfirmDeleteOrder(false);
    setDetailTab("asosiy");
    api
      .getAdminOrder(orderId)
      .then((res) => {
        const o = res.order;
        setOrder(o);
        setCustomerName(o.customer_name);
        setCustomerPhone(o.customer_phone);
        setRingSize(o.ring_size || "");
        setStatus(o.status);
        setPriority(o.priority || "oddiy");
        setEstimatedWeight(String(o.estimated_weight_g || "0"));
        setFinalWeight(o.final_weight_g > 0 ? String(o.final_weight_g) : "");
        setHasLom(o.has_lom);
        const stonesPresent = Boolean(o.stone_details?.trim()) || o.stone_price_uzs > 0;
        setHasStones(stonesPresent);
        setShowCalculator(o.has_lom || stonesPresent || o.labor_price_uzs > 0);
        setLomWeight(String(o.lom_weight_g || "0"));
        setLomProba(o.lom_proba || o.proba || "585");
        setUgorPercent(String(o.ugor_percent ?? info?.default_ugor_percent ?? 8));
        const base585 = info?.gold_585_price_uzs ?? 950000;
        const defaultRate =
          o.gold_price_per_g_uzs > 0
            ? o.gold_price_per_g_uzs
            : o.metal === "kumush"
              ? info?.silver_925_price_uzs ?? 45000
              : o.proba === "750"
                ? info?.gold_750_price_uzs ?? 1220000
                : o.proba === "999"
                  ? Math.round((base585 * 999) / 585 / 1000) * 1000
                  : base585;
        setGoldPricePerG(String(defaultRate));
        setStoneDetails(o.stone_details || "");
        setStonePrice(String(o.stone_price_uzs || "0"));
        setLaborPrice(String(o.labor_price_uzs || "0"));
        setTotalPrice(String(o.total_price_uzs || "0"));
        setDueDate(o.due_date || "");
        setAdminNotes(o.admin_notes || "");
      })
      .finally(() => setLoading(false));
  }, [orderId, info]);

  const calc = useMemo(() => {
    const fw = Number(finalWeight) || 0;
    const ew = Number(estimatedWeight) || 0;
    const target = fw > 0 ? fw : ew;
    const lom = hasLom ? Number(lomWeight) || 0 : 0;
    const ugor = Math.min(50, Math.max(0, Number(ugorPercent) || 0));
    const netLom = (lom * (100 - ugor)) / 100;
    const extraGold = Math.max(0, target - netLom);
    const surplus = hasLom ? Math.max(0, netLom - target) : 0;
    const goldCost = Math.round(extraGold * (Number(goldPricePerG) || 0));
    const stPrice = hasStones ? Number(stonePrice) || 0 : 0;
    const suggested = goldCost + stPrice + (Number(laborPrice) || 0);
    return { target, netLom, extraGold, surplus, goldCost, suggested };
  }, [finalWeight, estimatedWeight, hasLom, lomWeight, ugorPercent, goldPricePerG, hasStones, stonePrice, laborPrice]);

  if (!orderId) return null;

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!order) return;
    setSaving(true);
    setFeedback("");
    try {
      const res = await api.updateAdminOrder(order.id, {
        customer_name: customerName,
        customer_phone: customerPhone,
        ring_size: ringSize,
        status,
        priority,
        estimated_weight_g: Number(estimatedWeight) || 0,
        final_weight_g: Number(finalWeight) || 0,
        has_lom: hasLom,
        lom_weight_g: hasLom ? Number(lomWeight) || 0 : 0,
        lom_proba: lomProba,
        ugor_percent: Number(ugorPercent) || 8,
        gold_price_per_g_uzs: Number(goldPricePerG) || 0,
        stone_details: hasStones ? stoneDetails : "",
        stone_price_uzs: hasStones ? Number(stonePrice) || 0 : 0,
        labor_price_uzs: Number(laborPrice) || 0,
        total_price_uzs: Number(totalPrice) || 0,
        due_date: dueDate || null,
        admin_notes: adminNotes,
        notify_customer: notifyCustomer,
      });
      setOrder(res.order);
      setFeedback(
        res.telegram_notified
          ? "Saqlandi va mijozga Telegram xabari yuborildi!"
          : "O'zgarishlar saqlandi.",
      );
      onUpdated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Saqlashda xatolik");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddPayment(e: FormEvent) {
    e.preventDefault();
    if (!order) return;
    const amount = Number(payAmount);
    if (!amount || amount <= 0) return;
    try {
      const res = await api.addOrderPayment(order.id, {
        amount_uzs: amount,
        payment_method: payMethod,
        payment_kind: payKind,
      });
      setOrder(res.order);
      setPayAmount("");
      setFeedback("To'lov qo'shildi.");
      onUpdated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "To'lov qo'shilmadi");
    }
  }

  async function handleDeletePayment(paymentId: number) {
    if (!order) return;
    try {
      const res = await api.deleteOrderPayment(order.id, paymentId);
      setOrder(res.order);
      setFeedback("To'lov o'chirildi.");
      onUpdated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "To'lov o'chirilmadi");
    }
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!file || !order) return;
    try {
      const res = await api.uploadOrderPhoto(order.id, file, photoType);
      setOrder(res.order);
      setFeedback("Rasm yuklandi.");
      onUpdated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Rasm yuklanmadi");
    }
  }

  async function handleDeletePhoto(photoId: number) {
    if (!order) return;
    try {
      const res = await api.deleteOrderPhoto(order.id, photoId);
      setOrder(res.order);
      setFeedback("Rasm o'chirildi.");
      onUpdated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Rasm o'chirilmadi");
    }
  }

  async function handleQuickStatus(next: OrderStatus) {
    if (!order) return;
    setQuickBusy(true);
    setFeedback("");
    try {
      const res = await api.updateAdminOrder(order.id, {
        status: next,
        notify_customer: true,
      });
      setOrder(res.order);
      setStatus(res.order.status);
      setFeedback(
        res.telegram_notified
          ? `Holat "${STATUS_LABELS[next]}" ga o'zgardi va mijozga Telegramdan xabar yuborildi!`
          : `Holat "${STATUS_LABELS[next]}" ga o'zgardi.`,
      );
      onUpdated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Holat yangilanmadi");
    } finally {
      setQuickBusy(false);
    }
  }

  async function handleQuickDeliver(settleDebt: boolean) {
    if (!order) return;
    setQuickBusy(true);
    setFeedback("");
    try {
      const res = await api.deliverAdminOrder(order.id, {
        settle_debt: settleDebt,
        payment_method: deliverMethod,
        notify_customer: true,
      });
      setOrder(res.order);
      setStatus(res.order.status);
      setFeedback(
        res.telegram_notified
          ? "Zakaz topshirildi va mijozga Telegram xabari yuborildi!"
          : "Zakaz topshirildi deb belgilandi!",
      );
      onUpdated();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Topshirishda xatolik");
    } finally {
      setQuickBusy(false);
    }
  }

  async function handleSendCustomTelegram() {
    if (!order || !quickCustomMsg.trim()) return;
    setQuickBusy(true);
    setFeedback("");
    try {
      const res = await api.notifyOrderCustomer(order.id, quickCustomMsg.trim());
      setQuickCustomMsg("");
      setFeedback(
        res.telegram_notified
          ? "Xabar mijozning Telegramiga yuborildi!"
          : "Mijoz hali Telegram botga ulanmagan — avval bot ulash havolasini yuboring.",
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Xabar yuborilmadi");
    } finally {
      setQuickBusy(false);
    }
  }

  async function handleDeleteOrder() {
    if (!order) return;
    try {
      await api.deleteAdminOrder(order.id);
      onUpdated();
      onClose();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Zakaz o'chirilmadi");
    }
  }

  function handlePrintReceipt() {
    if (!order) return;
    const win = window.open("", "_blank", "width=460,height=720");
    if (!win) {
      setFeedback("Brauzerda yangi oyna ochishga ruxsat bering (Pop-up)");
      return;
    }
    const workshop = escapeHtml(info?.workshop_name || "Zargarlik Ustaxonasi");
    const workshopPhone = escapeHtml(info?.workshop_phone || "");
    const workshopAddr = escapeHtml(info?.workshop_address || "");
    const weightText =
      order.final_weight_g > 0
        ? `${formatWeight(order.final_weight_g)} (yakuniy)`
        : `~${formatWeight(order.estimated_weight_g)} (taxminiy)`;

    win.document.write(`<!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8" />
<title>Kvitansiya ${escapeHtml(order.order_code)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #1f1b16; margin: 24px; max-width: 380px; }
  h1 { font-size: 18px; margin: 0 0 4px; text-align: center; }
  .sub { font-size: 12px; color: #555; text-align: center; margin-bottom: 14px; }
  .box { border-top: 1px dashed #999; border-bottom: 1px dashed #999; padding: 10px 0; margin: 10px 0; font-size: 13px; }
  .row { display: flex; justify-content: space-between; margin: 5px 0; gap: 8px; }
  .bold { font-weight: bold; }
  .total { font-size: 15px; font-weight: bold; margin-top: 8px; }
  .footer { text-align: center; font-size: 11px; color: #666; margin-top: 18px; }
  @media print { button { display: none; } body { margin: 8px; } }
</style>
</head>
<body>
  <h1>${workshop}</h1>
  <div class="sub">${workshopPhone}${workshopAddr ? `<br/>${workshopAddr}` : ""}</div>
  <div class="box">
    <div class="row"><span>Zakaz kodi:</span><span class="bold">${escapeHtml(order.order_code)}</span></div>
    <div class="row"><span>Sana:</span><span>${escapeHtml(formatDateShort(order.created_at))}</span></div>
    <div class="row"><span>Mijoz:</span><span class="bold">${escapeHtml(order.customer_name)}</span></div>
    <div class="row"><span>Telefon:</span><span>${escapeHtml(order.customer_phone)}</span></div>
  </div>
  <div class="box">
    <div class="row"><span>Buyum:</span><span class="bold">${escapeHtml(order.title)}</span></div>
    <div class="row"><span>Metall / Proba:</span><span>${order.metal === "kumush" ? "Kumush" : "Oltin"} ${escapeHtml(order.proba)}</span></div>
    ${order.ring_size ? `<div class="row"><span>O'lchami:</span><span>${escapeHtml(order.ring_size)}</span></div>` : ""}
    <div class="row"><span>Og'irligi:</span><span>${escapeHtml(weightText)}</span></div>
    ${order.has_lom ? `<div class="row"><span>Olingan lom:</span><span>${escapeHtml(formatWeight(order.lom_weight_g))} (${escapeHtml(order.lom_proba)}, ugor ${order.ugor_percent}%)</span></div>` : ""}
    ${order.due_date ? `<div class="row"><span>Topshirish sanasi:</span><span class="bold">${escapeHtml(formatDateShort(order.due_date))}</span></div>` : ""}
  </div>
  <div class="box">
    <div class="row total"><span>Umumiy summa:</span><span>${escapeHtml(order.total_price_uzs > 0 ? formatUzs(order.total_price_uzs) : "Kelishiladi")}</span></div>
    <div class="row"><span>To'langan (zakalat):</span><span>${escapeHtml(formatUzs(order.paid_amount_uzs))}</span></div>
    <div class="row bold"><span>Qolgan qarz:</span><span>${escapeHtml(formatUzs(order.remaining_debt_uzs))}</span></div>
  </div>
  <div class="footer">Zakazingizni saytdagi "Zakazni tekshirish" bo'limida ${escapeHtml(order.order_code)} kodi bilan kuzatishingiz mumkin.</div>
  <div style="text-align:center;margin-top:16px;">
    <button onclick="window.print()" style="padding:8px 18px;font-size:13px;cursor:pointer;">Chop etish / PDF</button>
  </div>
</body>
</html>`);
    win.document.close();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1810]/50 p-2 backdrop-blur-xs sm:p-4">
      <div className="relative max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E7D8BA] bg-[#FFFDF9] p-4 shadow-2xl sm:max-h-[92vh] sm:rounded-3xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-[#6E6254] hover:bg-[#F3ECE1] sm:right-5 sm:top-5 sm:p-2"
        >
          <X className="h-5 w-5" />
        </button>

        {loading || !order ? (
          <div className="py-16 text-center text-sm text-[#6E6254]">Yuklanmoqda...</div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE6D6] pb-4 pr-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9A7228]">
                  {order.order_code} • {CATEGORY_LABELS[order.category]} • {order.metal === "kumush" ? "Kumush" : "Oltin"} {order.proba}
                  {order.queue_rank ? ` • #${order.queue_rank} navbatda` : ""}
                  {order.priority === "shoshilinch" ? " • ⚡ Shoshilinch" : ""}
                </p>
                <h3 className="font-serif-display mt-1 text-2xl font-bold text-[#221D17] sm:text-3xl">
                  {order.title}
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#5C5144]">
                  <span className="font-semibold text-[#221D17]">{order.customer_name}</span>
                  <span>•</span>
                  <span>{SOURCE_LABELS[order.source] ?? order.source}</span>
                  {order.customer_telegram_username && <span>• @{order.customer_telegram_username}</span>}
                  <a
                    href={`tel:${order.customer_phone.replace(/\s+/g, "")}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[#DFD2B8] bg-white px-2.5 py-0.5 font-semibold text-[#221D17] hover:border-[#B8862D]"
                  >
                    <Phone className="h-3 w-3 text-[#B8862D]" />
                    <span>{order.customer_phone}</span>
                  </a>
                  <a
                    href={
                      order.customer_telegram_username
                        ? `https://t.me/${order.customer_telegram_username.replace(/^@/, "")}`
                        : `https://t.me/+${order.customer_phone.replace(/\D/g, "")}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#DFD2B8] bg-white px-2.5 py-0.5 font-semibold text-[#8C6419] hover:border-[#B8862D]"
                  >
                    <MessageCircle className="h-3 w-3" />
                    <span>Telegram</span>
                  </a>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={order.status} />
                <button
                  type="button"
                  onClick={handlePrintReceipt}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD2B8] bg-white px-3 py-1.5 text-xs font-semibold text-[#4D4337] hover:border-[#B8862D]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#B8862D]" />
                  <span>Chek</span>
                </button>
              </div>
            </div>

            {order.customer_notes && (
              <div className="rounded-2xl border border-[#EAE0CD] bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#4D4337] sm:text-sm">
                <span className="font-semibold text-[#9A7228]">Mijoz izohi: </span>
                {order.customer_notes}
              </div>
            )}

            {feedback && (
              <div className="rounded-xl border border-[#DFC99B] bg-[#FAF4E6] px-4 py-2.5 text-sm font-medium text-[#7B5715]">
                {feedback}
              </div>
            )}

            {/* Moliya va Keyingi Qadam */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5D2AA] bg-[#FAF7F2] px-4 py-3">
              <div className="flex flex-wrap items-center gap-5 text-xs">
                <div>
                  <span className="text-[#7C6E5D]">Umumiy narx</span>
                  <p className="mt-0.5 text-sm font-bold text-[#221D17]">
                    {order.total_price_uzs > 0 ? formatUzs(order.total_price_uzs) : "Kelishiladi"}
                  </p>
                </div>
                <div>
                  <span className="text-[#7C6E5D]">To&apos;langan</span>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700">
                    {formatUzs(order.paid_amount_uzs)}
                  </p>
                </div>
                <div>
                  <span className="text-[#7C6E5D]">Qoldiq qarz</span>
                  <p
                    className={`mt-0.5 text-sm font-bold ${
                      order.remaining_debt_uzs > 0 ? "text-rose-700" : "text-[#6E6254]"
                    }`}
                  >
                    {order.remaining_debt_uzs > 0 ? formatUzs(order.remaining_debt_uzs) : "Yo'q"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {order.status === "kutilmoqda" && (
                  <button
                    type="button"
                    disabled={quickBusy}
                    onClick={() => handleQuickStatus("tasdiqlandi")}
                    className="rounded-full bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                  >
                    ✅ Tasdiqlash
                  </button>
                )}
                {order.status === "tasdiqlandi" && (
                  <button
                    type="button"
                    disabled={quickBusy}
                    onClick={() => handleQuickStatus("jarayonda")}
                    className="rounded-full bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    🔨 Ishni boshlash
                  </button>
                )}
                {order.status === "jarayonda" && (
                  <button
                    type="button"
                    disabled={quickBusy}
                    onClick={() => handleQuickStatus("tayyor")}
                    className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    💎 Tayyor bo&apos;ldi
                  </button>
                )}
                {order.status === "tayyor" && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {order.remaining_debt_uzs > 0 ? (
                      <>
                        <select
                          value={deliverMethod}
                          onChange={(e) => setDeliverMethod(e.target.value as PaymentMethod)}
                          className="rounded-full border border-[#DFD2B8] bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="naqd">Naqd</option>
                          <option value="karta">Karta</option>
                          <option value="otkazma">O&apos;tkazma</option>
                        </select>
                        <button
                          type="button"
                          disabled={quickBusy}
                          onClick={() => handleQuickDeliver(true)}
                          className="rounded-full bg-[#221D17] px-4 py-2 text-xs font-semibold text-[#F8E7BE] hover:bg-[#383026] disabled:opacity-60"
                        >
                          🤝 Qarzni yopib topshirish ({formatUzs(order.remaining_debt_uzs)})
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={quickBusy}
                        onClick={() => handleQuickDeliver(false)}
                        className="rounded-full bg-[#221D17] px-4 py-2 text-xs font-semibold text-[#F8E7BE] hover:bg-[#383026] disabled:opacity-60"
                      >
                        🤝 Mijozga topshirish
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Aniq 3 ta bo'lim */}
            <div className="flex flex-wrap gap-2 border-b border-[#EFE6D6] pb-3">
              <button
                type="button"
                onClick={() => setDetailTab("asosiy")}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  detailTab === "asosiy"
                    ? "bg-[#221D17] text-[#F8E7BE]"
                    : "border border-[#E5D7BC] bg-white text-[#5C5144]"
                }`}
              >
                📋 Asosiy va Narx
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("tolov")}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  detailTab === "tolov"
                    ? "bg-[#221D17] text-[#F8E7BE]"
                    : "border border-[#E5D7BC] bg-white text-[#5C5144]"
                }`}
              >
                💳 To&apos;lovlar ({order.payments.length})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("rasm")}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  detailTab === "rasm"
                    ? "bg-[#221D17] text-[#F8E7BE]"
                    : "border border-[#E5D7BC] bg-white text-[#5C5144]"
                }`}
              >
                🖼 Rasmlar ({order.photos.length}) va Xabar
              </button>
            </div>

            {detailTab === "asosiy" && (
            <form onSubmit={handleSave} className="space-y-4">
              {/* Mijoz ma'lumotlari */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Mijoz ismi
                  </label>
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Telefon</label>
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">O&apos;lcham</label>
                  <input
                    value={ringSize}
                    onChange={(e) => setRingSize(e.target.value)}
                    placeholder="17.5 / 45 sm"
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Bosqich (holat)</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm font-semibold"
                  >
                    {Object.entries(STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Navbat turi</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as OrderPriority)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm font-semibold"
                  >
                    <option value="oddiy">Oddiy</option>
                    <option value="shoshilinch">⚡ Shoshilinch</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Topshirish sanasi
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Taxminiy vazn (g)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={estimatedWeight}
                    onChange={(e) => setEstimatedWeight(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Yakuniy vazn (g)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={finalWeight}
                    onChange={(e) => setFinalWeight(e.target.value)}
                    placeholder="Bitgan vazni"
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Kelishilgan narx (so&apos;m)
                  </label>
                  <input
                    type="number"
                    value={totalPrice}
                    onChange={(e) => setTotalPrice(e.target.value)}
                    placeholder="0 = Kelishiladi"
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm font-bold text-[#221D17]"
                  />
                </div>
              </div>

              {/* Ixtiyoriy Lom, Tosh va Narx Kalkulyatori */}
              <div className="rounded-2xl border border-[#E5D2AA] bg-[#FAF7F2]">
                <button
                  type="button"
                  onClick={() => setShowCalculator((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-[#8C6419]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Calculator className="h-4 w-4" />
                    <span>Narx kalkulyatori (lom, tosh va ish haqini hisoblash)</span>
                  </span>
                  {showCalculator ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {showCalculator && (
                  <div className="space-y-3 border-t border-[#EAE0CD] px-4 pb-4 pt-3">
                    <div className="flex flex-wrap gap-5">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#221D17]">
                        <input
                          type="checkbox"
                          checked={hasLom}
                          onChange={(e) => setHasLom(e.target.checked)}
                          className="h-4 w-4 accent-[#B8862D]"
                        />
                        <span>Mijoz lom olib keldi</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#221D17]">
                        <input
                          type="checkbox"
                          checked={hasStones}
                          onChange={(e) => setHasStones(e.target.checked)}
                          className="h-4 w-4 accent-[#B8862D]"
                        />
                        <span>Tosh / bezak qo&apos;shiladi</span>
                      </label>
                    </div>

                    {hasLom && (
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                            Lom (g)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={lomWeight}
                            onChange={(e) => setLomWeight(e.target.value)}
                            className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                            Lom probasi
                          </label>
                          <input
                            value={lomProba}
                            onChange={(e) => setLomProba(e.target.value)}
                            className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                            Ugor (%)
                          </label>
                          <input
                            type="number"
                            value={ugorPercent}
                            onChange={(e) => setUgorPercent(e.target.value)}
                            className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                          1 g narxi ({order.proba} proba)
                        </label>
                        <input
                          type="number"
                          value={goldPricePerG}
                          onChange={(e) => setGoldPricePerG(e.target.value)}
                          className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                          Ish haqi (ustama)
                        </label>
                        <input
                          type="number"
                          value={laborPrice}
                          onChange={(e) => setLaborPrice(e.target.value)}
                          className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    {hasStones && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                            Toshlar tavsifi
                          </label>
                          <input
                            value={stoneDetails}
                            onChange={(e) => setStoneDetails(e.target.value)}
                            placeholder="Masalan: 1 brilliant"
                            className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                            Tosh narxi (so&apos;m)
                          </label>
                          <input
                            type="number"
                            value={stonePrice}
                            onChange={(e) => setStonePrice(e.target.value)}
                            className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7D8BA] bg-white px-3.5 py-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-3">
                        {hasLom ? (
                          <>
                            <span>
                              Sof lom: <strong>{formatWeight(calc.netLom)}</strong>
                            </span>
                            <span>
                              Qo&apos;shimcha: <strong>{formatWeight(calc.extraGold)}</strong>
                            </span>
                          </>
                        ) : (
                          <span>
                            Og&apos;irligi: <strong>{formatWeight(calc.target)}</strong>
                          </span>
                        )}
                        <span>
                          Hisoblangan narx: <strong className="text-[#8C6419]">{formatUzs(calc.suggested)}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTotalPrice(String(calc.suggested))}
                        className="rounded-full bg-[#FAF4E6] px-3 py-1 font-semibold text-[#8C6419] hover:bg-[#F3E5C5]"
                      >
                        Narxga qo&apos;llash
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                  Ustaxona ichki izohi (ixtiyoriy)
                </label>
                <input
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Masalan: Mijoz bilan narx kelishildi..."
                  className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#EAE0CD] bg-[#FAF7F2] px-3.5 py-2.5 text-xs font-semibold text-[#221D17]">
                <input
                  type="checkbox"
                  checked={notifyCustomer}
                  onChange={(e) => setNotifyCustomer(e.target.checked)}
                  className="accent-[#B8862D]"
                />
                <span>
                  Saqlaganda mijozga Telegram xabari yuborish{" "}
                  {order.customer_telegram_chat_id ? "(Bot ulangan ✅)" : "(Bot ulanmagan)"}
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="gold-gradient-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
                >
                  <Send className="h-4 w-4" />
                  <span>{saving ? "Saqlanmoqda..." : "O'zgarishlarni saqlash"}</span>
                </button>

                {!confirmDeleteOrder ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOrder(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Zakazni o&apos;chirish</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDeleteOrder}
                      className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Ha, o&apos;chirilsin
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOrder(false)}
                      className="rounded-full border border-[#DFD2B8] px-3 py-2 text-xs text-[#5C5144]"
                    >
                      Bekor
                    </button>
                  </div>
                )}
              </div>
            </form>
            )}

            {/* To'lovlar */}
            {detailTab === "tolov" && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-serif-display text-2xl font-bold text-[#221D17]">
                  To&apos;lovlar va Qarz
                </h4>
                <div className="flex gap-4 text-sm">
                  <span>
                    To&apos;langan:{" "}
                    <strong className="text-emerald-700">{formatUzs(order.paid_amount_uzs)}</strong>
                  </span>
                  <span>
                    Qoldiq:{" "}
                    <strong className="text-rose-700">{formatUzs(order.remaining_debt_uzs)}</strong>
                  </span>
                </div>
              </div>

              <form onSubmit={handleAddPayment} className="mt-3 flex flex-wrap gap-2">
                <input
                  type="number"
                  placeholder="Summa (so'm)"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="min-w-[140px] flex-1 rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                />
                <select
                  value={payKind}
                  onChange={(e) => setPayKind(e.target.value as PaymentKind)}
                  className="rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                >
                  <option value="zakalat">Zakalat</option>
                  <option value="tolov">To&apos;lov</option>
                </select>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                >
                  <option value="naqd">Naqd</option>
                  <option value="karta">Karta</option>
                  <option value="otkazma">O&apos;tkazma</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#221D17] px-4 py-2 text-sm font-semibold text-[#F7E8C6]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Qo&apos;shish</span>
                </button>
              </form>

              {order.payments.length > 0 && (
                <div className="mt-3 space-y-1.5 text-xs text-[#5C5144]">
                  {order.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3 py-2"
                    >
                      <span>
                        {p.payment_kind === "zakalat" ? "Zakalat" : "To'lov"} (
                        {PAYMENT_METHOD_LABELS[p.payment_method]}) • {formatDateShort(p.created_at)}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <strong className="text-[#221D17]">{formatUzs(p.amount_uzs)}</strong>
                        <button
                          type="button"
                          onClick={() => handleDeletePayment(p.id)}
                          title="To'lovni o'chirish"
                          className="rounded p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}

            {/* Rasmlar va Telegram Xabar */}
            {detailTab === "rasm" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#E5D2AA] bg-[#FAF7F2] p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9A7228]">
                  Mijozning Telegram botiga to&apos;g&apos;ridan-to&apos;g&apos;ri xabar
                </p>
                {order.customer_telegram_chat_id ? (
                  <div className="flex gap-2">
                    <input
                      value={quickCustomMsg}
                      onChange={(e) => setQuickCustomMsg(e.target.value)}
                      placeholder="Masalan: O'lchovga keling yoki tayyor rasmini yubordik..."
                      className="flex-1 rounded-full border border-[#DFD2B8] bg-white px-3.5 py-2 text-xs outline-none focus:border-[#B8862D]"
                    />
                    <button
                      type="button"
                      disabled={quickBusy || !quickCustomMsg.trim()}
                      onClick={handleSendCustomTelegram}
                      className="inline-flex items-center gap-1 rounded-full bg-[#B8862D] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Yuborish</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7C6E5D]">
                    <span>
                      Mijoz hali Telegram botga ulanmagan — havolani yuborsangiz holat xabarlari
                      avtomatik botiga boradi.
                    </span>
                    {info?.telegram_bot_username && (
                      <button
                        type="button"
                        onClick={() => {
                          const bot = info.telegram_bot_username.replace(/^@/, "");
                          const url = `https://t.me/${bot}?start=link_${order.order_code}_${order.track_token}`;
                          navigator.clipboard?.writeText(url).catch(() => undefined);
                          setFeedback(`Bot ulash havolasi nusxalandi: ${url}`);
                        }}
                        className="rounded-full border border-[#DFD2B8] bg-white px-3 py-1 font-semibold text-[#8C6419] hover:border-[#B8862D]"
                      >
                        🔗 Bot ulash havolasini nusxalash
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-serif-display text-2xl font-bold text-[#221D17]">Rasmlar</h4>
                <div className="flex items-center gap-2">
                  <select
                    value={photoType}
                    onChange={(e) => setPhotoType(e.target.value as "eskiz" | "tayyor" | "lom")}
                    className="rounded-full border border-[#DFD2B8] bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="tayyor">Tayyor buyum</option>
                    <option value="eskiz">Eskiz / namuna</option>
                    <option value="lom">Lom rasmi</option>
                  </select>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B979] bg-[#FAF4E6] px-3.5 py-1.5 text-xs font-semibold text-[#8C6419] hover:bg-[#F3E5C5]">
                    <ImagePlus className="h-4 w-4" />
                    <span>Rasm yuklash</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
              {order.photos.length > 0 ? (
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {order.photos.map((ph) => (
                    <div
                      key={ph.id}
                      className="group relative overflow-hidden rounded-2xl border border-[#EAE0CD]"
                    >
                      <img
                        src={ph.image_url}
                        alt={ph.photo_type}
                        className="aspect-square w-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                        {ph.photo_type}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(ph.id)}
                        title="Rasmni o'chirish"
                        className="absolute right-1.5 top-1.5 rounded-full bg-black/65 p-1 text-white hover:bg-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#8C7B68]">
                  Og&apos;irligi: {formatWeight(order.estimated_weight_g)} • Hozircha rasm yo&apos;q.
                </p>
              )}
              </div>
            </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
