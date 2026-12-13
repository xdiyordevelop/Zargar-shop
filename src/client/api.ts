import type {
  GalleryItem,
  JewelryCategory,
  MetalType,
  OrderPriority,
  OrderRecord,
  OrderStatus,
  PaymentKind,
  PaymentMethod,
} from "../worker/types";

export interface PublicInfo {
  workshop_name: string;
  workshop_phone: string;
  workshop_address: string;
  gold_585_price_uzs: number;
  gold_750_price_uzs: number;
  silver_925_price_uzs: number;
  default_ugor_percent: number;
  telegram_bot_username: string;
  active_queue_count?: number;
}

export interface DashboardStats {
  pending_count: number;
  active_count: number;
  ready_count: number;
  delivered_count: number;
  due_soon_count: number;
  total_orders_value_uzs: number;
  total_paid_uzs: number;
  total_debt_uzs: number;
}

export interface CustomerSummary {
  id: number;
  name: string;
  phone: string;
  telegram_connected: boolean;
  telegram_username: string | null;
  order_count: number;
  total_spent_uzs: number;
  total_paid_uzs: number;
  total_debt_uzs: number;
  last_order_at: string | null;
}

export interface KassaSummary {
  today_paid_uzs: number;
  month_paid_uzs: number;
  total_paid_uzs: number;
  by_method: {
    naqd: number;
    karta: number;
    otkazma: number;
  };
  total_lom_g: number;
  recent_payments: Array<{
    id: number;
    order_id: number;
    order_code: string;
    order_title: string;
    customer_name: string;
    customer_phone: string;
    amount_uzs: number;
    payment_method: PaymentMethod;
    payment_kind: PaymentKind;
    note: string;
    created_at: string;
  }>;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Xatolik yuz berdi (${res.status})`);
  }
  return data;
}

export const api = {
  getPublicInfo: () => requestJson<PublicInfo>("/api/public/info"),

  getGallery: (category = "all") =>
    requestJson<{ items: GalleryItem[] }>(`/api/gallery?category=${encodeURIComponent(category)}`),

  getGalleryItem: (id: number) =>
    requestJson<{ item: GalleryItem; related: GalleryItem[] }>(`/api/gallery/${id}`),

  submitPublicOrder: async (formData: FormData) => {
    const res = await fetch("/api/orders", { method: "POST", body: formData });
    const data = (await res.json().catch(() => ({}))) as {
      order_code: string;
      track_token: string;
      queue_rank: number | null;
      telegram_deep_link: string | null;
      message: string;
      error?: string;
    };
    if (!res.ok) throw new Error(data.error || "Buyurtma yuborishda xatolik");
    return data;
  },

  trackOrder: (code: string, phone: string) =>
    requestJson<{
      order: Partial<OrderRecord> & {
        photos: OrderRecord["photos"];
        telegram_connected?: boolean;
        telegram_deep_link?: string | null;
      };
    }>(`/api/orders/track?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`),

  // Admin
  getAdminSession: () =>
    requestJson<{ authenticated: boolean; is_default_password?: boolean }>("/api/admin/session"),

  adminLogin: (password: string) =>
    requestJson<{ ok: boolean; is_default_password: boolean }>("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    }),

  adminLogout: () => requestJson<{ ok: boolean }>("/api/admin/logout", { method: "POST" }),

  getDashboard: () => requestJson<DashboardStats>("/api/admin/dashboard"),

  getAdminOrders: (params?: { status?: string; q?: string; due_soon?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.due_soon) sp.set("due_soon", "true");
    else if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.q) sp.set("q", params.q);
    return requestJson<{ orders: OrderRecord[] }>(`/api/admin/orders?${sp.toString()}`);
  },

  getAdminOrder: (id: number) => requestJson<{ order: OrderRecord }>(`/api/admin/orders/${id}`),

  createAdminOrder: (payload: {
    customer_name: string;
    customer_phone: string;
    category: JewelryCategory;
    title: string;
    metal: MetalType;
    proba: string;
    ring_size: string;
    estimated_weight_g: number;
    final_weight_g?: number;
    has_lom: boolean;
    lom_weight_g: number;
    lom_proba: string;
    ugor_percent: number;
    gold_price_per_g_uzs: number;
    stone_details: string;
    stone_price_uzs: number;
    labor_price_uzs: number;
    total_price_uzs: number;
    zakalat_uzs: number;
    payment_method: PaymentMethod;
    status: OrderStatus;
    priority?: OrderPriority;
    due_date: string;
    admin_notes: string;
    photo_url?: string;
  }) =>
    requestJson<{ order: OrderRecord }>("/api/admin/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  updateAdminOrder: (
    id: number,
    payload: Partial<OrderRecord> & { notify_customer?: boolean; notify_message?: string },
  ) =>
    requestJson<{ order: OrderRecord; telegram_notified: boolean }>(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  addOrderPayment: (
    id: number,
    payload: {
      amount_uzs: number;
      payment_method: PaymentMethod;
      payment_kind: PaymentKind;
      note?: string;
    },
  ) =>
    requestJson<{ order: OrderRecord }>(`/api/admin/orders/${id}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  uploadOrderPhoto: async (id: number, file: File, photoType: "eskiz" | "tayyor" | "lom") => {
    const fd = new FormData();
    fd.append("photo", file);
    fd.append("photo_type", photoType);
    const res = await fetch(`/api/admin/orders/${id}/photos`, { method: "POST", body: fd });
    const data = (await res.json().catch(() => ({}))) as { order: OrderRecord; error?: string };
    if (!res.ok) throw new Error(data.error || "Rasm yuklashda xatolik");
    return data;
  },

  deleteAdminOrder: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/admin/orders/${id}`, { method: "DELETE" }),

  deleteOrderPayment: (orderId: number, paymentId: number) =>
    requestJson<{ order: OrderRecord }>(`/api/admin/orders/${orderId}/payments/${paymentId}`, {
      method: "DELETE",
    }),

  deleteOrderPhoto: (orderId: number, photoId: number) =>
    requestJson<{ order: OrderRecord }>(`/api/admin/orders/${orderId}/photos/${photoId}`, {
      method: "DELETE",
    }),

  notifyOrderCustomer: (orderId: number, message?: string) =>
    requestJson<{ ok: boolean; telegram_notified: boolean }>(`/api/admin/orders/${orderId}/notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    }),

  deliverAdminOrder: (
    orderId: number,
    payload: { settle_debt: boolean; payment_method?: PaymentMethod; notify_customer?: boolean },
  ) =>
    requestJson<{ order: OrderRecord; telegram_notified: boolean }>(
      `/api/admin/orders/${orderId}/deliver`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    ),

  moveOrderQueue: (orderId: number, direction: "up" | "down") =>
    requestJson<{ ok: boolean }>(`/api/admin/orders/${orderId}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction }),
    }),

  lookupCustomerByPhone: (phone: string) =>
    requestJson<{
      customer: { id: number; name: string; phone: string; telegram_username: string | null } | null;
    }>(`/api/admin/customers/lookup?phone=${encodeURIComponent(phone)}`),

  getCustomers: (q = "") =>
    requestJson<{ customers: CustomerSummary[] }>(`/api/admin/customers?q=${encodeURIComponent(q)}`),

  getKassaSummary: () => requestJson<KassaSummary>("/api/admin/kassa"),

  uploadAdminImage: async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = (await res.json().catch(() => ({}))) as {
      key: string;
      url: string;
      media_type: "image" | "video";
      error?: string;
    };
    if (!res.ok) throw new Error(data.error || "Fayl yuklashda xatolik");
    return data;
  },

  getAdminGallery: () => requestJson<{ items: GalleryItem[] }>("/api/admin/gallery"),

  createGalleryItem: (
    payload: Omit<Partial<GalleryItem>, "media"> & {
      media?: Array<{ media_type: "image" | "video"; media_url: string; r2_key?: string }>;
    },
  ) =>
    requestJson<{ item: GalleryItem }>("/api/admin/gallery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  updateGalleryItem: (
    id: number,
    payload: Omit<Partial<GalleryItem>, "media"> & {
      media?: Array<{ media_type: "image" | "video"; media_url: string; r2_key?: string }>;
    },
  ) =>
    requestJson<{ item: GalleryItem }>(`/api/admin/gallery/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteGalleryItem: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/admin/gallery/${id}`, { method: "DELETE" }),

  getSettings: () =>
    requestJson<{ settings: Record<string, string>; telegram_bot_configured?: boolean }>(
      "/api/admin/settings",
    ),

  updateSettings: (settings: Record<string, string>) =>
    requestJson<{ settings: Record<string, string>; telegram_bot_configured?: boolean }>(
      "/api/admin/settings",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings }),
      },
    ),
};
