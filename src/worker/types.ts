export interface Env {
  DB: D1Database;
  BUCKET: R2Bucket;
  ASSETS?: Fetcher;
  APP_NAME?: string;
  DEV_MODE?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_BOT_USERNAME?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  ADMIN_TELEGRAM_CHAT_ID?: string;
  PUBLIC_SITE_URL?: string;
}

export type JewelryCategory =
  | "uzuk"
  | "zirak"
  | "zanjir"
  | "bilaguzuk"
  | "kulon"
  | "toplam"
  | "boshqa";

export type MetalType = "oltin" | "kumush";

export type OrderStatus =
  | "kutilmoqda"
  | "tasdiqlandi"
  | "jarayonda"
  | "tayyor"
  | "topshirildi"
  | "bekor_qilindi";

export type OrderPriority = "oddiy" | "shoshilinch";
export type OrderSource = "web" | "bot" | "admin";

export type PaymentMethod = "naqd" | "karta" | "otkazma";
export type PaymentKind = "zakalat" | "tolov";

export const CATEGORY_LABELS: Record<JewelryCategory, string> = {
  uzuk: "Uzuk",
  zirak: "Zirak",
  zanjir: "Zanjir",
  bilaguzuk: "Bilaguzuk",
  kulon: "Kulon",
  toplam: "To'plam",
  boshqa: "Boshqa",
};

export const STATUS_LABELS: Record<OrderStatus, string> = {
  kutilmoqda: "Kutilmoqda",
  tasdiqlandi: "Tasdiqlandi",
  jarayonda: "Jarayonda",
  tayyor: "Tayyor",
  topshirildi: "Topshirildi",
  bekor_qilindi: "Bekor qilindi",
};

export const VALID_CATEGORIES = Object.keys(CATEGORY_LABELS) as JewelryCategory[];
export const VALID_STATUSES = Object.keys(STATUS_LABELS) as OrderStatus[];

export interface GalleryMediaItem {
  id: number;
  gallery_item_id: number;
  media_type: "image" | "video";
  media_url: string;
  sort_order: number;
}

export interface GalleryItem {
  id: number;
  title: string;
  category: JewelryCategory;
  metal: MetalType;
  proba: string;
  approx_weight_g: number;
  approx_price_uzs: number;
  description: string;
  image_url: string;
  media?: GalleryMediaItem[];
  is_featured: boolean;
  is_visible: boolean;
  sort_order: number;
  created_at: string;
}

export interface OrderPhoto {
  id: number;
  order_id: number;
  photo_type: "eskiz" | "tayyor" | "lom";
  image_url: string;
  created_at: string;
}

export interface OrderPayment {
  id: number;
  order_id: number;
  amount_uzs: number;
  payment_method: PaymentMethod;
  payment_kind: PaymentKind;
  note: string;
  created_at: string;
}

export interface OrderRecord {
  id: number;
  order_code: string;
  track_token: string;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  customer_telegram_chat_id: string | null;
  customer_telegram_username: string | null;
  gallery_item_id: number | null;
  source: OrderSource;
  category: JewelryCategory;
  title: string;
  metal: MetalType;
  proba: string;
  ring_size: string;
  estimated_weight_g: number;
  final_weight_g: number;
  has_lom: boolean;
  lom_weight_g: number;
  lom_proba: string;
  ugor_percent: number;
  gold_price_per_g_uzs: number;
  stone_details: string;
  stone_price_uzs: number;
  labor_price_uzs: number;
  total_price_uzs: number;
  paid_amount_uzs: number;
  remaining_debt_uzs: number;
  status: OrderStatus;
  priority: OrderPriority;
  queue_position: number;
  queue_rank: number | null;
  due_date: string | null;
  customer_notes: string;
  admin_notes: string;
  photos: OrderPhoto[];
  payments: OrderPayment[];
  created_at: string;
  updated_at: string;
}
