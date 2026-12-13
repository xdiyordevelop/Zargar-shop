import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  ImagePlus,
  LogOut,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type {
  GalleryItem,
  JewelryCategory,
  MetalType,
  OrderRecord,
} from "../../worker/types";
import {
  api,
  type CustomerSummary,
  type DashboardStats,
  type KassaSummary,
  type PublicInfo,
} from "../api";
import { AdminOrderDetailModal } from "../components/AdminOrderDetailModal";
import { AdminOrderModal } from "../components/AdminOrderModal";
import { AdminOrderStageSection } from "../components/AdminOrderStageSection";
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  formatDateShort,
  formatUzs,
  formatWeight,
} from "../utils/format";

interface AdminDashboardPageProps {
  info: PublicInfo | null;
  isDefaultPassword: boolean;
  onLogout: () => void;
  onInfoChanged: () => void;
}

type AdminTab = "orders" | "kassa" | "customers" | "gallery" | "settings";
type OrderStageTab = "all" | "yangi" | "ishda" | "tayyor" | "arxiv";

export function AdminDashboardPage({
  info,
  isDefaultPassword: _isDefaultPassword,
  onLogout,
  onInfoChanged,
}: AdminDashboardPageProps) {
  const [tab, setTab] = useState<AdminTab>("orders");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [stageFilter, setStageFilter] = useState<OrderStageTab>("all");
  const [dueSoonFilter, setDueSoonFilter] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [orderActionMsg, setOrderActionMsg] = useState("");

  // Kassa va Mijozlar state
  const [kassa, setKassa] = useState<KassaSummary | null>(null);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [customerQ, setCustomerQ] = useState("");

  // Galereya state
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [gSearch, setGSearch] = useState("");
  const [gFilterCat, setGFilterCat] = useState<"all" | JewelryCategory>("all");
  const [editingGalleryId, setEditingGalleryId] = useState<number | null>(null);
  const [gTitle, setGTitle] = useState("");
  const [gCategory, setGCategory] = useState<JewelryCategory>("uzuk");
  const [gMetal, setGMetal] = useState<MetalType>("oltin");
  const [gProba, setGProba] = useState("585");
  const [gWeight, setGWeight] = useState("");
  const [gPrice, setGPrice] = useState("");
  const [gDesc, setGDesc] = useState("");
  const [gFeatured, setGFeatured] = useState(false);
  const [gMediaList, setGMediaList] = useState<
    Array<{ media_type: "image" | "video"; media_url: string; r2_key?: string }>
  >([]);
  const [gMediaUrlInput, setGMediaUrlInput] = useState("");
  const [gUploading, setGUploading] = useState(false);
  const [gSaving, setGSaving] = useState(false);
  const [gFeedback, setGFeedback] = useState("");

  // Sozlamalar state
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});
  const [botConfigured, setBotConfigured] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");
  const [settingsError, setSettingsError] = useState("");

  const loadOrdersAndStats = useCallback(async () => {
    const [d, o] = await Promise.all([
      api.getDashboard(),
      api.getAdminOrders({ status: "all", q: searchQ, due_soon: dueSoonFilter }),
    ]);
    setStats(d);
    setOrders(o.orders);
  }, [searchQ, dueSoonFilter]);

  const { pendingOrders, workshopOrders, readyOrders, archiveOrders } = useMemo(() => {
    const pending: OrderRecord[] = [];
    const workshop: OrderRecord[] = [];
    const ready: OrderRecord[] = [];
    const archive: OrderRecord[] = [];
    for (const o of orders) {
      if (o.status === "kutilmoqda") pending.push(o);
      else if (o.status === "tasdiqlandi" || o.status === "jarayonda") workshop.push(o);
      else if (o.status === "tayyor") ready.push(o);
      else archive.push(o);
    }
    return {
      pendingOrders: pending,
      workshopOrders: workshop,
      readyOrders: ready,
      archiveOrders: archive,
    };
  }, [orders]);

  const loadGallery = useCallback(async () => {
    const res = await api.getAdminGallery();
    setGallery(res.items);
  }, []);

  const loadKassa = useCallback(async () => {
    const res = await api.getKassaSummary();
    setKassa(res);
  }, []);

  const loadCustomers = useCallback(async () => {
    const res = await api.getCustomers(customerQ);
    setCustomers(res.customers);
  }, [customerQ]);

  const loadSettings = useCallback(async () => {
    const res = await api.getSettings();
    setSettingsForm(res.settings);
    setBotConfigured(Boolean(res.telegram_bot_configured));
  }, []);

  useEffect(() => {
    loadOrdersAndStats().catch(() => undefined);
  }, [loadOrdersAndStats]);

  useEffect(() => {
    if (tab === "gallery") loadGallery().catch(() => undefined);
    if (tab === "kassa") loadKassa().catch(() => undefined);
    if (tab === "customers") loadCustomers().catch(() => undefined);
    if (tab === "settings") loadSettings().catch(() => undefined);
  }, [tab, loadGallery, loadKassa, loadCustomers, loadSettings]);

  const filteredGallery = useMemo(() => {
    return gallery.filter((item) => {
      if (gFilterCat !== "all" && item.category !== gFilterCat) return false;
      if (gSearch.trim()) {
        const q = gSearch.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.proba.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [gallery, gFilterCat, gSearch]);

  async function handleGalleryUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setGUploading(true);
    setGFeedback("");
    try {
      const uploaded: Array<{ media_type: "image" | "video"; media_url: string; r2_key?: string }> = [];
      for (const file of Array.from(files)) {
        const res = await api.uploadAdminImage(file);
        uploaded.push({ media_type: res.media_type, media_url: res.url, r2_key: res.key });
      }
      setGMediaList((prev) => [...prev, ...uploaded]);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Fayl yuklanmadi");
    } finally {
      setGUploading(false);
    }
  }

  function handleAddMediaUrl() {
    const url = gMediaUrlInput.trim();
    if (!url) return;
    const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(url);
    setGMediaList((prev) => [...prev, { media_type: isVideo ? "video" : "image", media_url: url }]);
    setGMediaUrlInput("");
  }

  function moveMediaFirst(idx: number) {
    setGMediaList((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const copy = [...prev];
      const [picked] = copy.splice(idx, 1);
      return [picked, ...copy];
    });
  }

  function removeMediaAt(idx: number) {
    setGMediaList((prev) => prev.filter((_, i) => i !== idx));
  }

  function resetGalleryForm() {
    setEditingGalleryId(null);
    setGTitle("");
    setGCategory("uzuk");
    setGMetal("oltin");
    setGProba("585");
    setGWeight("");
    setGPrice("");
    setGDesc("");
    setGFeatured(false);
    setGMediaList([]);
    setGMediaUrlInput("");
  }

  function startEditGallery(item: GalleryItem) {
    setEditingGalleryId(item.id);
    setGTitle(item.title);
    setGCategory(item.category);
    setGMetal(item.metal);
    setGProba(item.proba);
    setGWeight(item.approx_weight_g ? String(item.approx_weight_g) : "");
    setGPrice(item.approx_price_uzs ? String(item.approx_price_uzs) : "");
    setGDesc(item.description || "");
    setGFeatured(item.is_featured);
    const existingMedia =
      item.media && item.media.length > 0
        ? item.media.map((m) => ({ media_type: m.media_type, media_url: m.media_url }))
        : item.image_url
          ? [{ media_type: "image" as const, media_url: item.image_url }]
          : [];
    setGMediaList(existingMedia);
    setGMediaUrlInput("");
    setGFeedback("");
  }

  async function handleSaveGallery(e: FormEvent) {
    e.preventDefault();
    const pendingUrl = gMediaUrlInput.trim();
    const finalMedia = pendingUrl
      ? [
          ...gMediaList,
          {
            media_type: /\.(mp4|webm|mov)(\?|$)/i.test(pendingUrl) ? ("video" as const) : ("image" as const),
            media_url: pendingUrl,
          },
        ]
      : gMediaList;

    if (!gTitle || finalMedia.length === 0) {
      setGFeedback("Nomi va kamida bitta rasm yoki video qo'shing!");
      return;
    }

    const coverImage =
      finalMedia.find((m) => m.media_type === "image")?.media_url || finalMedia[0].media_url;

    setGSaving(true);
    setGFeedback("");
    try {
      const payload = {
        title: gTitle,
        category: gCategory,
        metal: gMetal,
        proba: gProba,
        approx_weight_g: Number(gWeight) || 0,
        approx_price_uzs: Number(gPrice) || 0,
        description: gDesc,
        image_url: coverImage,
        is_featured: gFeatured,
        media: finalMedia,
      };
      if (editingGalleryId) {
        await api.updateGalleryItem(editingGalleryId, payload);
        setGFeedback("Mahsulot yangilandi!");
      } else {
        await api.createGalleryItem({ ...payload, is_visible: true });
        setGFeedback("Mahsulot galereyaga qo'shildi!");
      }
      resetGalleryForm();
      await loadGallery();
    } catch (err) {
      setGFeedback(err instanceof Error ? err.message : "Saqlashda xatolik");
    } finally {
      setGSaving(false);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSettingsMsg("");
    setSettingsError("");
    setSettingsSaving(true);
    try {
      const res = await api.updateSettings(settingsForm);
      setSettingsForm(res.settings);
      setBotConfigured(Boolean(res.telegram_bot_configured));
      setSettingsMsg("Sozlamalar muvaffaqiyatli saqlandi!");
      onInfoChanged();
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Sozlamalarni saqlashda xatolik");
    } finally {
      setSettingsSaving(false);
    }
  }

  async function handleLogout() {
    await api.adminLogout();
    onLogout();
  }

  function applyQuickFilter(opts: { stage?: OrderStageTab; dueSoon?: boolean }) {
    setTab("orders");
    setDueSoonFilter(Boolean(opts.dueSoon));
    setStageFilter(opts.stage ?? "all");
  }

  async function handleQuickOrderAction(o: OrderRecord) {
    setOrderActionMsg("");
    if (o.status === "tayyor") {
      if (o.remaining_debt_uzs > 0) {
        setSelectedOrderId(o.id);
        return;
      }
      const res = await api.deliverAdminOrder(o.id, {
        settle_debt: false,
        notify_customer: true,
      });
      setOrderActionMsg(
        res.telegram_notified
          ? `${o.order_code} topshirildi va mijozga Telegramdan xabar yuborildi!`
          : `${o.order_code} topshirildi deb belgilandi!`,
      );
      await loadOrdersAndStats();
      return;
    }

    const nextMap: Record<string, "tasdiqlandi" | "jarayonda" | "tayyor"> = {
      kutilmoqda: "tasdiqlandi",
      tasdiqlandi: "jarayonda",
      jarayonda: "tayyor",
    };
    const next = nextMap[o.status];
    if (!next) return;
    const res = await api.updateAdminOrder(o.id, { status: next, notify_customer: true });
    setOrderActionMsg(
      res.telegram_notified
        ? `${o.order_code} yangilandi va mijozga Telegramdan xabar yuborildi!`
        : `${o.order_code} holati yangilandi!`,
    );
    await loadOrdersAndStats();
  }

  async function handleMoveQueue(orderId: number, direction: "up" | "down") {
    await api.moveOrderQueue(orderId, direction);
    await loadOrdersAndStats();
  }

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-5 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9A7228] sm:text-xs">
            Ustaxona boshqaruvi
          </p>
          <h1 className="font-serif-display text-2xl font-bold text-[#221D17] sm:text-4xl">
            Zargar Admin Paneli
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreateOrder(true)}
            className="gold-gradient-btn inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold sm:gap-1.5 sm:px-5 sm:py-2.5 sm:text-sm"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Yangi zakaz</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 rounded-full border border-[#DFD2B8] bg-white px-3 py-2 text-xs font-medium text-[#5C5144] hover:border-rose-300 hover:text-rose-700 sm:gap-1.5 sm:px-4 sm:py-2.5 sm:text-sm"
          >
            <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Chiqish</span>
          </button>
        </div>
      </div>

      {/* Interaktiv KPI Kartochkalari */}
      {stats && (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-6 sm:grid-cols-5 sm:gap-3">
          <button
            type="button"
            onClick={() => applyQuickFilter({ stage: "yangi" })}
            className={`luxury-card rounded-xl p-3 text-left transition-colors hover:border-[#B8862D] sm:rounded-2xl sm:p-4 ${
              tab === "orders" && !dueSoonFilter && stageFilter === "yangi" ? "ring-2 ring-amber-400" : ""
            }`}
          >
            <p className="text-[11px] text-[#6E6254] sm:text-xs">Yangi zakazlar</p>
            <p className="mt-0.5 text-xl font-bold text-amber-700 sm:mt-1 sm:text-2xl">{stats.pending_count}</p>
          </button>
          <button
            type="button"
            onClick={() => applyQuickFilter({ stage: "ishda" })}
            className={`luxury-card rounded-xl p-3 text-left transition-colors hover:border-[#B8862D] sm:rounded-2xl sm:p-4 ${
              tab === "orders" && !dueSoonFilter && stageFilter === "ishda" ? "ring-2 ring-[#B8862D]" : ""
            }`}
          >
            <p className="text-[11px] text-[#6E6254] sm:text-xs">Ish navbati</p>
            <p className="mt-0.5 text-xl font-bold text-[#221D17] sm:mt-1 sm:text-2xl">{stats.active_count}</p>
          </button>
          <button
            type="button"
            onClick={() => applyQuickFilter({ stage: "tayyor" })}
            className={`luxury-card rounded-xl p-3 text-left transition-colors hover:border-[#B8862D] sm:rounded-2xl sm:p-4 ${
              tab === "orders" && !dueSoonFilter && stageFilter === "tayyor" ? "ring-2 ring-emerald-500" : ""
            }`}
          >
            <p className="text-[11px] text-[#6E6254] sm:text-xs">Tayyor (topshirish)</p>
            <p className="mt-0.5 text-xl font-bold text-emerald-700 sm:mt-1 sm:text-2xl">{stats.ready_count}</p>
          </button>
          <button
            type="button"
            onClick={() => applyQuickFilter({ dueSoon: !dueSoonFilter })}
            className={`luxury-card rounded-xl p-3 text-left transition-colors hover:border-rose-400 sm:rounded-2xl sm:p-4 ${
              dueSoonFilter ? "ring-2 ring-rose-400" : ""
            }`}
          >
            <p className="text-[11px] text-[#6E6254] sm:text-xs">Muddati yaqin</p>
            <p className="mt-0.5 text-xl font-bold text-rose-700 sm:mt-1 sm:text-2xl">{stats.due_soon_count}</p>
          </button>
          <button
            type="button"
            onClick={() => setTab("kassa")}
            className="luxury-card col-span-2 flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-colors hover:border-[#B8862D] sm:col-span-1 sm:block sm:rounded-2xl sm:p-4"
          >
            <p className="text-[11px] text-[#6E6254] sm:text-xs">Qoldiq qarzlar</p>
            <p className="text-base font-bold text-[#8C6419] sm:mt-1 sm:text-lg">
              {formatUzs(stats.total_debt_uzs)}
            </p>
          </button>
        </div>
      )}

      {/* Bo'limlar */}
      <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto border-b border-[#EAE0CD] pb-2.5 sm:mt-6 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pb-3">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
            tab === "orders"
              ? "bg-[#221D17] text-[#F7E8C6]"
              : "bg-white text-[#5C5144] hover:bg-[#F3ECE1]"
          }`}
        >
          Zakazlar
        </button>
        <button
          type="button"
          onClick={() => setTab("kassa")}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
            tab === "kassa"
              ? "bg-[#221D17] text-[#F7E8C6]"
              : "bg-white text-[#5C5144] hover:bg-[#F3ECE1]"
          }`}
        >
          <Wallet className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>Kassa</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("customers")}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
            tab === "customers"
              ? "bg-[#221D17] text-[#F7E8C6]"
              : "bg-white text-[#5C5144] hover:bg-[#F3ECE1]"
          }`}
        >
          <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>Mijozlar</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("gallery")}
          className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
            tab === "gallery"
              ? "bg-[#221D17] text-[#F7E8C6]"
              : "bg-white text-[#5C5144] hover:bg-[#F3ECE1]"
          }`}
        >
          Galereya
        </button>
        <button
          type="button"
          onClick={() => setTab("settings")}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
            tab === "settings"
              ? "bg-[#221D17] text-[#F7E8C6]"
              : "bg-white text-[#5C5144] hover:bg-[#F3ECE1]"
          }`}
        >
          <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>Sozlamalar</span>
        </button>
      </div>

      {/* ZAKAZLAR */}
      {tab === "orders" && (
        <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-5">
          {orderActionMsg && (
            <div className="flex items-center justify-between rounded-xl border border-[#DFC99B] bg-[#FAF4E6] px-3.5 py-2 text-xs font-medium text-[#7B5715] sm:px-4 sm:py-2.5 sm:text-sm">
              <span>{orderActionMsg}</span>
              <button
                type="button"
                onClick={() => setOrderActionMsg("")}
                className="ml-2 shrink-0 text-xs underline"
              >
                Yopish
              </button>
            </div>
          )}

          {/* Bosqich filtrlari va qidiruv */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {(
                [
                  { key: "all", label: "Hammasi", count: orders.length },
                  { key: "yangi", label: "📥 Yangi", count: pendingOrders.length },
                  { key: "ishda", label: "🔨 Ish navbati", count: workshopOrders.length },
                  { key: "tayyor", label: "💎 Tayyor", count: readyOrders.length },
                  { key: "arxiv", label: "📦 Arxiv", count: archiveOrders.length },
                ] as Array<{ key: OrderStageTab; label: string; count: number }>
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setDueSoonFilter(false);
                    setStageFilter(f.key);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors sm:px-3.5 sm:py-1.5 ${
                    !dueSoonFilter && stageFilter === f.key
                      ? "bg-[#B8862D] text-white"
                      : "border border-[#E5D7BC] bg-white text-[#5C5144] hover:border-[#B8862D]"
                  }`}
                >
                  <span>{f.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      !dueSoonFilter && stageFilter === f.key
                        ? "bg-white/25 text-white"
                        : "bg-[#F3ECE1] text-[#6E6254]"
                    }`}
                  >
                    {f.count}
                  </span>
                </button>
              ))}
              {dueSoonFilter && (
                <button
                  type="button"
                  onClick={() => setDueSoonFilter(false)}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white sm:px-3.5 sm:py-1.5"
                >
                  <span>Muddati yaqin ({orders.length})</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="relative w-full lg:w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#9B8B77]" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Kod, ism yoki telefon..."
                className="w-full rounded-full border border-[#DFD2B8] bg-white py-2 pl-9 pr-4 text-sm outline-none focus:border-[#B8862D]"
              />
            </div>
          </div>

          {orders.length === 0 ? (
            <div className="luxury-card rounded-3xl p-10 text-center text-sm text-[#8C7B68]">
              {searchQ || dueSoonFilter
                ? "Qidiruv yoki filtr bo'yicha zakaz topilmadi."
                : "Hozircha zakazlar yo'q."}
            </div>
          ) : (
            <div className="space-y-5">
              {(stageFilter === "yangi" || (stageFilter === "all" && pendingOrders.length > 0)) && (
                <AdminOrderStageSection
                  title="Yangi kelgan zakazlar"
                  subtitle="Tasdiqlash kutilayotgan zakazlar"
                  tone="amber"
                  orders={pendingOrders}
                  emptyText="Yangi tasdiqlanmagan zakazlar yo'q."
                  onSelectOrder={setSelectedOrderId}
                  onQuickAction={(o) => handleQuickOrderAction(o).catch(() => undefined)}
                  onMoveQueue={(id, dir) => handleMoveQueue(id, dir).catch(() => undefined)}
                />
              )}

              {(stageFilter === "ishda" || stageFilter === "all") && (
                <AdminOrderStageSection
                  title="Ustaxona ish navbati"
                  subtitle="Navbat tartibidagi faol zakazlar"
                  tone="gold"
                  orders={workshopOrders}
                  showQueueControls
                  emptyText="Hozircha ustaxona ish navbatida zakaz yo'q."
                  onSelectOrder={setSelectedOrderId}
                  onQuickAction={(o) => handleQuickOrderAction(o).catch(() => undefined)}
                  onMoveQueue={(id, dir) => handleMoveQueue(id, dir).catch(() => undefined)}
                />
              )}

              {(stageFilter === "tayyor" || (stageFilter === "all" && readyOrders.length > 0)) && (
                <AdminOrderStageSection
                  title="Olib ketishga tayyor"
                  subtitle="Mijozga topshirishga tayyor buyumlar"
                  tone="emerald"
                  orders={readyOrders}
                  emptyText="Hozircha topshirishga tayyor zakaz yo'q."
                  onSelectOrder={setSelectedOrderId}
                  onQuickAction={(o) => handleQuickOrderAction(o).catch(() => undefined)}
                  onMoveQueue={(id, dir) => handleMoveQueue(id, dir).catch(() => undefined)}
                />
              )}

              {(stageFilter === "arxiv" || (stageFilter === "all" && archiveOrders.length > 0)) && (
                <AdminOrderStageSection
                  title="Arxiv (Topshirilgan / Bekor qilingan)"
                  subtitle="Yakunlangan zakazlar tarixi"
                  tone="neutral"
                  orders={archiveOrders}
                  collapsible={stageFilter === "all" && !searchQ.trim()}
                  defaultCollapsed={stageFilter === "all" && !searchQ.trim()}
                  emptyText="Arxivda zakaz yo'q."
                  onSelectOrder={setSelectedOrderId}
                  onQuickAction={(o) => handleQuickOrderAction(o).catch(() => undefined)}
                  onMoveQueue={(id, dir) => handleMoveQueue(id, dir).catch(() => undefined)}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* KASSA VA MOLIYA */}
      {tab === "kassa" && (
        <div className="mt-6 space-y-6">
          {kassa && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="luxury-card rounded-2xl p-4">
                  <p className="text-xs text-[#6E6254]">Bugungi tushum</p>
                  <p className="mt-1 text-xl font-bold text-emerald-700">
                    {formatUzs(kassa.today_paid_uzs)}
                  </p>
                </div>
                <div className="luxury-card rounded-2xl p-4">
                  <p className="text-xs text-[#6E6254]">Shu oylik tushum</p>
                  <p className="mt-1 text-xl font-bold text-[#221D17]">
                    {formatUzs(kassa.month_paid_uzs)}
                  </p>
                </div>
                <div className="luxury-card rounded-2xl p-4">
                  <p className="text-xs text-[#6E6254]">Jami tushum</p>
                  <p className="mt-1 text-xl font-bold text-[#8C6419]">
                    {formatUzs(kassa.total_paid_uzs)}
                  </p>
                </div>
                <div className="luxury-card rounded-2xl p-4">
                  <p className="text-xs text-[#6E6254]">Jami olingan lom</p>
                  <p className="mt-1 text-xl font-bold text-[#221D17]">
                    {formatWeight(kassa.total_lom_g)}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="luxury-card flex items-center justify-between rounded-2xl p-4">
                  <span className="text-sm font-medium text-[#5C5144]">Naqd pul</span>
                  <strong className="text-base text-[#221D17]">
                    {formatUzs(kassa.by_method.naqd)}
                  </strong>
                </div>
                <div className="luxury-card flex items-center justify-between rounded-2xl p-4">
                  <span className="text-sm font-medium text-[#5C5144]">Karta</span>
                  <strong className="text-base text-[#221D17]">
                    {formatUzs(kassa.by_method.karta)}
                  </strong>
                </div>
                <div className="luxury-card flex items-center justify-between rounded-2xl p-4">
                  <span className="text-sm font-medium text-[#5C5144]">O&apos;tkazma</span>
                  <strong className="text-base text-[#221D17]">
                    {formatUzs(kassa.by_method.otkazma)}
                  </strong>
                </div>
              </div>

              <div className="luxury-card overflow-hidden rounded-3xl">
                <div className="border-b border-[#EFE6D6] bg-[#FAF7F2] px-5 py-3.5">
                  <h3 className="font-serif-display text-2xl font-bold text-[#221D17]">
                    Oxirgi to&apos;lovlar tarixi
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#EFE6D6] text-xs uppercase text-[#7C6E5D]">
                      <tr>
                        <th className="px-4 py-3">Zakaz</th>
                        <th className="px-4 py-3">Mijoz</th>
                        <th className="px-4 py-3">Turi</th>
                        <th className="px-4 py-3">Summa</th>
                        <th className="px-4 py-3">Sana</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3ECE0]">
                      {kassa.recent_payments.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-[#8C7B68]">
                            Hozircha to&apos;lovlar kiritilmagan.
                          </td>
                        </tr>
                      ) : (
                        kassa.recent_payments.map((p) => (
                          <tr
                            key={p.id}
                            onClick={() => setSelectedOrderId(p.order_id)}
                            className="cursor-pointer hover:bg-[#FAF5EB]"
                          >
                            <td className="px-4 py-3 font-bold text-[#8C6419]">
                              {p.order_code}
                              <span className="block text-xs font-normal text-[#5C5144]">
                                {p.order_title}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#221D17]">{p.customer_name}</p>
                              <p className="text-xs text-[#6E6254]">{p.customer_phone}</p>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {p.payment_kind === "zakalat" ? "Zakalat" : "To'lov"} •{" "}
                              {PAYMENT_METHOD_LABELS[p.payment_method]}
                            </td>
                            <td className="px-4 py-3 font-bold text-emerald-700">
                              +{formatUzs(p.amount_uzs)}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#6E6254]">
                              {formatDateShort(p.created_at)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* MIJOZLAR BAZASI */}
      {tab === "customers" && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif-display text-2xl font-bold text-[#221D17]">
              Mijozlar bazasi ({customers.length})
            </h3>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#9B8B77]" />
              <input
                value={customerQ}
                onChange={(e) => setCustomerQ(e.target.value)}
                placeholder="Ism, telefon yoki @username..."
                className="w-full rounded-full border border-[#DFD2B8] bg-white py-2 pl-9 pr-4 text-sm outline-none focus:border-[#B8862D]"
              />
            </div>
          </div>

          <div className="luxury-card overflow-hidden rounded-3xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#EFE6D6] bg-[#FAF7F2] text-xs uppercase text-[#7C6E5D]">
                  <tr>
                    <th className="px-4 py-3">Mijoz</th>
                    <th className="px-4 py-3">Telegram</th>
                    <th className="px-4 py-3">Zakazlar</th>
                    <th className="px-4 py-3">Jami savdo</th>
                    <th className="px-4 py-3">Qoldiq qarz</th>
                    <th className="px-4 py-3">Oxirgi zakaz</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3ECE0]">
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[#8C7B68]">
                        Mijozlar topilmadi.
                      </td>
                    </tr>
                  ) : (
                    customers.map((c) => (
                      <tr key={c.id} className="hover:bg-[#FAF5EB]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#221D17]">{c.name}</p>
                          <p className="text-xs text-[#6E6254]">{c.phone}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {c.telegram_connected ? (
                            <span className="font-semibold text-emerald-700">Bot ulangan ✅</span>
                          ) : (
                            <span className="text-[#8C7B68]">Ulanmagan</span>
                          )}
                          {c.telegram_username && (
                            <span className="block text-[#6E6254]">@{c.telegram_username}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#221D17]">
                          {c.order_count} ta
                        </td>
                        <td className="px-4 py-3 font-medium text-[#221D17]">
                          {formatUzs(c.total_spent_uzs)}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {c.total_debt_uzs > 0 ? (
                            <span className="text-rose-700">{formatUzs(c.total_debt_uzs)}</span>
                          ) : (
                            <span className="text-emerald-700">0 so&apos;m</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#6E6254]">
                          {formatDateShort(c.last_order_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* GALEREYA */}
      {tab === "gallery" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveGallery} className="luxury-card space-y-3.5 rounded-3xl p-5 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif-display text-2xl font-bold text-[#221D17]">
                {editingGalleryId ? "Mahsulotni tahrirlash" : "Yangi mahsulot qo'shish"}
              </h3>
              {editingGalleryId && (
                <button
                  type="button"
                  onClick={resetGalleryForm}
                  className="rounded-full border border-[#DFD2B8] px-3 py-1 text-xs font-medium text-[#6E6254] hover:bg-[#F3ECE1]"
                >
                  Bekor qilish
                </button>
              )}
            </div>
            {gFeedback && (
              <div className="rounded-xl border border-[#DFC99B] bg-[#FAF4E6] px-3 py-2 text-xs font-medium text-[#7B5715]">
                {gFeedback}
              </div>
            )}
            <input
              required
              value={gTitle}
              onChange={(e) => setGTitle(e.target.value)}
              placeholder="Nomi (masalan: Brilliant uzuk)"
              className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={gCategory}
                onChange={(e) => setGCategory(e.target.value as JewelryCategory)}
                className="rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                value={gMetal}
                onChange={(e) => setGMetal(e.target.value as MetalType)}
                className="rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              >
                <option value="oltin">Oltin</option>
                <option value="kumush">Kumush</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                value={gProba}
                onChange={(e) => setGProba(e.target.value)}
                placeholder="585"
                className="rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="0.1"
                value={gWeight}
                onChange={(e) => setGWeight(e.target.value)}
                placeholder="Gramm"
                className="rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={gPrice}
                onChange={(e) => setGPrice(e.target.value)}
                placeholder="Narx"
                className="rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2.5">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#D6C39E] bg-[#FAF7F2] px-3 py-2.5 text-xs font-semibold text-[#8C6419] hover:border-[#B8862D]">
                <ImagePlus className="h-4 w-4" />
                <span>
                  {gUploading ? "Yuklanmoqda..." : "Rasmlar yoki Video yuklash (bir nechta tanlash)"}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => {
                    handleGalleryUpload(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>

              <div className="flex gap-1.5">
                <input
                  value={gMediaUrlInput}
                  onChange={(e) => setGMediaUrlInput(e.target.value)}
                  placeholder="Yoki rasm/video URL manzili"
                  className="flex-1 rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddMediaUrl}
                  className="rounded-xl border border-[#DFD2B8] bg-[#FAF4E6] px-3 py-2 text-xs font-semibold text-[#8C6419] hover:bg-[#F3E5C5]"
                >
                  Qo&apos;shish
                </button>
              </div>

              {gMediaList.length > 0 && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {gMediaList.map((m, idx) => (
                    <div
                      key={`${m.media_url}-${idx}`}
                      className="group relative aspect-square overflow-hidden rounded-xl border border-[#E5D7BC] bg-[#FAF7F2]"
                    >
                      {m.media_type === "video" ? (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-[#221D17] text-[#F8E7BE]">
                          <Film className="h-5 w-5" />
                          <span className="mt-1 text-[10px]">Video</span>
                        </div>
                      ) : (
                        <img src={m.media_url} alt="" className="h-full w-full object-cover" />
                      )}
                      <button
                        type="button"
                        onClick={() => removeMediaAt(idx)}
                        title="Olib tashlash"
                        className="absolute right-1 top-1 rounded-full bg-black/65 p-1 text-white hover:bg-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => moveMediaFirst(idx)}
                          title="Asosiy qilish"
                          className="absolute bottom-1 left-1 rounded-full bg-white/90 px-1.5 py-0.5 text-[9px] font-bold text-[#221D17]"
                        >
                          1-o&apos;rin
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <textarea
              rows={2}
              value={gDesc}
              onChange={(e) => setGDesc(e.target.value)}
              placeholder="Qisqacha tavsif..."
              className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
            />

            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#4D4337]">
              <input
                type="checkbox"
                checked={gFeatured}
                onChange={(e) => setGFeatured(e.target.checked)}
                className="accent-[#B8862D]"
              />
              <span>Tavsiya etilgan (bosh sahifada birinchi chiqadi)</span>
            </label>

            <button
              type="submit"
              disabled={gSaving}
              className="gold-gradient-btn w-full rounded-full py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {gSaving
                ? "Saqlanmoqda..."
                : editingGalleryId
                  ? "O'zgarishlarni saqlash"
                  : "Galereyaga qo'shish"}
            </button>
          </form>

          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setGFilterCat("all")}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    gFilterCat === "all"
                      ? "bg-[#221D17] text-[#F7E8C6]"
                      : "border border-[#E5D7BC] bg-white text-[#5C5144]"
                  }`}
                >
                  Barchasi
                </button>
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setGFilterCat(k as JewelryCategory)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      gFilterCat === k
                        ? "bg-[#221D17] text-[#F7E8C6]"
                        : "border border-[#E5D7BC] bg-white text-[#5C5144]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-52">
                <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-[#9B8B77]" />
                <input
                  value={gSearch}
                  onChange={(e) => setGSearch(e.target.value)}
                  placeholder="Galereyadan qidirish..."
                  className="w-full rounded-full border border-[#DFD2B8] bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#B8862D]"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {filteredGallery.map((item) => (
                <div
                  key={item.id}
                  className={`luxury-card flex gap-3.5 rounded-2xl p-3.5 transition-all ${
                    editingGalleryId === item.id ? "ring-2 ring-[#B8862D]" : ""
                  }`}
                >
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="h-24 w-24 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <h4 className="truncate font-semibold text-[#221D17]">{item.title}</h4>
                      <div className="flex shrink-0 gap-0.5">
                        <a
                          href={`/mahsulot/${item.id}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Saytda ko'rish"
                          className="rounded-lg p-1.5 text-[#6E6254] hover:bg-[#F3ECE1]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            api
                              .updateGalleryItem(item.id, { is_featured: !item.is_featured })
                              .then(loadGallery)
                          }
                          title={item.is_featured ? "Tavsiyadan olish" : "Tavsiya etish"}
                          className="rounded-lg p-1.5 text-[#B8862D] hover:bg-[#FAF4E6]"
                        >
                          <Star className={`h-3.5 w-3.5 ${item.is_featured ? "fill-current" : ""}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditGallery(item)}
                          title="Tahrirlash"
                          className="rounded-lg p-1.5 text-[#8C6419] hover:bg-[#FAF4E6]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            api
                              .updateGalleryItem(item.id, { is_visible: !item.is_visible })
                              .then(loadGallery)
                          }
                          title={item.is_visible ? "Yashirish" : "Ko'rsatish"}
                          className="rounded-lg p-1.5 text-[#6E6254] hover:bg-[#F3ECE1]"
                        >
                          {item.is_visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-rose-500" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingGalleryId === item.id) resetGalleryForm();
                            api.deleteGalleryItem(item.id).then(loadGallery);
                          }}
                          title="O'chirish"
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-[#6E6254]">
                      {CATEGORY_LABELS[item.category]} • {item.proba} •{" "}
                      {formatWeight(item.approx_weight_g)}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#8C6419]">
                      {formatUzs(item.approx_price_uzs)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#8C7B68]">
                      {item.media?.length ?? 1} ta media
                      {item.is_featured && " • ⭐ Tavsiya"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SOZLAMALAR */}
      {tab === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          autoComplete="off"
          className="luxury-card mt-6 max-w-2xl space-y-4 rounded-2xl p-4 sm:rounded-3xl sm:p-6"
        >
          <h3 className="font-serif-display text-2xl font-bold text-[#221D17]">
            Ustaxona va Narxlar Sozlamalari
          </h3>
          {settingsMsg && (
            <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
              {settingsMsg}
            </div>
          )}
          {settingsError && (
            <div className="rounded-xl bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700">
              {settingsError}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Ustaxona nomi
              </label>
              <input
                value={settingsForm.workshop_name || ""}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, workshop_name: e.target.value })
                }
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Telefon</label>
              <input
                value={settingsForm.workshop_phone || ""}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, workshop_phone: e.target.value })
                }
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#4D4337]">Manzil</label>
            <input
              value={settingsForm.workshop_address || ""}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, workshop_address: e.target.value })
              }
              className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                585 Oltin (1 g)
              </label>
              <input
                type="number"
                value={settingsForm.gold_585_price_uzs || ""}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, gold_585_price_uzs: e.target.value })
                }
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                750 Oltin (1 g)
              </label>
              <input
                type="number"
                value={settingsForm.gold_750_price_uzs || ""}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, gold_750_price_uzs: e.target.value })
                }
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                925 Kumush (1 g)
              </label>
              <input
                type="number"
                value={settingsForm.silver_925_price_uzs || ""}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, silver_925_price_uzs: e.target.value })
                }
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Standart Ugor (%)
              </label>
              <input
                type="number"
                value={settingsForm.default_ugor_percent || ""}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, default_ugor_percent: e.target.value })
                }
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Telegram bot username (@ siz)
              </label>
              <input
                value={settingsForm.telegram_bot_username || ""}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, telegram_bot_username: e.target.value })
                }
                placeholder="ustaxona_bot"
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4D4337]">
                Admin Telegram Chat ID
              </label>
              <input
                value={settingsForm.admin_telegram_chat_id || ""}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, admin_telegram_chat_id: e.target.value })
                }
                placeholder="Telegram ID (/myid)"
                className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#4D4337]">
                Telegram Bot Token (BotFather)
              </label>
              {botConfigured && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Bot ulangan ✅
                </span>
              )}
            </div>
            <input
              type="password"
              name="tg_bot_token_override"
              autoComplete="new-password"
              value={settingsForm.telegram_bot_token || ""}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, telegram_bot_token: e.target.value })
              }
              placeholder={
                botConfigured
                  ? "Ulangan (almashtirish uchun yangi token kiriting)"
                  : "BotFather tokeni"
              }
              className="w-full rounded-xl border border-[#DFD2B8] bg-white px-3 py-2 text-sm"
            />
            <p className="mt-1 text-[11px] text-[#7C6E5D]">
              Token saqlanganda bot username avtomatik aniqlanadi; bo&apos;sh qoldirsangiz avvalgi token saqlanib qoladi.
            </p>
          </div>
          <button
            type="submit"
            disabled={settingsSaving}
            className="gold-gradient-btn rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {settingsSaving ? "Saqlanmoqda..." : "Saqlash"}
          </button>
        </form>
      )}

      <AdminOrderModal
        isOpen={showCreateOrder}
        info={info}
        onClose={() => setShowCreateOrder(false)}
        onCreated={() => {
          loadOrdersAndStats();
        }}
      />

      <AdminOrderDetailModal
        orderId={selectedOrderId}
        info={info}
        onClose={() => setSelectedOrderId(null)}
        onUpdated={() => {
          loadOrdersAndStats();
          if (tab === "kassa") loadKassa().catch(() => undefined);
          if (tab === "customers") loadCustomers().catch(() => undefined);
        }}
      />
    </div>
  );
}
