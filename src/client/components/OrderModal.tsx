import { useState, type FormEvent } from "react";
import { CheckCircle2, ImagePlus, Send, Sparkles, X } from "lucide-react";
import type { GalleryItem, JewelryCategory, MetalType } from "../../worker/types";
import { api } from "../api";
import { CATEGORY_LABELS, formatUzs, formatWeight } from "../utils/format";

interface OrderModalProps {
  isOpen: boolean;
  selectedItem: GalleryItem | null;
  activeQueueCount?: number;
  onClose: () => void;
}

export function OrderModal({ isOpen, selectedItem, activeQueueCount = 0, onClose }: OrderModalProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [telegramUsername, setTelegramUsername] = useState("");
  const [category, setCategory] = useState<JewelryCategory>(selectedItem?.category ?? "uzuk");
  const [title, setTitle] = useState(selectedItem ? selectedItem.title : "");
  const [metal, setMetal] = useState<MetalType>(selectedItem?.metal ?? "oltin");
  const [proba, setProba] = useState(selectedItem?.proba ?? "585");
  const [ringSize, setRingSize] = useState("");
  const [estimatedWeight, setEstimatedWeight] = useState(
    selectedItem?.approx_weight_g ? String(selectedItem.approx_weight_g) : "",
  );
  const [hasLom, setHasLom] = useState(false);
  const [lomWeight, setLomWeight] = useState("");
  const [notes, setNotes] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{
    order_code: string;
    queue_rank: number | null;
    telegram_deep_link: string | null;
  } | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("customer_name", customerName);
      fd.append("customer_phone", customerPhone);
      fd.append("telegram_username", telegramUsername);
      fd.append("category", category);
      fd.append("title", title || `${CATEGORY_LABELS[category]} buyurtmasi`);
      fd.append("metal", metal);
      fd.append("proba", proba);
      fd.append("ring_size", ringSize);
      fd.append("estimated_weight_g", estimatedWeight || "0");
      fd.append("has_lom", hasLom ? "true" : "false");
      fd.append("lom_weight_g", hasLom ? lomWeight || "0" : "0");
      fd.append("customer_notes", notes);
      if (selectedItem) {
        fd.append("gallery_item_id", String(selectedItem.id));
      }
      if (photoFile) {
        fd.append("photo", photoFile);
      }

      const res = await api.submitPublicOrder(fd);
      setSuccess({
        order_code: res.order_code,
        queue_rank: res.queue_rank,
        telegram_deep_link: res.telegram_deep_link,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1810]/50 p-2 backdrop-blur-xs sm:p-4">
      <div className="relative max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E7D8BA] bg-[#FFFDF9] p-4 shadow-2xl sm:max-h-[92vh] sm:rounded-3xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-[#6E6254] transition-colors hover:bg-[#F3ECE1] hover:text-[#221D17] sm:right-5 sm:top-5 sm:p-2"
          aria-label="Yopish"
        >
          <X className="h-5 w-5" />
        </button>

        {success ? (
          <div className="py-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="font-serif-display mt-4 text-3xl font-bold text-[#221D17]">
              Zakazingiz qabul qilindi!
            </h3>
            <p className="mt-2 text-sm text-[#6E6254]">
              Tez orada zargarimiz siz bilan bog&apos;lanib, o&apos;lcham va narxni tasdiqlaydi.
            </p>

            <div className="mx-auto mt-6 max-w-xs rounded-2xl border border-[#E7D8BA] bg-[#FAF7F2] p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-[#9A7228]">
                Sizning zakaz kodingiz
              </p>
              <p className="mt-1 text-3xl font-bold tracking-wide text-[#221D17]">
                {success.order_code}
              </p>
              {success.queue_rank && (
                <p className="mt-1.5 inline-block rounded-full bg-[#EFE4CC] px-3 py-0.5 text-xs font-bold text-[#8C6419]">
                  Navbatdagi o&apos;rningiz: #{success.queue_rank}
                </p>
              )}
              <p className="mt-1.5 text-xs text-[#6E6254]">
                Saytdagi &quot;Zakazni tekshirish&quot; bo&apos;limi uchun saqlab qo&apos;ying
              </p>
            </div>

            <div className="mx-auto mt-5 max-w-sm rounded-2xl border border-[#DFC99B] bg-[#FAF4E6]/70 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6419]">
                Telegram orqali xabardor bo&apos;ling
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5F5447]">
                Buyurtmangiz holati o&apos;zgarganda va tayyor bo&apos;lganda zargar sizga
                to&apos;g&apos;ridan-to&apos;g&apos;ri Telegram bot orqali xabar yuboradi.
              </p>

              {success.telegram_deep_link ? (
                <a
                  href={success.telegram_deep_link}
                  target="_blank"
                  rel="noreferrer"
                  className="gold-gradient-btn mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
                >
                  <Send className="h-4 w-4" />
                  <span>Telegram botga o&apos;tish (Start)</span>
                </a>
              ) : (
                <p className="mt-2.5 rounded-xl border border-[#E7D8BA] bg-white px-3 py-2 text-[11px] text-[#7C6E5D]">
                  Bot havolasi chiqishi uchun Admin panel &rarr; Sozlamalar bo&apos;limida{" "}
                  <strong>Telegram bot username</strong> ni kiriting.
                </p>
              )}
            </div>

            <div className="mt-5">
              <button
                type="button"
                onClick={onClose}
                className="text-sm font-medium text-[#6E6254] hover:text-[#221D17]"
              >
                Saytga qaytish
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5ECD9] px-3 py-1 text-xs font-semibold text-[#9A7228]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Individual buyurtma
                </span>
                {activeQueueCount > 0 && (
                  <span className="rounded-full border border-[#E7D8BA] bg-[#FAF7F2] px-3 py-1 text-xs font-medium text-[#6E6254]">
                    Hozir navbatda: <strong>{activeQueueCount} ta</strong> zakaz
                  </span>
                )}
              </div>
              <h3 className="font-serif-display mt-3 text-3xl font-bold text-[#221D17]">
                Zargarga zakaz berish
              </h3>
              <p className="mt-1 text-sm text-[#6E6254]">
                Ma&apos;lumotlarni qoldiring — ustamiz siz bilan bog&apos;lanib, aniq hisob-kitob qiladi.
              </p>
            </div>

            {selectedItem && (
              <div className="mt-4 flex items-center gap-3.5 rounded-2xl border border-[#EAE0CD] bg-[#FAF7F2] p-3">
                <img
                  src={selectedItem.image_url}
                  alt={selectedItem.title}
                  className="h-14 w-14 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#221D17]">
                    {selectedItem.title}
                  </p>
                  <p className="text-xs text-[#6E6254]">
                    {selectedItem.proba} proba •{" "}
                    {selectedItem.approx_weight_g > 0
                      ? `~${formatWeight(selectedItem.approx_weight_g)}`
                      : ""}{" "}
                    {selectedItem.approx_price_uzs > 0
                      ? `• ~${formatUzs(selectedItem.approx_price_uzs)}`
                      : ""}
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Ismingiz *
                  </label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Masalan: Dilnoza"
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#B8862D]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Telefon raqamingiz *
                  </label>
                  <input
                    required
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#B8862D]"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Buyum turi
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as JewelryCategory)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#B8862D]"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Telegram (ixtiyoriy)
                  </label>
                  <input
                    value={telegramUsername}
                    onChange={(e) => setTelegramUsername(e.target.value)}
                    placeholder="@username"
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#B8862D]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                  Buyum nomi / qisqacha
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Brilliant toshli uzuk"
                  className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#B8862D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Metall</label>
                  <select
                    value={metal}
                    onChange={(e) => {
                      const m = e.target.value as MetalType;
                      setMetal(m);
                      setProba(m === "kumush" ? "925" : "585");
                    }}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm outline-none focus:border-[#B8862D]"
                  >
                    <option value="oltin">Oltin</option>
                    <option value="kumush">Kumush</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Proba</label>
                  <select
                    value={proba}
                    onChange={(e) => setProba(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm outline-none focus:border-[#B8862D]"
                  >
                    {metal === "oltin" ? (
                      <>
                        <option value="585">585</option>
                        <option value="750">750</option>
                        <option value="999">999</option>
                      </>
                    ) : (
                      <>
                        <option value="925">925</option>
                        <option value="999">999</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">O&apos;lcham</label>
                  <input
                    value={ringSize}
                    onChange={(e) => setRingSize(e.target.value)}
                    placeholder="17.5 / 45 sm"
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm outline-none focus:border-[#B8862D]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                    Taxminiy (g)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={estimatedWeight}
                    onChange={(e) => setEstimatedWeight(e.target.value)}
                    placeholder="5.0"
                    className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm outline-none focus:border-[#B8862D]"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-[#EAE0CD] bg-[#FAF7F2] p-3.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#221D17]">
                  <input
                    type="checkbox"
                    checked={hasLom}
                    onChange={(e) => setHasLom(e.target.checked)}
                    className="h-4 w-4 accent-[#B8862D]"
                  />
                  <span>Menda o&apos;z tillam (lom) bor, shundan yasattirmoqchiman</span>
                </label>
                {hasLom && (
                  <div className="mt-3">
                    <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                      Taxminiy lom og&apos;irligi (gramm)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={lomWeight}
                      onChange={(e) => setLomWeight(e.target.value)}
                      placeholder="Masalan: 8.5"
                      className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#B8862D]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                  Eskiz yoki namuna rasmini yuklash (ixtiyoriy)
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#D6C39E] bg-[#FAF7F2] px-4 py-3 text-sm text-[#6E6254] transition-colors hover:border-[#B8862D] hover:text-[#221D17]">
                  <ImagePlus className="h-4 w-4 text-[#B8862D]" />
                  <span>{photoFile ? photoFile.name : "Telefondan rasm tanlash (JPG/PNG)"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                  Qo&apos;shimcha istaklar / izoh
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Masalan: Tosh rangi, yozuv yoki topshirish muddati haqida..."
                  className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#B8862D]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="gold-gradient-btn w-full rounded-full py-3.5 text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? "Yuborilmoqda..." : "Zakazni yuborish"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
