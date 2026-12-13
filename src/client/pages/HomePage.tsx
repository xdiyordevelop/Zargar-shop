import { useEffect, useState } from "react";
import { ArrowRight, Award, Film, Gem, Scale, Send, ShieldCheck, Sparkles } from "lucide-react";
import type { GalleryItem, JewelryCategory } from "../../worker/types";
import { api, type PublicInfo } from "../api";
import { CATEGORY_LABELS, formatUzs, formatWeight } from "../utils/format";

interface HomePageProps {
  info: PublicInfo | null;
  onOrderCustom: () => void;
  onOrderItem: (item: GalleryItem) => void;
  onOpenProduct: (id: number) => void;
  onGoTrack: () => void;
}

const FILTER_CATEGORIES: Array<{ key: "all" | JewelryCategory; label: string }> = [
  { key: "all", label: "Barchasi" },
  { key: "uzuk", label: "Uzuklar" },
  { key: "zirak", label: "Ziraklar" },
  { key: "zanjir", label: "Zanjirlar" },
  { key: "bilaguzuk", label: "Bilaguzuklar" },
  { key: "kulon", label: "Kulonlar" },
  { key: "toplam", label: "To'plamlar" },
];

export function HomePage({ info, onOrderCustom, onOrderItem, onOpenProduct, onGoTrack }: HomePageProps) {
  const [activeCategory, setActiveCategory] = useState<"all" | JewelryCategory>("all");
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [heroItem, setHeroItem] = useState<GalleryItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getGallery(activeCategory)
      .then((res) => {
        if (!cancelled) {
          setItems(res.items);
          if (activeCategory === "all" && res.items.length > 0) {
            setHeroItem(res.items.find((i) => i.is_featured) || res.items[0]);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCategory]);

  const botUrl = info?.telegram_bot_username
    ? `https://t.me/${info.telegram_bot_username.replace(/^@/, "")}`
    : null;

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[#EAE0CD] bg-gradient-to-b from-[#FFFDF8] via-[#FAF5EA] to-[#FAF7F2]">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#E9D19B]/25 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-[#DFC281]/20 blur-3xl" />

        <div className="mx-auto grid max-w-6xl items-center gap-5 px-3.5 py-6 sm:gap-8 sm:px-6 sm:py-14 md:grid-cols-12 md:gap-10 md:py-20">
          <div className="md:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D2AA] bg-white/80 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#9A7228] sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-xs">
              <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              Buyurtma asosida nafis zargarlik buyumlari
            </span>

            <h1 className="font-serif-display mt-3.5 text-[30px] font-bold leading-[1.1] tracking-tight text-[#221D17] sm:mt-5 sm:text-5xl lg:text-6xl">
              Siz orzu qilgan <span className="italic text-[#A97922]">oltin nafislik</span> — qo&apos;l
              mehnati bilan
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5F5447] sm:mt-5 sm:text-lg">
              Katalogimizdan tayyor dizayn tanlang yoki o&apos;zingiz xohlagan eskiz va rasmni
              yuboring. O&apos;z tillangizdan (lom) ham, ustaxona tillasidan ham yuqori aniqlikda
              yasab beramiz.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-8 sm:flex sm:flex-wrap sm:items-center sm:gap-3.5">
              <button
                type="button"
                onClick={onOrderCustom}
                className="gold-gradient-btn inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-xs font-semibold sm:gap-2 sm:px-6 sm:py-3.5 sm:text-sm"
              >
                <span>Zakaz berish</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={onGoTrack}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#DFD0B3] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#3C3328] transition-colors hover:border-[#B8862D] sm:px-5 sm:py-3.5 sm:text-sm"
              >
                <span>Zakazni tekshirish</span>
              </button>

              {botUrl && (
                <a
                  href={botUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold text-[#9A7228] hover:underline sm:col-span-1 sm:px-4 sm:py-3 sm:text-sm"
                >
                  <Send className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>Telegram bot orqali bog&apos;lanish</span>
                </a>
              )}
            </div>

            {info && (info.gold_585_price_uzs > 0 || info.gold_750_price_uzs > 0) && (
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#E8DAC0] bg-white/85 px-3 py-2 text-[11px] text-[#5F5447] sm:mt-8 sm:inline-flex sm:gap-4 sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-xs">
                <span className="font-semibold text-[#9A7228]">Bugungi kurs:</span>
                {info.gold_585_price_uzs > 0 && (
                  <span className="whitespace-nowrap">
                    585: <strong className="text-[#221D17]">{formatUzs(info.gold_585_price_uzs)}/g</strong>
                  </span>
                )}
                {info.gold_750_price_uzs > 0 && (
                  <span className="whitespace-nowrap">
                    750: <strong className="text-[#221D17]">{formatUzs(info.gold_750_price_uzs)}/g</strong>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="md:col-span-5">
            <div
              onClick={heroItem ? () => onOpenProduct(heroItem.id) : undefined}
              className={`luxury-card relative flex items-center gap-3 overflow-hidden rounded-2xl p-3 md:block md:rounded-[2rem] md:p-5 ${
                heroItem ? "cursor-pointer transition-transform hover:-translate-y-0.5" : ""
              }`}
            >
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#FBF7EF] md:h-auto md:w-full md:aspect-square md:rounded-[1.5rem]">
                <img
                  src={heroItem?.image_url || "/samples/set-royal.svg"}
                  alt={heroItem?.title || "Zargarlik buyumi"}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2.5 md:mt-4 md:px-1">
                <div className="min-w-0">
                  <p className="font-serif-display truncate text-base font-bold text-[#221D17] md:text-xl">
                    {heroItem?.title || "Maxsus To'plam va Uzuklar"}
                  </p>
                  <p className="truncate text-[11px] text-[#6E6254] md:text-xs">
                    {heroItem
                      ? `${heroItem.proba} proba • ${
                          heroItem.approx_price_uzs > 0
                            ? formatUzs(heroItem.approx_price_uzs)
                            : "Shaxsiy o'lchamda"
                        }`
                      : "585 & 750 proba • Shaxsiy o'lchamda"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (heroItem) onOrderItem(heroItem);
                    else onOrderCustom();
                  }}
                  className="shrink-0 rounded-full border border-[#DFC99B] bg-[#FAF4E6] px-3 py-1.5 text-[11px] font-semibold text-[#946B1E] hover:bg-[#F3E5C5] md:px-4 md:py-2 md:text-xs"
                >
                  Buyurtma
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Afzalliklar */}
      <section className="mx-auto max-w-6xl px-3.5 pt-6 sm:px-6 sm:pt-12">
        <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:pb-0">
          <div className="luxury-card min-w-[235px] shrink-0 rounded-2xl p-3.5 sm:min-w-0 sm:p-5">
            <Scale className="h-5 w-5 text-[#B8862D] sm:h-6 sm:w-6" />
            <h3 className="font-serif-display mt-2 text-base font-bold text-[#221D17] sm:mt-3 sm:text-xl">
              0.01 g Aniqlik va Lom Hisobi
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6254] sm:mt-1.5 sm:text-sm">
              O&apos;zingiz olib kelgan eski tilladan (lom) shaffof ugor hisobi bilan yangi buyum
              yasab beramiz.
            </p>
          </div>
          <div className="luxury-card min-w-[235px] shrink-0 rounded-2xl p-3.5 sm:min-w-0 sm:p-5">
            <Award className="h-5 w-5 text-[#B8862D] sm:h-6 sm:w-6" />
            <h3 className="font-serif-display mt-2 text-base font-bold text-[#221D17] sm:mt-3 sm:text-xl">
              Sifat va Proba Kafolati
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6254] sm:mt-1.5 sm:text-sm">
              Har bir mahsulot 585, 750 oltin yoki 925 kumush probasi standartlariga to&apos;liq
              javob beradi.
            </p>
          </div>
          <div className="luxury-card min-w-[235px] shrink-0 rounded-2xl p-3.5 sm:min-w-0 sm:p-5">
            <ShieldCheck className="h-5 w-5 text-[#B8862D] sm:h-6 sm:w-6" />
            <h3 className="font-serif-display mt-2 text-base font-bold text-[#221D17] sm:mt-3 sm:text-xl">
              Telegramdan Jonli Kuzatuv
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6254] sm:mt-1.5 sm:text-sm">
              Zakazingiz jarayoni va tayyor bo&apos;lishi haqida Telegram bot orqali darhol xabar
              olasiz.
            </p>
          </div>
        </div>
      </section>

      {/* Galereya */}
      <section id="galereya" className="mx-auto max-w-6xl px-3.5 pt-8 sm:px-6 sm:pt-14">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A7228] sm:text-xs">
              Qo&apos;l mehnati kolleksiyasi
            </p>
            <h2 className="font-serif-display mt-0.5 text-2xl font-bold text-[#221D17] sm:mt-1 sm:text-4xl">
              Zargarlik Galereyasi
            </h2>
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pb-0">
            {FILTER_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
                  activeCategory === cat.key
                    ? "bg-[#221D17] text-[#F7E8C6]"
                    : "border border-[#E5D7BC] bg-white text-[#5C5144] hover:border-[#B8862D]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-8 sm:gap-6 lg:grid-cols-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-64 animate-pulse rounded-2xl border border-[#EAE0CD] bg-white/70 sm:h-96 sm:rounded-3xl"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="luxury-card mt-6 rounded-2xl p-8 text-center sm:mt-8 sm:rounded-3xl sm:p-12">
            <Gem className="mx-auto h-9 w-9 text-[#C59B38] sm:h-10 sm:w-10" />
            <p className="mt-3 text-sm font-medium text-[#4D4337] sm:text-base">
              Hozircha bu bo&apos;limda mahsulotlar yo&apos;q.
            </p>
            <button
              type="button"
              onClick={onOrderCustom}
              className="gold-gradient-btn mt-4 rounded-full px-5 py-2 text-xs font-semibold sm:py-2.5 sm:text-sm"
            >
              O&apos;z rasmingiz bilan zakaz berish
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-8 sm:gap-6 lg:grid-cols-3">
            {items.map((item) => {
              const mediaCount = item.media?.length ?? 1;
              const hasVideo = item.media?.some((m) => m.media_type === "video");
              return (
              <article
                key={item.id}
                onClick={() => onOpenProduct(item.id)}
                className="luxury-card group flex cursor-pointer flex-col overflow-hidden rounded-2xl transition-transform duration-200 hover:-translate-y-1 sm:rounded-3xl"
              >
                <div className="relative aspect-square overflow-hidden bg-[#FBF7EF] sm:aspect-[4/3]">
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute left-2 top-2 flex flex-wrap gap-1 sm:left-3.5 sm:top-3.5 sm:gap-1.5">
                    <span className="hidden rounded-full border border-[#E7D8BA] bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#8C6419] sm:inline-block">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    <span className="rounded-full bg-[#221D17]/85 px-2 py-0.5 text-[10px] font-semibold text-[#F8E7BE] sm:px-2.5 sm:py-1 sm:text-[11px]">
                      {item.proba} {item.metal === "oltin" ? "Oltin" : "Kumush"}
                    </span>
                  </div>
                  {(mediaCount > 1 || hasVideo) && (
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#221D17]/80 px-2 py-0.5 text-[10px] font-semibold text-[#F8E7BE] sm:bottom-3 sm:right-3 sm:px-2.5 sm:py-1 sm:text-[11px]">
                      {hasVideo && <Film className="h-3 w-3" />}
                      <span>{mediaCount}</span>
                      <span className="hidden sm:inline">ta media</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-2.5 sm:p-5">
                  <h3 className="font-serif-display line-clamp-1 text-base font-bold text-[#221D17] group-hover:text-[#8C6419] sm:text-2xl">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-1.5 hidden text-sm text-[#6E6254] sm:line-clamp-2 sm:block">
                      {item.description}
                    </p>
                  )}

                  <div className="mt-2 flex items-end justify-between gap-1 border-t border-[#F0E7D6] pt-2 text-xs sm:mt-4 sm:items-center sm:pt-3.5 sm:text-sm">
                    <div className="min-w-0">
                      <p className="hidden text-[11px] uppercase tracking-wider text-[#8C7B68] sm:block">
                        Taxminiy narx
                      </p>
                      <p className="truncate font-bold text-[#221D17]">
                        {item.approx_price_uzs > 0 ? formatUzs(item.approx_price_uzs) : "Kelishiladi"}
                      </p>
                    </div>
                    {item.approx_weight_g > 0 && (
                      <div className="shrink-0 text-right">
                        <p className="hidden text-[11px] uppercase tracking-wider text-[#8C7B68] sm:block">
                          Og&apos;irligi
                        </p>
                        <p className="text-[11px] font-semibold text-[#6E6254] sm:text-sm sm:text-[#5C5144]">
                          ~{formatWeight(item.approx_weight_g)}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-2.5 flex gap-2 sm:mt-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenProduct(item.id);
                      }}
                      className="hidden rounded-full border border-[#DFD2B8] bg-white px-4 py-2.5 text-sm font-semibold text-[#4D4337] transition-colors hover:border-[#B8862D] hover:text-[#221D17] sm:inline-flex"
                    >
                      Batafsil
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOrderItem(item);
                      }}
                      className="flex-1 rounded-full border border-[#D8B979] bg-[#FAF4E6] py-1.5 text-xs font-semibold text-[#8C6419] transition-colors hover:bg-[#B8862D] hover:text-white sm:py-2.5 sm:text-sm"
                    >
                      Zakaz berish
                    </button>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
