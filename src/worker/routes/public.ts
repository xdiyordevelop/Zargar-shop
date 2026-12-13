import { Hono } from "hono";
import {
  CATEGORY_LABELS,
  VALID_CATEGORIES,
  type Env,
  type JewelryCategory,
  type MetalType,
} from "../types";
import {
  attachGalleryMedia,
  generateOrderCode,
  generateTrackToken,
  getActiveQueueCount,
  getNextQueuePosition,
  getOrderByCode,
  getOrderById,
  getSettingsMap,
  mapGalleryRow,
  normalizePhoneDigits,
  saveImageToR2,
  toCentigrams,
  upsertCustomer,
} from "../db";
import { handleTelegramUpdate, notifyAdminNewOrder, type TgUpdate } from "../telegram";

export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get("/health", (c) => {
  return c.json({ ok: true, service: "zargarlik-api" });
});

publicRoutes.get("/public/info", async (c) => {
  const [settings, activeQueueCount] = await Promise.all([
    getSettingsMap(c.env.DB),
    getActiveQueueCount(c.env.DB),
  ]);
  return c.json({
    workshop_name: settings.workshop_name || c.env.APP_NAME || "Zargarlik Ustaxonasi",
    workshop_phone: settings.workshop_phone || "",
    workshop_address: settings.workshop_address || "",
    gold_585_price_uzs: Number(settings.gold_585_price_uzs || 0),
    gold_750_price_uzs: Number(settings.gold_750_price_uzs || 0),
    silver_925_price_uzs: Number(settings.silver_925_price_uzs || 0),
    default_ugor_percent: Number(settings.default_ugor_percent || 8),
    telegram_bot_username: settings.telegram_bot_username || c.env.TELEGRAM_BOT_USERNAME || "",
    active_queue_count: activeQueueCount,
  });
});

publicRoutes.get("/gallery", async (c) => {
  const category = c.req.query("category");
  const params: unknown[] = [];
  let where = "WHERE is_visible = 1";
  if (category && category !== "all" && VALID_CATEGORIES.includes(category as JewelryCategory)) {
    where += " AND category = ?";
    params.push(category);
  }

  const { results } = await c.env.DB.prepare(
    `SELECT * FROM gallery_items ${where} ORDER BY is_featured DESC, sort_order ASC, id DESC`,
  )
    .bind(...params)
    .all<Record<string, unknown>>();

  const items = await attachGalleryMedia(c.env.DB, results.map(mapGalleryRow));
  return c.json({ items });
});

publicRoutes.get("/gallery/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isFinite(id) || id <= 0) {
    return c.json({ error: "Noto'g'ri mahsulot ID" }, 400);
  }

  const row = await c.env.DB.prepare("SELECT * FROM gallery_items WHERE id = ? AND is_visible = 1")
    .bind(id)
    .first<Record<string, unknown>>();
  if (!row) {
    return c.json({ error: "Mahsulot topilmadi" }, 404);
  }

  const [item] = await attachGalleryMedia(c.env.DB, [mapGalleryRow(row)]);

  const { results: relatedRows } = await c.env.DB.prepare(
    `SELECT * FROM gallery_items
     WHERE is_visible = 1 AND id != ? AND category = ?
     ORDER BY is_featured DESC, sort_order ASC, id DESC
     LIMIT 4`,
  )
    .bind(id, item.category)
    .all<Record<string, unknown>>();

  const related = await attachGalleryMedia(c.env.DB, relatedRows.map(mapGalleryRow));
  return c.json({ item, related });
});

publicRoutes.post("/orders", async (c) => {
  const contentType = c.req.header("content-type") || "";
  let customerName = "";
  let customerPhone = "";
  let telegramUsername = "";
  let category: JewelryCategory = "uzuk";
  let title = "";
  let metal: MetalType = "oltin";
  let proba = "585";
  let ringSize = "";
  let estimatedWeightG = 0;
  let hasLom = false;
  let lomWeightG = 0;
  let customerNotes = "";
  let galleryItemId: number | null = null;
  let photoFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    const form = await c.req.formData();
    customerName = String(form.get("customer_name") || "").trim();
    customerPhone = String(form.get("customer_phone") || "").trim();
    telegramUsername = String(form.get("telegram_username") || "").trim().replace(/^@/, "");
    const rawCat = String(form.get("category") || "uzuk") as JewelryCategory;
    if (VALID_CATEGORIES.includes(rawCat)) category = rawCat;
    title = String(form.get("title") || "").trim();
    metal = String(form.get("metal") || "oltin") === "kumush" ? "kumush" : "oltin";
    proba = String(form.get("proba") || "585").trim();
    ringSize = String(form.get("ring_size") || "").trim();
    estimatedWeightG = Number(form.get("estimated_weight_g") || 0);
    hasLom = String(form.get("has_lom") || "") === "true" || String(form.get("has_lom") || "") === "1";
    lomWeightG = Number(form.get("lom_weight_g") || 0);
    customerNotes = String(form.get("customer_notes") || "").trim();
    const rawGalleryId = Number(form.get("gallery_item_id") || 0);
    galleryItemId = rawGalleryId > 0 ? rawGalleryId : null;
    const maybeFile = form.get("photo");
    if (maybeFile && typeof maybeFile === "object" && "arrayBuffer" in maybeFile && (maybeFile as File).size > 0) {
      photoFile = maybeFile as File;
    }
  } else {
    const body = await c.req.json<Record<string, unknown>>();
    customerName = String(body.customer_name || "").trim();
    customerPhone = String(body.customer_phone || "").trim();
    telegramUsername = String(body.telegram_username || "").trim().replace(/^@/, "");
    const rawCat = String(body.category || "uzuk") as JewelryCategory;
    if (VALID_CATEGORIES.includes(rawCat)) category = rawCat;
    title = String(body.title || "").trim();
    metal = body.metal === "kumush" ? "kumush" : "oltin";
    proba = String(body.proba || "585").trim();
    ringSize = String(body.ring_size || "").trim();
    estimatedWeightG = Number(body.estimated_weight_g || 0);
    hasLom = Boolean(body.has_lom);
    lomWeightG = Number(body.lom_weight_g || 0);
    customerNotes = String(body.customer_notes || "").trim();
    const rawGalleryId = Number(body.gallery_item_id || 0);
    galleryItemId = rawGalleryId > 0 ? rawGalleryId : null;
  }

  if (customerName.length < 2) {
    return c.json({ error: "Iltimos, ismingizni kiriting" }, 400);
  }
  const phoneDigits = normalizePhoneDigits(customerPhone);
  if (phoneDigits.length < 9) {
    return c.json({ error: "Iltimos, to'g'ri telefon raqam kiriting" }, 400);
  }

  let uploadedPhoto: { key: string; url: string } | null = null;
  if (photoFile) {
    try {
      uploadedPhoto = await saveImageToR2(c.env.BUCKET, photoFile, "orders");
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : "Rasm yuklashda xatolik" }, 400);
    }
  }

  const finalTitle = title || `${CATEGORY_LABELS[category]} buyurtmasi`;
  const customerId = await upsertCustomer(c.env.DB, {
    name: customerName,
    phone: customerPhone,
    telegramUsername: telegramUsername || null,
  });

  const orderCode = await generateOrderCode(c.env.DB);
  const trackToken = generateTrackToken();
  const queuePos = await getNextQueuePosition(c.env.DB);

  const inserted = await c.env.DB.prepare(
    `INSERT INTO orders (
      order_code, track_token, customer_id, gallery_item_id, source, category, title,
      metal, proba, ring_size, estimated_weight_cg, has_lom, lom_weight_cg,
      customer_notes, status, priority, queue_position
    ) VALUES (?, ?, ?, ?, 'web', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'kutilmoqda', 'oddiy', ?) RETURNING id`,
  )
    .bind(
      orderCode,
      trackToken,
      customerId,
      galleryItemId,
      category,
      finalTitle,
      metal,
      proba,
      ringSize,
      toCentigrams(estimatedWeightG),
      hasLom ? 1 : 0,
      hasLom ? toCentigrams(lomWeightG) : 0,
      customerNotes,
      queuePos,
    )
    .first<{ id: number }>();

  if (!inserted) {
    return c.json({ error: "Buyurtmani saqlashda xatolik yuz berdi" }, 500);
  }

  if (uploadedPhoto) {
    await c.env.DB.prepare(
      "INSERT INTO order_photos (order_id, photo_type, image_url, r2_key) VALUES (?, 'eskiz', ?, ?)",
    )
      .bind(inserted.id, uploadedPhoto.url, uploadedPhoto.key)
      .run();
  } else if (galleryItemId) {
    const g = await c.env.DB.prepare("SELECT image_url FROM gallery_items WHERE id = ?")
      .bind(galleryItemId)
      .first<{ image_url: string }>();
    if (g?.image_url) {
      await c.env.DB.prepare(
        "INSERT INTO order_photos (order_id, photo_type, image_url, r2_key) VALUES (?, 'eskiz', ?, '')",
      )
        .bind(inserted.id, g.image_url)
        .run();
    }
  }

  const order = await getOrderById(c.env.DB, inserted.id);
  if (order) {
    c.executionCtx.waitUntil(notifyAdminNewOrder(c.env, order));
  }

  const settings = await getSettingsMap(c.env.DB);
  const botUsername = (settings.telegram_bot_username || c.env.TELEGRAM_BOT_USERNAME || "").replace(/^@/, "");
  const telegramDeepLink = botUsername
    ? `https://t.me/${botUsername}?start=link_${orderCode}_${trackToken}`
    : null;

  return c.json(
    {
      order_code: orderCode,
      track_token: trackToken,
      queue_rank: order?.queue_rank ?? null,
      telegram_deep_link: telegramDeepLink,
      message: "Zakazingiz muvaffaqiyatli qabul qilindi!",
    },
    201,
  );
});

publicRoutes.get("/orders/track", async (c) => {
  const code = (c.req.query("code") || "").trim();
  const phone = (c.req.query("phone") || "").trim();

  if (!code || !phone) {
    return c.json({ error: "Zakaz kodi va telefon raqamini kiriting" }, 400);
  }

  const order = await getOrderByCode(c.env.DB, code);
  if (!order) {
    return c.json({ error: "Bunday zakaz topilmadi" }, 404);
  }

  const inputDigits = phone.replace(/\D/g, "");
  const storedDigits = order.customer_phone.replace(/\D/g, "");
  const last4Match = inputDigits.length >= 4 && storedDigits.endsWith(inputDigits.slice(-4));
  if (!last4Match) {
    return c.json({ error: "Telefon raqami mos kelmadi" }, 403);
  }

  const settings = await getSettingsMap(c.env.DB);
  const botUsername = (settings.telegram_bot_username || c.env.TELEGRAM_BOT_USERNAME || "").replace(/^@/, "");
  const telegramDeepLink = botUsername
    ? `https://t.me/${botUsername}?start=link_${order.order_code}_${order.track_token}`
    : null;

  return c.json({
    order: {
      order_code: order.order_code,
      title: order.title,
      category: order.category,
      metal: order.metal,
      proba: order.proba,
      ring_size: order.ring_size,
      estimated_weight_g: order.estimated_weight_g,
      final_weight_g: order.final_weight_g,
      has_lom: order.has_lom,
      lom_weight_g: order.lom_weight_g,
      total_price_uzs: order.total_price_uzs,
      paid_amount_uzs: order.paid_amount_uzs,
      remaining_debt_uzs: order.remaining_debt_uzs,
      status: order.status,
      priority: order.priority,
      queue_rank: order.queue_rank,
      due_date: order.due_date,
      customer_notes: order.customer_notes,
      photos: order.photos,
      created_at: order.created_at,
      telegram_connected: Boolean(order.customer_telegram_chat_id),
      telegram_deep_link: telegramDeepLink,
    },
  });
});

publicRoutes.get("/media/*", async (c) => {
  if (!c.env.BUCKET) {
    return c.json({ error: "Media xotira ulanmagan" }, 404);
  }
  const key = c.req.path.replace(/^\/api\/media\//, "");
  if (!key || key.includes("..")) {
    return c.json({ error: "Noto'g'ri fayl manzili" }, 400);
  }
  const rangeHeader = c.req.header("range");
  const object = rangeHeader
    ? await c.env.BUCKET.get(key, { range: c.req.raw.headers })
    : await c.env.BUCKET.get(key);

  if (!object) {
    return c.json({ error: "Fayl topilmadi" }, 404);
  }
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("accept-ranges", "bytes");
  if (!headers.get("content-type")) {
    headers.set("content-type", "image/jpeg");
  }

  if (rangeHeader && "range" in object && object.range) {
    const r = object.range as { offset?: number; length?: number };
    const offset = r.offset ?? 0;
    const length = r.length ?? object.size - offset;
    headers.set("content-range", `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set("content-length", String(length));
    return new Response(object.body, { status: 206, headers });
  }

  headers.set("content-length", String(object.size));
  return new Response(object.body, { headers });
});

publicRoutes.post("/telegram/webhook", async (c) => {
  const expectedSecret = c.env.TELEGRAM_WEBHOOK_SECRET;
  if (expectedSecret) {
    const provided = c.req.header("X-Telegram-Bot-Api-Secret-Token");
    if (provided !== expectedSecret) {
      return c.json({ error: "Ruxsat yo'q" }, 403);
    }
  }

  const update = await c.req.json<TgUpdate>();
  await handleTelegramUpdate(c.env, update);
  return c.json({ ok: true });
});
