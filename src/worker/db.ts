import type {
  Env,
  GalleryItem,
  GalleryMediaItem,
  JewelryCategory,
  MetalType,
  OrderPayment,
  OrderPhoto,
  OrderPriority,
  OrderRecord,
  OrderSource,
  OrderStatus,
  PaymentKind,
  PaymentMethod,
} from "./types";

export function toCentigrams(grams: number | string | null | undefined): number {
  const num = Number(grams ?? 0);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function fromCentigrams(cg: number | null | undefined): number {
  return Math.round(Number(cg ?? 0)) / 100;
}

export function toIntUzs(amount: number | string | null | undefined): number {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 9) {
    return `998${digits}`;
  }
  return digits;
}

export function formatPhoneDisplay(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  if (digits.length === 12 && digits.startsWith("998")) {
    return `+998 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`;
  }
  return phone.trim();
}

export interface LomCalculation {
  netLomG: number;
  extraGoldG: number;
  surplusGoldG: number;
  goldCostUzs: number;
  suggestedTotalUzs: number;
}

/**
 * Mijozning lom tillasi va ugor foiziga ko'ra qo'shimcha oltin va umumiy narxni hisoblaydi.
 */
export function calculateLomSummary(params: {
  targetWeightG: number;
  hasLom: boolean;
  lomWeightG: number;
  ugorPercent: number;
  goldPricePerGUzs: number;
  stonePriceUzs: number;
  laborPriceUzs: number;
}): LomCalculation {
  const targetCg = toCentigrams(params.targetWeightG);
  const lomCg = params.hasLom ? toCentigrams(params.lomWeightG) : 0;
  const ugor = Math.min(50, Math.max(0, Math.round(params.ugorPercent)));

  const netLomCg = Math.round((lomCg * (100 - ugor)) / 100);
  const extraGoldCg = Math.max(0, targetCg - netLomCg);
  const surplusGoldCg = params.hasLom ? Math.max(0, netLomCg - targetCg) : 0;

  const goldCostUzs = Math.round((extraGoldCg / 100) * toIntUzs(params.goldPricePerGUzs));
  const suggestedTotalUzs =
    goldCostUzs + toIntUzs(params.stonePriceUzs) + toIntUzs(params.laborPriceUzs);

  return {
    netLomG: fromCentigrams(netLomCg),
    extraGoldG: fromCentigrams(extraGoldCg),
    surplusGoldG: fromCentigrams(surplusGoldCg),
    goldCostUzs,
    suggestedTotalUzs,
  };
}

export function mapGalleryRow(row: Record<string, unknown>): GalleryItem {
  return {
    id: Number(row.id),
    title: String(row.title),
    category: row.category as JewelryCategory,
    metal: (row.metal as MetalType) || "oltin",
    proba: String(row.proba || "585"),
    approx_weight_g: fromCentigrams(Number(row.approx_weight_cg || 0)),
    approx_price_uzs: Number(row.approx_price_uzs || 0),
    description: String(row.description || ""),
    image_url: String(row.image_url),
    is_featured: Number(row.is_featured) === 1,
    is_visible: Number(row.is_visible) === 1,
    sort_order: Number(row.sort_order || 0),
    created_at: String(row.created_at),
  };
}

export async function generateOrderCode(db: D1Database): Promise<string> {
  const row = await db
    .prepare("UPDATE order_sequence SET last_number = last_number + 1 WHERE id = 1 RETURNING last_number")
    .first<{ last_number: number }>();

  const nextNum = row?.last_number ?? Math.floor(1000 + Math.random() * 9000);
  return `Z-${nextNum}`;
}

export function generateTrackToken(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
}

export async function upsertCustomer(
  db: D1Database,
  input: {
    name: string;
    phone: string;
    telegramChatId?: string | null;
    telegramUsername?: string | null;
  },
): Promise<number> {
  const phoneDigits = normalizePhoneDigits(input.phone);
  const displayPhone = formatPhoneDisplay(input.phone);

  const existing = await db
    .prepare("SELECT id, name, telegram_chat_id, telegram_username FROM customers WHERE phone_digits = ?")
    .bind(phoneDigits)
    .first<{
      id: number;
      name: string;
      telegram_chat_id: string | null;
      telegram_username: string | null;
    }>();

  if (existing) {
    const nextName = input.name.trim() || existing.name;
    const nextChatId = input.telegramChatId ?? existing.telegram_chat_id;
    const nextUsername = input.telegramUsername ?? existing.telegram_username;
    await db
      .prepare(
        "UPDATE customers SET name = ?, phone = ?, telegram_chat_id = ?, telegram_username = ?, updated_at = datetime('now') WHERE id = ?",
      )
      .bind(nextName, displayPhone, nextChatId, nextUsername, existing.id)
      .run();
    return existing.id;
  }

  const inserted = await db
    .prepare(
      "INSERT INTO customers (name, phone, phone_digits, telegram_chat_id, telegram_username) VALUES (?, ?, ?, ?, ?) RETURNING id",
    )
    .bind(
      input.name.trim() || "Mijoz",
      displayPhone,
      phoneDigits,
      input.telegramChatId ?? null,
      input.telegramUsername ?? null,
    )
    .first<{ id: number }>();

  if (!inserted) {
    throw new Error("Mijozni saqlashda xatolik yuz berdi");
  }
  return inserted.id;
}

export async function getSettingsMap(db: D1Database): Promise<Record<string, string>> {
  const { results } = await db.prepare("SELECT key, value FROM settings").all<{ key: string; value: string }>();
  const map: Record<string, string> = {};
  for (const row of results) {
    map[row.key] = row.value;
  }
  return map;
}

export async function getNextQueuePosition(db: D1Database): Promise<number> {
  const row = await db
    .prepare("SELECT COALESCE(MAX(queue_position), 0) + 1 AS next_pos FROM orders")
    .first<{ next_pos: number }>();
  return row?.next_pos ?? 1;
}

const QUEUE_PRIORITY_EXPR = `CASE WHEN priority = 'shoshilinch' THEN 0 ELSE 1 END, queue_position ASC, id ASC`;

export async function getActiveQueueRankMap(db: D1Database): Promise<Map<number, number>> {
  const { results } = await db
    .prepare(
      `SELECT id
       FROM orders
       WHERE status IN ('kutilmoqda', 'tasdiqlandi', 'jarayonda')
       ORDER BY
         CASE WHEN status IN ('tasdiqlandi', 'jarayonda') THEN 0 ELSE 1 END,
         ${QUEUE_PRIORITY_EXPR}`,
    )
    .all<{ id: number }>();

  const map = new Map<number, number>();
  results.forEach((row, idx) => {
    map.set(Number(row.id), idx + 1);
  });
  return map;
}

export async function getActiveQueueCount(db: D1Database): Promise<number> {
  const row = await db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM orders WHERE status IN ('kutilmoqda', 'tasdiqlandi', 'jarayonda')",
    )
    .first<{ cnt: number }>();
  return Number(row?.cnt ?? 0);
}

export async function getFirstWorkshopOrderId(db: D1Database): Promise<number | null> {
  const row = await db
    .prepare(
      `SELECT id
       FROM orders
       WHERE status IN ('tasdiqlandi', 'jarayonda')
       ORDER BY
         CASE priority WHEN 'shoshilinch' THEN 0 ELSE 1 END,
         queue_position ASC,
         id ASC
       LIMIT 1`,
    )
    .first<{ id: number }>();
  return row ? Number(row.id) : null;
}

export async function getOrderById(db: D1Database, orderId: number): Promise<OrderRecord | null> {
  const row = await db
    .prepare(
      `SELECT o.*,
              c.name AS customer_name,
              c.phone AS customer_phone,
              c.telegram_chat_id AS customer_telegram_chat_id,
              c.telegram_username AS customer_telegram_username,
              COALESCE((SELECT SUM(amount_uzs) FROM order_payments p WHERE p.order_id = o.id), 0) AS paid_amount_uzs
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       WHERE o.id = ?`,
    )
    .bind(orderId)
    .first<Record<string, unknown>>();

  if (!row) return null;

  const [photosRes, paymentsRes, rankMap] = await Promise.all([
    db
      .prepare("SELECT id, order_id, photo_type, image_url, created_at FROM order_photos WHERE order_id = ? ORDER BY id ASC")
      .bind(orderId)
      .all<OrderPhoto>(),
    db
      .prepare(
        "SELECT id, order_id, amount_uzs, payment_method, payment_kind, note, created_at FROM order_payments WHERE order_id = ? ORDER BY id DESC",
      )
      .bind(orderId)
      .all<OrderPayment>(),
    getActiveQueueRankMap(db),
  ]);

  const totalPrice = Number(row.total_price_uzs || 0);
  const paidAmount = Number(row.paid_amount_uzs || 0);
  const orderStatus = row.status as OrderStatus;

  return {
    id: Number(row.id),
    order_code: String(row.order_code),
    track_token: String(row.track_token),
    customer_id: Number(row.customer_id),
    customer_name: String(row.customer_name),
    customer_phone: String(row.customer_phone),
    customer_telegram_chat_id: row.customer_telegram_chat_id ? String(row.customer_telegram_chat_id) : null,
    customer_telegram_username: row.customer_telegram_username ? String(row.customer_telegram_username) : null,
    gallery_item_id: row.gallery_item_id ? Number(row.gallery_item_id) : null,
    source: row.source as OrderSource,
    category: row.category as JewelryCategory,
    title: String(row.title),
    metal: (row.metal as MetalType) || "oltin",
    proba: String(row.proba || "585"),
    ring_size: String(row.ring_size || ""),
    estimated_weight_g: fromCentigrams(Number(row.estimated_weight_cg || 0)),
    final_weight_g: fromCentigrams(Number(row.final_weight_cg || 0)),
    has_lom: Number(row.has_lom) === 1,
    lom_weight_g: fromCentigrams(Number(row.lom_weight_cg || 0)),
    lom_proba: String(row.lom_proba || "585"),
    ugor_percent: Number(row.ugor_percent ?? 8),
    gold_price_per_g_uzs: Number(row.gold_price_per_g_uzs || 0),
    stone_details: String(row.stone_details || ""),
    stone_price_uzs: Number(row.stone_price_uzs || 0),
    labor_price_uzs: Number(row.labor_price_uzs || 0),
    total_price_uzs: totalPrice,
    paid_amount_uzs: paidAmount,
    remaining_debt_uzs: Math.max(0, totalPrice - paidAmount),
    status: orderStatus,
    priority: (row.priority === "shoshilinch" ? "shoshilinch" : "oddiy") as OrderPriority,
    queue_position: Number(row.queue_position || 0),
    queue_rank: rankMap.get(Number(row.id)) ?? null,
    due_date: row.due_date ? String(row.due_date) : null,
    customer_notes: String(row.customer_notes || ""),
    admin_notes: String(row.admin_notes || ""),
    photos: photosRes.results ?? [],
    payments: paymentsRes.results ?? [],
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function getOrderByCode(db: D1Database, orderCode: string): Promise<OrderRecord | null> {
  const found = await db
    .prepare("SELECT id FROM orders WHERE UPPER(order_code) = UPPER(?)")
    .bind(orderCode.trim())
    .first<{ id: number }>();
  if (!found) return null;
  return getOrderById(db, found.id);
}

export async function listOrders(
  db: D1Database,
  filters?: { status?: string; q?: string; dueSoon?: boolean },
): Promise<OrderRecord[]> {
  const conditions: string[] = [];
  const bindings: unknown[] = [];

  if (filters?.dueSoon) {
    conditions.push(
      "o.status IN ('tasdiqlandi', 'jarayonda', 'tayyor') AND o.due_date IS NOT NULL AND date(o.due_date) <= date('now', '+2 days')",
    );
  } else if (filters?.status && filters.status !== "all") {
    conditions.push("o.status = ?");
    bindings.push(filters.status);
  }

  if (filters?.q && filters.q.trim().length > 0) {
    const q = `%${filters.q.trim()}%`;
    conditions.push("(o.order_code LIKE ? OR o.title LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)");
    bindings.push(q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [{ results }, rankMap] = await Promise.all([
    db
      .prepare(
        `SELECT o.*,
                c.name AS customer_name,
                c.phone AS customer_phone,
                c.telegram_chat_id AS customer_telegram_chat_id,
                c.telegram_username AS customer_telegram_username,
                COALESCE((SELECT SUM(amount_uzs) FROM order_payments p WHERE p.order_id = o.id), 0) AS paid_amount_uzs,
                (SELECT image_url FROM order_photos ph WHERE ph.order_id = o.id ORDER BY ph.id ASC LIMIT 1) AS cover_photo
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         ${whereClause}
         ORDER BY
           CASE
             WHEN o.status IN ('tasdiqlandi', 'jarayonda') THEN 0
             WHEN o.status = 'kutilmoqda' THEN 1
             WHEN o.status = 'tayyor' THEN 2
             ELSE 3
           END,
           CASE WHEN o.status IN ('kutilmoqda', 'tasdiqlandi', 'jarayonda') AND o.priority = 'shoshilinch' THEN 0 ELSE 1 END,
           CASE WHEN o.status IN ('kutilmoqda', 'tasdiqlandi', 'jarayonda') THEN o.queue_position ELSE -o.id END ASC,
           o.id ASC
         LIMIT 200`,
      )
      .bind(...bindings)
      .all<Record<string, unknown>>(),
    getActiveQueueRankMap(db),
  ]);

  return results.map((row) => {
    const totalPrice = Number(row.total_price_uzs || 0);
    const paidAmount = Number(row.paid_amount_uzs || 0);
    const coverPhoto = row.cover_photo ? String(row.cover_photo) : null;

    return {
      id: Number(row.id),
      order_code: String(row.order_code),
      track_token: String(row.track_token),
      customer_id: Number(row.customer_id),
      customer_name: String(row.customer_name),
      customer_phone: String(row.customer_phone),
      customer_telegram_chat_id: row.customer_telegram_chat_id ? String(row.customer_telegram_chat_id) : null,
      customer_telegram_username: row.customer_telegram_username ? String(row.customer_telegram_username) : null,
      gallery_item_id: row.gallery_item_id ? Number(row.gallery_item_id) : null,
      source: row.source as OrderSource,
      category: row.category as JewelryCategory,
      title: String(row.title),
      metal: (row.metal as MetalType) || "oltin",
      proba: String(row.proba || "585"),
      ring_size: String(row.ring_size || ""),
      estimated_weight_g: fromCentigrams(Number(row.estimated_weight_cg || 0)),
      final_weight_g: fromCentigrams(Number(row.final_weight_cg || 0)),
      has_lom: Number(row.has_lom) === 1,
      lom_weight_g: fromCentigrams(Number(row.lom_weight_cg || 0)),
      lom_proba: String(row.lom_proba || "585"),
      ugor_percent: Number(row.ugor_percent ?? 8),
      gold_price_per_g_uzs: Number(row.gold_price_per_g_uzs || 0),
      stone_details: String(row.stone_details || ""),
      stone_price_uzs: Number(row.stone_price_uzs || 0),
      labor_price_uzs: Number(row.labor_price_uzs || 0),
      total_price_uzs: totalPrice,
      paid_amount_uzs: paidAmount,
      remaining_debt_uzs: Math.max(0, totalPrice - paidAmount),
      status: row.status as OrderStatus,
      priority: (row.priority === "shoshilinch" ? "shoshilinch" : "oddiy") as OrderPriority,
      queue_position: Number(row.queue_position || 0),
      queue_rank: rankMap.get(Number(row.id)) ?? null,
      due_date: row.due_date ? String(row.due_date) : null,
      customer_notes: String(row.customer_notes || ""),
      admin_notes: String(row.admin_notes || ""),
      photos: coverPhoto
        ? [{ id: 0, order_id: Number(row.id), photo_type: "eskiz", image_url: coverPhoto, created_at: "" }]
        : [],
      payments: [],
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
  });
}

export async function addOrderPayment(
  db: D1Database,
  input: {
    orderId: number;
    amountUzs: number;
    paymentMethod: PaymentMethod;
    paymentKind: PaymentKind;
    note?: string;
  },
): Promise<void> {
  const amount = toIntUzs(input.amountUzs);
  if (amount <= 0) return;
  await db
    .prepare(
      "INSERT INTO order_payments (order_id, amount_uzs, payment_method, payment_kind, note) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(input.orderId, amount, input.paymentMethod, input.paymentKind, input.note?.trim() ?? "")
    .run();
}

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const ALLOWED_VIDEO_MIMES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_VIDEO_BYTES = 35 * 1024 * 1024; // 35 MB

export async function saveMediaToR2(
  bucket: R2Bucket | undefined,
  file: File,
  folder: "gallery" | "orders",
  options?: { allowVideo?: boolean },
): Promise<{ key: string; url: string; media_type: "image" | "video" }> {
  if (!bucket) {
    throw new Error("R2 xotira (BUCKET) ulanmagan");
  }
  const mime = file.type.toLowerCase();
  const imageExt = ALLOWED_IMAGE_MIMES[mime];
  const videoExt = options?.allowVideo ? ALLOWED_VIDEO_MIMES[mime] : undefined;

  if (!imageExt && !videoExt) {
    throw new Error(
      options?.allowVideo
        ? "Faqat JPG, PNG, WEBP rasm yoki MP4, WEBM, MOV video qabul qilinadi"
        : "Faqat JPG, PNG yoki WEBP rasmlar qabul qilinadi",
    );
  }

  const mediaType: "image" | "video" = videoExt ? "video" : "image";
  const maxBytes = mediaType === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    throw new Error(
      mediaType === "video"
        ? "Video hajmi 35 MB dan oshmasligi kerak"
        : "Rasm hajmi 8 MB dan oshmasligi kerak",
    );
  }

  const ext = imageExt || videoExt!;
  const key = `${folder}/${crypto.randomUUID()}.${ext}`;
  const buffer = await file.arrayBuffer();
  await bucket.put(key, buffer, {
    httpMetadata: {
      contentType: file.type,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  return {
    key,
    url: `/api/media/${key}`,
    media_type: mediaType,
  };
}

export async function saveImageToR2(
  bucket: R2Bucket | undefined,
  file: File,
  folder: "gallery" | "orders",
): Promise<{ key: string; url: string }> {
  const saved = await saveMediaToR2(bucket, file, folder, { allowVideo: false });
  return { key: saved.key, url: saved.url };
}

export async function attachGalleryMedia(
  db: D1Database,
  items: GalleryItem[],
): Promise<GalleryItem[]> {
  if (items.length === 0) return items;

  const ids = items.map((i) => i.id);
  const placeholders = ids.map(() => "?").join(", ");
  const { results } = await db
    .prepare(
      `SELECT id, gallery_item_id, media_type, media_url, sort_order
       FROM gallery_media
       WHERE gallery_item_id IN (${placeholders})
       ORDER BY sort_order ASC, id ASC`,
    )
    .bind(...ids)
    .all<GalleryMediaItem>();

  const grouped = new Map<number, GalleryMediaItem[]>();
  for (const row of results) {
    const list = grouped.get(Number(row.gallery_item_id)) ?? [];
    list.push({
      id: Number(row.id),
      gallery_item_id: Number(row.gallery_item_id),
      media_type: row.media_type === "video" ? "video" : "image",
      media_url: String(row.media_url),
      sort_order: Number(row.sort_order || 0),
    });
    grouped.set(Number(row.gallery_item_id), list);
  }

  return items.map((item) => {
    const media = grouped.get(item.id);
    if (media && media.length > 0) {
      return { ...item, media };
    }
    return {
      ...item,
      media: item.image_url
        ? [
            {
              id: 0,
              gallery_item_id: item.id,
              media_type: "image",
              media_url: item.image_url,
              sort_order: 0,
            },
          ]
        : [],
    };
  });
}

export async function replaceGalleryMedia(
  db: D1Database,
  galleryItemId: number,
  mediaList: Array<{ media_type?: string; media_url: string; r2_key?: string }>,
): Promise<void> {
  await db.prepare("DELETE FROM gallery_media WHERE gallery_item_id = ?").bind(galleryItemId).run();

  const cleaned = mediaList
    .filter((m) => typeof m.media_url === "string" && m.media_url.trim().length > 0)
    .slice(0, 15);

  for (let i = 0; i < cleaned.length; i++) {
    const m = cleaned[i];
    const mType = m.media_type === "video" ? "video" : "image";
    await db
      .prepare(
        "INSERT INTO gallery_media (gallery_item_id, media_type, media_url, r2_key, sort_order) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(galleryItemId, mType, m.media_url.trim(), m.r2_key?.trim() ?? "", i)
      .run();
  }
}
