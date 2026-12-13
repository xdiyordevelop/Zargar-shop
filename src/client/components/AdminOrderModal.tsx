import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Calculator, ImagePlus, X } from "lucide-react";
import type {
  JewelryCategory,
  MetalType,
  OrderPriority,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
} from "../../worker/types";
import { api, type PublicInfo } from "../api";
import { CATEGORY_LABELS, formatUzs, formatWeight } from "../utils/format";

interface AdminOrderModalProps {
  isOpen: boolean;
  info: PublicInfo | null;
  onClose: () => void;
  onCreated: (order: OrderRecord) => void;
}

export function AdminOrderModal({ isOpen, info, onClose, onCreated }: AdminOrderModalProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [foundCustomer, setFoundCustomer] = useState<string | null>(null);
  const [category, setCategory] = useState<JewelryCategory>("uzuk");
  const [title, setTitle] = useState("");
  const [metal, setMetal] = useState<MetalType>("oltin");
  const [proba, setProba] = useState("585");
  const [ringSize, setRingSize] = useState("");
  const [estimatedWeight, setEstimatedWeight] = useState("5");
  const [hasLom, setHasLom] = useState(false);
  const [lomWeight, setLomWeight] = useState("0");
  const [lomProba, setLomProba] = useState("585");
  const [ugorPercent, setUgorPercent] = useState(String(info?.default_ugor_percent ?? 8));
  const [goldPricePerG, setGoldPricePerG] = useState(String(info?.gold_585_price_uzs ?? 950000));
  const [stoneDetails, setStoneDetails] = useState("");
  const [stonePrice, setStonePrice] = useState("0");
  const [laborPrice, setLaborPrice] = useState("1000000");
  const [manualTotal, setManualTotal] = useState("");
  const [zakalat, setZakalat] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("naqd");
  const [status, setStatus] = useState<OrderStatus>("tasdiqlandi");
  const [priority, setPriority] = useState<OrderPriority>("oddiy");
  const [dueDate, setDueDate] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Har safar modal ochilganda formani tozalash
  useEffect(() => {
    if (!isOpen) return;
    setCustomerName("");
    setCustomerPhone("");
    setFoundCustomer(null);
    setCategory("uzuk");
    setTitle("");
    setMetal("oltin");
    setProba("585");
    setRingSize("");
    setEstimatedWeight("5");
    setHasLom(false);
    setLomWeight("0");
    setLomProba("585");
    setUgorPercent(String(info?.default_ugor_percent ?? 8));
    setGoldPricePerG(String(info?.gold_585_price_uzs ?? 950000));
    setStoneDetails("");
    setStonePrice("0");
    setLaborPrice("1000000");
    setManualTotal("");
    setZakalat("0");
    setPaymentMethod("naqd");
    setStatus("tasdiqlandi");
    setPriority("oddiy");
    setDueDate("");
    setAdminNotes("");
    setPhotoUrl("");
    setError("");
  }, [isOpen, info]);

  // Telefon raqam kiritilganda eski mijozni avtomatik topish
  useEffect(() => {
    if (!isOpen) return;
    const digits = customerPhone.replace(/\D/g, "");
    if (digits.length < 9) {
      setFoundCustomer(null);
      return;
    }
    const timer = setTimeout(() => {
      api
        .lookupCustomerByPhone(customerPhone)
        .then((res) => {
          if (res.customer) {
            setFoundCustomer(res.customer.name);
            setCustomerName((prev) => (prev.trim() ? prev : res.customer!.name));
          } else {
            setFoundCustomer(null);
          }
        })
        .catch(() => setFoundCustomer(null));
    }, 300);
    return () => clearTimeout(timer);
  }, [customerPhone, isOpen]);

  const calc = useMemo(() => {
    const target = Number(estimatedWeight) || 0;
    const lom = hasLom ? Number(lomWeight) || 0 : 0;
    const ugor = Math.min(50, Math.max(0, Number(ugorPercent) || 0));
    const netLom = (lom * (100 - ugor)) / 100;
    const extraGold = Math.max(0, target - netLom);
    const surplus = hasLom ? Math.max(0, netLom - target) : 0;
    const goldCost = Math.round(extraGold * (Number(goldPricePerG) || 0));
    const suggested = goldCost + (Number(stonePrice) || 0) + (Number(laborPrice) || 0);
    return { netLom, extraGold, surplus, goldCost, suggested };
  }, [estimatedWeight, hasLom, lomWeight, ugorPercent, goldPricePerG, stonePrice, laborPrice]);

  if (!isOpen) return null;

  async function handlePhotoUpload(file: File | undefined) {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const res = await api.uploadAdminImage(file);
      setPhotoUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rasm yuklanmadi");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const finalTotal = manualTotal.trim() ? Number(manualTotal) : calc.suggested;
      const res = await api.createAdminOrder({
        customer_name: customerName,
        customer_phone: customerPhone,
        category,
        title: title || `${CATEGORY_LABELS[category]} buyurtmasi`,
        metal,
        proba,
        ring_size: ringSize,
        estimated_weight_g: Number(estimatedWeight) || 0,
        has_lom: hasLom,
        lom_weight_g: hasLom ? Number(lomWeight) || 0 : 0,
        lom_proba: lomProba,
        ugor_percent: Number(ugorPercent) || 8,
        gold_price_per_g_uzs: Number(goldPricePerG) || 0,
        stone_details: stoneDetails,
        stone_price_uzs: Number(stonePrice) || 0,
        labor_price_uzs: Number(laborPrice) || 0,
        total_price_uzs: finalTotal,
        zakalat_uzs: Number(zakalat) || 0,
        payment_method: paymentMethod,
        status,
        priority,
        due_date: dueDate,
        admin_notes: adminNotes,
        photo_url: photoUrl || undefined,
      });
      onCreated(res.order);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Zakaz yaratishda xatolik");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1810]/50 p-2 backdrop-blur-xs sm:p-4">
      <div className="relative max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E7D8BA] bg-[#FFFDF9] p-4 shadow-2xl sm:max-h-[92vh] sm:rounded-3xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-[#6E6254] hover:bg-[#F3ECE1] sm:right-5 sm:top-5 sm:p-2"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="font-serif-display text-3xl font-bold text-[#221D17]">
          Yangi zakaz kiritish (Zargar)
        </h3>
        <p className="mt-1 text-sm text-[#6E6254]">
          Lom, ugor, ish haqi va zakalat bilan to&apos;liq buyurtma ochish.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Telefon *</label>
              <input
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+998 90 123 45 67"
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm outline-none focus:border-[#B8862D]"
              />
              {foundCustomer && (
                <p className="mt-1 text-[11px] font-medium text-emerald-700">
                  Mavjud mijoz topildi: {foundCustomer}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Mijoz ismi *</label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Mijoz ismi"
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm outline-none focus:border-[#B8862D]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Turi</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as JewelryCategory)}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Buyum nomi</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masalan: 18 razmer shohona uzuk"
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Metall</label>
              <select
                value={metal}
                onChange={(e) => {
                  const m = e.target.value as MetalType;
                  setMetal(m);
                  if (m === "kumush") {
                    setProba("925");
                    setGoldPricePerG(String(info?.silver_925_price_uzs ?? 45000));
                  } else {
                    setProba("585");
                    setGoldPricePerG(String(info?.gold_585_price_uzs ?? 950000));
                  }
                }}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              >
                <option value="oltin">Oltin</option>
                <option value="kumush">Kumush</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Proba</label>
              <input
                value={proba}
                onChange={(e) => setProba(e.target.value)}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">O&apos;lcham</label>
              <input
                value={ringSize}
                onChange={(e) => setRingSize(e.target.value)}
                placeholder="17.5"
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Taxminiy og&apos;irlik (g)
              </label>
              <input
                type="number"
                step="0.01"
                value={estimatedWeight}
                onChange={(e) => setEstimatedWeight(e.target.value)}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Lom va Ugor Kalkulyator */}
          <div className="rounded-2xl border border-[#E5D2AA] bg-[#FAF7F2] p-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#221D17]">
              <input
                type="checkbox"
                checked={hasLom}
                onChange={(e) => setHasLom(e.target.checked)}
                className="h-4 w-4 accent-[#B8862D]"
              />
              <span>Mijoz lom olib keldi</span>
            </label>

            {hasLom && (
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Lom (g)</label>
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
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Ugor (%)</label>
                  <input
                    type="number"
                    value={ugorPercent}
                    onChange={(e) => setUgorPercent(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="mt-3 grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                  1 g narxi (so&apos;m)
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
                  Tosh narxi
                </label>
                <input
                  type="number"
                  value={stonePrice}
                  onChange={(e) => setStonePrice(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Ish haqi</label>
                <input
                  type="number"
                  value={laborPrice}
                  onChange={(e) => setLaborPrice(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7D8BA] bg-white px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-[#8C6419]">
                <Calculator className="h-4 w-4" />
                Hisob-kitob:
              </span>
              {hasLom && (
                <span>
                  Sof lom: <strong>{formatWeight(calc.netLom)}</strong>
                </span>
              )}
              <span>
                Qo&apos;shiladigan metal: <strong>{formatWeight(calc.extraGold)}</strong>
              </span>
              {calc.surplus > 0 && (
                <span className="text-emerald-700">
                  Ortiqcha lom: <strong>{formatWeight(calc.surplus)}</strong>
                </span>
              )}
              <span>
                Tavsiya summa: <strong>{formatUzs(calc.suggested)}</strong>
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Yakuniy kelishilgan summa
              </label>
              <input
                type="number"
                value={manualTotal}
                onChange={(e) => setManualTotal(e.target.value)}
                placeholder={String(calc.suggested)}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Zakalat (avans)
              </label>
              <input
                type="number"
                value={zakalat}
                onChange={(e) => setZakalat(e.target.value)}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                To&apos;lov turi
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              >
                <option value="naqd">Naqd</option>
                <option value="karta">Karta</option>
                <option value="otkazma">O&apos;tkazma</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              >
                <option value="tasdiqlandi">Tasdiqlandi</option>
                <option value="jarayonda">Jarayonda</option>
                <option value="tayyor">Tayyor</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Navbat turi</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as OrderPriority)}
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              >
                <option value="oddiy">Oddiy navbat</option>
                <option value="shoshilinch">⚡ Shoshilinch (VIP)</option>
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
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Toshlar</label>
              <input
                value={stoneDetails}
                onChange={(e) => setStoneDetails(e.target.value)}
                placeholder="Masalan: 1 ta brilliant"
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Eskiz / Buyum rasmi (ixtiyoriy)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#D6C39E] bg-[#FAF7F2] px-3 py-2.5 text-xs font-semibold text-[#8C6419]">
                <ImagePlus className="h-4 w-4" />
                <span>
                  {uploadingPhoto
                    ? "Yuklanmoqda..."
                    : photoUrl
                      ? "Rasm biriktirildi ✅"
                      : "Rasm yuklash"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                />
              </label>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Ustaxona ichki izohi
              </label>
              <input
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Ichki izoh..."
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="gold-gradient-btn w-full rounded-full py-3 text-sm font-semibold disabled:opacity-60"
          >
            {submitting ? "Saqlanmoqda..." : "Zakazni saqlash"}
          </button>
        </form>
      </div>
    </div>
  );
}
