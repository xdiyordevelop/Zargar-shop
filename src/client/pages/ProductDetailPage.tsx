import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Gem,
  Play,
  Scale,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { GalleryItem, GalleryMediaItem } from "../../worker/types";
import { api, type PublicInfo } from "../api";
import { CATEGORY_LABELS, formatUzs, formatWeight } from "../utils/format";

interface ProductDetailPageProps {
  productId: number;
  info: PublicInfo | null;
  onBackHome: () => void;
  onOpenProduct: (id: number) => void;
  onOrderItem: (item: GalleryItem) => void;
}

export function ProductDetailPage({
  productId,
  info,
  onBackHome,
  onOpenProduct,
  onOrderItem,
}: ProductDetailPageProps) {
  const [item, setItem] = useState<GalleryItem | null>(null);
  const [related, setRelated] = useState<GalleryItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setActiveIndex(0);
    api
      .getGalleryItem(productId)
      .then((res) => {
        if (!cancelled) {
          setItem(res.item);
          setRelated(res.related);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Mahsulot topilmadi");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="h-[460px] animate-pulse rounded-3xl border border-[#EAE0CD] bg-white/70 lg:col-span-7" />
          <div className="h-[460px] animate-pulse rounded-3xl border border-[#EAE0CD] bg-white/70 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Gem className="mx-auto h-12 w-12 text-[#C59B38]" />
        <h1 className="font-serif-display mt-4 text-3xl font-bold text-[#221D17]">
          {error || "Mahsulot topilmadi"}
        </h1>
        <button
          type="button"
          onClick={onBackHome}
          className="gold-gradient-btn mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Galereyaga qaytish</span>
        </button>
      </div>
    );
  }

  const mediaList: GalleryMediaItem[] =
    item.media && item.media.length > 0
      ? item.media
      : [
          {
            id: 0,
            gallery_item_id: item.id,
            media_type: "image",
            media_url: item.image_url,
            sort_order: 0,
          },
        ];

  const activeMedia = mediaList[activeIndex] ?? mediaList[0];

  const botUrl = info?.telegram_bot_username
    ? `https://t.me/${info.telegram_bot_username.replace(/^@/, "")}`
    : null;

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard mavjud bo'lmasa jim o'tamiz
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-3.5 pb-20 pt-4 sm:px-6 sm:py-10 lg:pb-10">
      {/* Breadcrumb + Orqaga */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-6">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#7B6D5D] sm:gap-2 sm:text-sm">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1 font-semibold text-[#8C6419] hover:underline sm:gap-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Galereya</span>
          </button>
          <span>/</span>
          <span>{CATEGORY_LABELS[item.category]}</span>
          <span>/</span>
          <span className="line-clamp-1 font-medium text-[#221D17]">{item.title}</span>
        </div>
      </div>

      {/* Mobilda: Rasm -> Narx/Tugma -> Tavsif; Kompyuterda: Chap (Rasm+Tavsif), O'ng (Sticky Narx/Tugma) */}
      <div className="grid gap-4 sm:gap-8 lg:grid-cols-12 lg:items-start">
        {/* Media karuseli */}
        <div className="lg:col-span-7 lg:row-start-1">
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:gap-3.5">
            {/* Yon tarafdagi miniatyuralar (thumbnails) */}
            {mediaList.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1 sm:w-20 sm:flex-col sm:overflow-y-auto sm:pb-0">
                {mediaList.map((m, idx) => (
                  <button
                    key={`${m.media_url}-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 transition-all sm:h-20 sm:w-20 ${
                      idx === activeIndex
                        ? "border-[#B8862D] ring-2 ring-[#EBD9B4]"
                        : "border-[#EAE0CD] opacity-75 hover:opacity-100"
                    }`}
                  >
                    {m.media_type === "video" ? (
                      <div className="relative flex h-full w-full items-center justify-center bg-[#221D17] text-[#F8E7BE]">
                        <video src={m.media_url} className="h-full w-full object-cover opacity-75" muted />
                        <span className="absolute flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#221D17]">
                          <Play className="h-3.5 w-3.5 fill-current" />
                        </span>
                      </div>
                    ) : (
                      <img src={m.media_url} alt="" className="h-full w-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* Asosiy katta rasm / video oynasi */}
            <div className="luxury-card relative flex-1 overflow-hidden rounded-2xl bg-[#FBF7EF] sm:rounded-3xl">
              <div className="relative aspect-[4/3] w-full">
                {activeMedia.media_type === "video" ? (
                  <video
                    key={activeMedia.media_url}
                    src={activeMedia.media_url}
                    controls
                    playsInline
                    autoPlay
                    muted
                    loop
                    className="h-full w-full bg-[#1C1712] object-contain"
                  />
                ) : (
                  <img
                    src={activeMedia.media_url}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                )}

                {mediaList.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex((prev) => (prev - 1 + mediaList.length) % mediaList.length)
                      }
                      aria-label="Oldingi media"
                      className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-[#E7D8BA] bg-white/90 p-2 text-[#221D17] shadow-sm transition hover:bg-white"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveIndex((prev) => (prev + 1) % mediaList.length)}
                      aria-label="Keyingi media"
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-[#E7D8BA] bg-white/90 p-2 text-[#221D17] shadow-sm transition hover:bg-white"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                    <div className="absolute bottom-3 right-3 rounded-full bg-[#221D17]/80 px-3 py-1 text-xs font-semibold text-[#F8E7BE]">
                      {activeIndex + 1} / {mediaList.length}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* O'ng ustun (Mobilda rasm tagidan chiqadi): Narx va Buyurtma kartochkasi */}
        <div className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
          <div className="luxury-card sticky top-20 rounded-2xl p-4 sm:rounded-3xl sm:p-7">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="rounded-full border border-[#E7D8BA] bg-[#FAF4E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#8C6419] sm:px-3 sm:py-1 sm:text-xs">
                {CATEGORY_LABELS[item.category]}
              </span>
              <span className="rounded-full bg-[#221D17] px-2.5 py-0.5 text-[11px] font-semibold text-[#F8E7BE] sm:px-3 sm:py-1 sm:text-xs">
                {item.proba} {item.metal === "oltin" ? "Oltin" : "Kumush"}
              </span>
            </div>

            <h1 className="font-serif-display mt-3 text-2xl font-bold leading-tight text-[#221D17] sm:mt-4 sm:text-4xl">
              {item.title}
            </h1>

            {/* Narx bloki */}
            <div className="mt-3.5 rounded-2xl border border-[#E8DAC0] bg-[#FAF7F2] p-3.5 sm:mt-5 sm:p-4">
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8C7B68] sm:text-xs">
                    Taxminiy narxi
                  </p>
                  <p className="mt-0.5 whitespace-nowrap text-xl font-bold text-[#221D17] sm:mt-1 sm:text-3xl">
                    {item.approx_price_uzs > 0 ? formatUzs(item.approx_price_uzs) : "Kelishiladi"}
                  </p>
                </div>
                {item.approx_weight_g > 0 && (
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8C7B68] sm:text-xs">
                      Og&apos;irligi
                    </p>
                    <p className="mt-0.5 whitespace-nowrap text-base font-bold text-[#8C6419] sm:mt-1 sm:text-lg">
                      ~{formatWeight(item.approx_weight_g)}
                    </p>
                  </div>
                )}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#6E6254] sm:text-xs">
                Yakuniy narx siz tanlagan o&apos;lcham, toshlar va o&apos;zingiz bergan lom
                og&apos;irligiga qarab aniqlanadi.
              </p>
            </div>

            {/* Tugmalar */}
            <div className="mt-4 space-y-2 sm:mt-6 sm:space-y-2.5">
              <button
                type="button"
                onClick={() => onOrderItem(item)}
                className="gold-gradient-btn inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-semibold sm:py-3.5 sm:text-sm"
              >
                <Sparkles className="h-4 w-4" />
                <span>Zakaz berish</span>
              </button>

              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DFD2B8] bg-white py-2 text-xs font-semibold text-[#4D4337] hover:border-[#B8862D] sm:py-2.5"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Nusxalandi!</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5 text-[#B8862D]" />
                      <span>Ulashish</span>
                    </>
                  )}
                </button>

                {botUrl ? (
                  <a
                    href={botUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DFD2B8] bg-white py-2 text-xs font-semibold text-[#8C6419] hover:border-[#B8862D] sm:py-2.5"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Telegramda so&apos;rash</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DFD2B8] bg-white py-2 text-xs font-semibold text-[#4D4337] hover:border-[#B8862D] sm:py-2.5"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Boshqa mahsulotlar</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[#F0E7D6] pt-3.5 text-[11px] text-[#6E6254] sm:mt-5 sm:pt-4 sm:text-xs">
              <p className="flex items-center gap-2">
                <Scale className="h-3.5 w-3.5 shrink-0 text-[#B8862D]" />
                <span>0.01 g aniqlikdagi tarozi va shaffof ugor hisobi</span>
              </p>
              <p className="flex items-center gap-2">
                <Award className="h-3.5 w-3.5 shrink-0 text-[#B8862D]" />
                <span>Proba va sifatga ustaxona kafolati</span>
              </p>
              <p className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#B8862D]" />
                <span>Tayyor bo&apos;lganda Telegramdan xabar va rasm</span>
              </p>
            </div>
          </div>
        </div>

        {/* Tavsif va 3 qadam */}
        <div className="space-y-4 sm:space-y-6 lg:col-span-7 lg:row-start-2">
          <div className="luxury-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
            <h2 className="font-serif-display text-xl font-bold text-[#221D17] sm:text-2xl">
              Mahsulot tavsifi va xususiyatlari
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#4D4337] sm:mt-2.5 sm:text-sm">
              {item.description ||
                "Ustaxonamizda qo'l mehnati bilan yuqori aniqlikda yasaladi. Istagingizga ko'ra toshlari, probasi va o'lchami o'zgartirilishi mumkin."}
            </p>

            <div className="mt-4 grid gap-2 border-t border-[#EFE6D6] pt-3.5 text-xs sm:mt-5 sm:grid-cols-2 sm:gap-3 sm:pt-4 sm:text-sm">
              <div className="flex justify-between rounded-xl bg-[#FAF7F2] px-3 py-2 sm:px-3.5 sm:py-2.5">
                <span className="text-[#6E6254]">Buyum turi</span>
                <strong className="text-[#221D17]">{CATEGORY_LABELS[item.category]}</strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7F2] px-3 py-2 sm:px-3.5 sm:py-2.5">
                <span className="text-[#6E6254]">Metall va Proba</span>
                <strong className="text-[#221D17]">
                  {item.metal === "oltin" ? "Oltin" : "Kumush"} {item.proba}
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7F2] px-3 py-2 sm:px-3.5 sm:py-2.5">
                <span className="text-[#6E6254]">Mijoz tillasi (lom)</span>
                <strong className="text-emerald-700">Qabul qilinadi</strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7F2] px-3 py-2 sm:px-3.5 sm:py-2.5">
                <span className="text-[#6E6254]">O&apos;lcham</span>
                <strong className="text-[#221D17]">Individual moslanadi</strong>
              </div>
            </div>
          </div>

          {/* Buyurtma berish tartibi (3 qadam) */}
          <div className="luxury-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
            <h3 className="font-serif-display text-xl font-bold text-[#221D17] sm:text-2xl">
              Buyurtma qanday tayyorlanadi?
            </h3>
            <div className="mt-3 grid gap-2.5 sm:mt-4 sm:grid-cols-3 sm:gap-3">
              <div className="rounded-xl border border-[#EFE6D6] bg-[#FAF7F2] p-3 sm:rounded-2xl sm:p-3.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#B8862D] text-[11px] font-bold text-white sm:h-6 sm:w-6 sm:text-xs">
                  1
                </span>
                <p className="mt-1.5 text-xs font-semibold text-[#221D17] sm:mt-2">So&apos;rov qoldiring</p>
                <p className="mt-0.5 text-[11px] text-[#6E6254] sm:mt-1 sm:text-xs">
                  O&apos;lchamingiz, proba va lom bor-yo&apos;qligini belgilang.
                </p>
              </div>
              <div className="rounded-xl border border-[#EFE6D6] bg-[#FAF7F2] p-3 sm:rounded-2xl sm:p-3.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#B8862D] text-[11px] font-bold text-white sm:h-6 sm:w-6 sm:text-xs">
                  2
                </span>
                <p className="mt-1.5 text-xs font-semibold text-[#221D17] sm:mt-2">Usta bilan kelishuv</p>
                <p className="mt-0.5 text-[11px] text-[#6E6254] sm:mt-1 sm:text-xs">
                  Aniq og&apos;irlik, toshlar va topshirish sanasi tasdiqlanadi.
                </p>
              </div>
              <div className="rounded-xl border border-[#EFE6D6] bg-[#FAF7F2] p-3 sm:rounded-2xl sm:p-3.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#B8862D] text-[11px] font-bold text-white sm:h-6 sm:w-6 sm:text-xs">
                  3
                </span>
                <p className="mt-1.5 text-xs font-semibold text-[#221D17] sm:mt-2">Telegram xabar</p>
                <p className="mt-0.5 text-[11px] text-[#6E6254] sm:mt-1 sm:text-xs">
                  Tayyor bo&apos;lganda bot orqali xabar va rasm olasiz.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobil uchun pastki qulay bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-[#E5D7BC] bg-[#FFFDF9]/95 px-4 py-2.5 shadow-[0_-6px_20px_-8px_rgba(34,29,23,0.18)] backdrop-blur-md lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-[11px] text-[#6E6254]">{item.title}</p>
          <p className="whitespace-nowrap text-sm font-bold text-[#221D17]">
            {item.approx_price_uzs > 0 ? formatUzs(item.approx_price_uzs) : "Kelishiladi"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOrderItem(item)}
          className="gold-gradient-btn shrink-0 rounded-full px-5 py-2 text-xs font-semibold"
        >
          Zakaz berish
        </button>
      </div>

      {/* O'xshash mahsulotlar (Faqat shu kategoriya bo'yicha) */}
      {related.length > 0 && (
        <section className="mt-10 border-t border-[#EAE0CD] pt-7 sm:mt-14 sm:pt-10">
          <h2 className="font-serif-display text-2xl font-bold text-[#221D17] sm:text-3xl">
            O&apos;xshash mahsulotlar ({CATEGORY_LABELS[item.category]})
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-5 lg:grid-cols-4">
            {related.map((rel) => (
              <article
                key={rel.id}
                onClick={() => onOpenProduct(rel.id)}
                className="luxury-card group cursor-pointer overflow-hidden rounded-2xl transition-transform hover:-translate-y-1"
              >
                <div className="aspect-square overflow-hidden bg-[#FBF7EF] sm:aspect-[4/3]">
                  <img
                    src={rel.image_url}
                    alt={rel.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-2.5 sm:p-4">
                  <p className="text-[10px] font-semibold text-[#9A7228] sm:text-[11px]">
                    {CATEGORY_LABELS[rel.category]} • {rel.proba}
                  </p>
                  <h3 className="font-serif-display mt-0.5 truncate text-base font-bold text-[#221D17] sm:text-xl">
                    {rel.title}
                  </h3>
                  <p className="mt-1 text-xs font-bold text-[#221D17] sm:mt-1.5 sm:text-sm">
                    {rel.approx_price_uzs > 0 ? formatUzs(rel.approx_price_uzs) : "Kelishiladi"}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
