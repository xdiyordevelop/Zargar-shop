import { useState, type FormEvent } from "react";
import { Check, Clock, Search, Send } from "lucide-react";
import type { OrderRecord, OrderStatus } from "../../worker/types";
import { api } from "../api";
import { StatusBadge } from "../components/StatusBadge";
import { CATEGORY_LABELS, formatDateShort, formatUzs, formatWeight } from "../utils/format";

const STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: "kutilmoqda", label: "Qabul qilindi" },
  { key: "tasdiqlandi", label: "Tasdiqlandi" },
  { key: "jarayonda", label: "Ustaxonada" },
  { key: "tayyor", label: "Tayyor" },
  { key: "topshirildi", label: "Topshirildi" },
];

export function TrackOrderPage() {
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<
    | (Partial<OrderRecord> & {
        photos: OrderRecord["photos"];
        telegram_connected?: boolean;
        telegram_deep_link?: string | null;
      })
    | null
  >(null);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    setError("");
    setOrder(null);
    setLoading(true);
    try {
      const res = await api.trackOrder(code, phone);
      setOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Zakaz topilmadi");
    } finally {
      setLoading(false);
    }
  }

  const currentIndex = order?.status
    ? STEPS.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="mx-auto max-w-3xl px-3.5 py-6 sm:px-6 sm:py-12">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5ECD9] px-3 py-1 text-[11px] font-semibold text-[#9A7228] sm:px-3.5 sm:text-xs">
          <Clock className="h-3.5 w-3.5" />
          Jonli holat kuzatuvi
        </span>
        <h1 className="font-serif-display mt-2.5 text-3xl font-bold text-[#221D17] sm:mt-3 sm:text-4xl">
          Zakaz holatini tekshirish
        </h1>
        <p className="mt-1.5 text-xs text-[#6E6254] sm:mt-2 sm:text-sm">
          Zakaz kodingiz (masalan: <strong>Z-1001</strong>) va telefon raqamingizning oxirgi 4 ta
          raqamini kiriting.
        </p>
      </div>

      <form onSubmit={handleSearch} className="luxury-card mt-5 rounded-2xl p-4 sm:mt-8 sm:rounded-3xl sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#4D4337]">Zakaz kodi</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Z-1001"
              className="w-full rounded-xl border border-[#DFD2B8] bg-[#FAF7F2] px-4 py-2.5 text-sm font-semibold uppercase outline-none focus:border-[#B8862D]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#4D4337]">
              Telefon raqam (yoki oxirgi 4 raqam)
            </label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="4567 yoki +998901234567"
              className="w-full rounded-xl border border-[#DFD2B8] bg-[#FAF7F2] px-4 py-2.5 text-sm outline-none focus:border-[#B8862D]"
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="gold-gradient-btn mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
        >
          <Search className="h-4 w-4" />
          <span>{loading ? "Qidirilmoqda..." : "Tekshirish"}</span>
        </button>
      </form>

      {order && (
        <div className="luxury-card mt-8 rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE6D6] pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9A7228]">
                {order.order_code} •{" "}
                {order.category ? CATEGORY_LABELS[order.category] : "Buyurtma"}
              </p>
              <h2 className="font-serif-display mt-1 text-3xl font-bold text-[#221D17]">
                {order.title}
              </h2>
            </div>
            {order.status && <StatusBadge status={order.status} />}
          </div>

          {order.status !== "bekor_qilindi" && (
            <div className="mt-6 grid grid-cols-5 gap-2">
              {STEPS.map((step, idx) => {
                const done = idx <= currentIndex;
                return (
                  <div key={step.key} className="text-center">
                    <div
                      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold ${
                        done
                          ? "border-[#B8862D] bg-[#B8862D] text-white"
                          : "border-[#DFD2B8] bg-[#FAF7F2] text-[#9B8B77]"
                      }`}
                    >
                      {done ? <Check className="h-4 w-4" /> : idx + 1}
                    </div>
                    <p
                      className={`mt-1.5 text-[11px] font-medium ${
                        done ? "text-[#221D17]" : "text-[#9B8B77]"
                      }`}
                    >
                      {step.label}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {order.queue_rank && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7D8BA] bg-[#FAF4E6] px-4 py-3 text-xs">
              <span className="font-semibold text-[#7B5715]">
                ⏳ Ustaxona navbatidagi o&apos;rningiz:{" "}
                <strong className="text-sm text-[#221D17]">#{order.queue_rank}</strong>
                {order.queue_rank > 1
                  ? ` (Sizdan oldin ${order.queue_rank - 1} ta zakaz navbatda)`
                  : " (Birinchi navbatda ishlanmoqda!)"}
              </span>
              {order.priority === "shoshilinch" && (
                <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  ⚡ Shoshilinch
                </span>
              )}
            </div>
          )}

          <div className="mt-6 grid gap-3 rounded-2xl bg-[#FAF7F2] p-4 text-sm sm:grid-cols-2">
            <div>
              <span className="text-[#6E6254]">Metall va proba:</span>{" "}
              <strong className="text-[#221D17]">
                {order.metal === "kumush" ? "Kumush" : "Oltin"} {order.proba}
              </strong>
            </div>
            {order.ring_size && (
              <div>
                <span className="text-[#6E6254]">O&apos;lchami:</span>{" "}
                <strong className="text-[#221D17]">{order.ring_size}</strong>
              </div>
            )}
            <div>
              <span className="text-[#6E6254]">Og&apos;irligi:</span>{" "}
              <strong className="text-[#221D17]">
                {order.final_weight_g && order.final_weight_g > 0
                  ? `${formatWeight(order.final_weight_g)} (yakuniy)`
                  : order.estimated_weight_g && order.estimated_weight_g > 0
                    ? `~${formatWeight(order.estimated_weight_g)}`
                    : "Aniqlanmoqda"}
              </strong>
            </div>
            <div>
              <span className="text-[#6E6254]">Topshirish sanasi:</span>{" "}
              <strong className="text-[#221D17]">{formatDateShort(order.due_date)}</strong>
            </div>
            <div>
              <span className="text-[#6E6254]">Umumiy summa:</span>{" "}
              <strong className="text-[#221D17]">
                {order.total_price_uzs && order.total_price_uzs > 0
                  ? formatUzs(order.total_price_uzs)
                  : "Kelishilmoqda"}
              </strong>
            </div>
            <div>
              <span className="text-[#6E6254]">To&apos;langan / Qoldiq:</span>{" "}
              <strong className="text-[#221D17]">
                {formatUzs(order.paid_amount_uzs)} / {formatUzs(order.remaining_debt_uzs)}
              </strong>
            </div>
          </div>

          {order.telegram_connected ? (
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              ✅ Telegram bot ulangan — buyurtma holati o&apos;zgarganda xabar avtomatik boradi.
            </div>
          ) : order.telegram_deep_link ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFC99B] bg-[#FAF4E6] px-4 py-3">
              <p className="text-xs text-[#5F5447]">
                Tayyor bo&apos;lganda Telegramdan xabar olish uchun botni ulang:
              </p>
              <a
                href={order.telegram_deep_link}
                target="_blank"
                rel="noreferrer"
                className="gold-gradient-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Telegram botga ulash</span>
              </a>
            </div>
          ) : null}

          {order.photos && order.photos.length > 0 && (
            <div className="mt-6">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#9A7228]">
                Biriktirilgan rasmlar
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {order.photos.map((ph, i) => (
                  <img
                    key={ph.id || i}
                    src={ph.image_url}
                    alt="Buyum rasmi"
                    className="aspect-square rounded-2xl border border-[#EAE0CD] object-cover"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
