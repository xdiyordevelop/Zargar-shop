import { Hono } from "hono";
import {
  CATEGORY_LABELS,
  VALID_CATEGORIES,
  VALID_STATUSES,
  type Env,
  type JewelryCategory,
  type MetalType,
  type OrderPriority,
  type OrderStatus,
  type PaymentKind,
  type PaymentMethod,
} from "../types";
import {
  clearSessionCookie,
  createSessionCookie,
  getAdminPassword,
  isAuthenticatedAdmin,
  verifyAdminPassword,
} from "../auth";
import {
  addOrderPayment,
  attachGalleryMedia,
  calculateLomSummary,
  formatPhoneDisplay,
  fromCentigrams,
  generateOrderCode,
  generateTrackToken,
  getNextQueuePosition,
  getOrderById,
  getSettingsMap,
  listOrders,
  mapGalleryRow,
  normalizePhoneDigits,
  replaceGalleryMedia,
  saveImageToR2,
  saveMediaToR2,
  toCentigrams,
  toIntUzs,
  upsertCustomer,
} from "../db";
import { notifyCustomerOrderStatus, notifyNextCustomerInQueue } from "../telegram";

export const adminRoutes = new Hono<{ Bindings: Env }>();

adminRoutes.post("/login", async (c) => {
  const body = await c.req.json<{ password?: string }>();
  const password = String(body.password || "");
  if (!password) {
    return c.json({ error: "Parolni kiriting" }, 400);
  }
  try {
    const ok = await verifyAdminPassword(c.env, password);
    if (!ok) {
      return c.json({ error: "Parol noto'g'ri" }, 401);
    }
    await createSessionCookie(c);
    const { isDefault } = getAdminPassword(c.env);
    return c.json({ ok: true, is_default_password: isDefault });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Autentifikatsiya xatosi" }, 500);
  }
});

adminRoutes.post("/logout", (c) => {
  clearSessionCookie(c);
  return c.json({ ok: true });
});

adminRoutes.get("/session", async (c) => {
  const authed = await isAuthenticatedAdmin(c);
  if (!authed) {
    return c.json({ authenticated: false }, 401);
  }
  const { isDefault } = getAdminPassword(c.env);
  return c.json({ authenticated: true, is_default_password: isDefault });
});

// Quyidagi barcha route'lar faqat login qilgan zargar (admin) uchun
adminRoutes.use("/*", async (c, next) => {
  if (c.req.path.endsWith("/login") || c.req.path.endsWith("/logout") || c.req.path.endsWith("/session")) {
    return next();
  }
  const authed = await isAuthenticatedAdmin(c);
  if (!authed) {
    return c.json({ error: "Avtorizatsiya talab qilinadi" }, 401);
  }
  return next();
});

adminRoutes.get("/dashboard", async (c) => {
  const stats = await c.env.DB.prepare(
    `SELECT
       SUM(CASE WHEN status = 'kutilmoqda' THEN 1 ELSE 0 END) AS pending_count,
       SUM(CASE WHEN status IN ('tasdiqlandi', 'jarayonda') THEN 1 ELSE 0 END) AS active_count,
       SUM(CASE WHEN status = 'tayyor' THEN 1 ELSE 0 END) AS ready_count,
       SUM(CASE WHEN status = 'topshirildi' THEN 1 ELSE 0 END) AS delivered_count,
       SUM(CASE WHEN status IN ('tasdiqlandi', 'jarayonda', 'tayyor') AND due_date IS NOT NULL AND date(due_date) <= date('now', '+2 days') THEN 1 ELSE 0 END) AS due_soon_count,
       COALESCE(SUM(CASE WHEN status != 'bekor_qilindi' THEN total_price_uzs ELSE 0 END), 0) AS total_orders_value_uzs
     FROM orders`,
  ).first<Record<string, number>>();

  const paidRow = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(p.amount_uzs), 0) AS total_paid_uzs
     FROM order_payments p
     JOIN orders o ON o.id = p.order_id
     WHERE o.status != 'bekor_qilindi'`,
  ).first<{ total_paid_uzs: number }>();

  const totalValue = Number(stats?.total_orders_value_uzs || 0);
  const totalPaid = Number(paidRow?.total_paid_uzs || 0);

  return c.json({
    pending_count: Number(stats?.pending_count || 0),
    active_count: Number(stats?.active_count || 0),
    ready_count: Number(stats?.ready_count || 0),
    delivered_count: Number(stats?.delivered_count || 0),
    due_soon_count: Number(stats?.due_soon_count || 0),
    total_orders_value_uzs: totalValue,
    total_paid_uzs: totalPaid,
    total_debt_uzs: Math.max(0, totalValue - totalPaid),
  });
});

adminRoutes.get("/orders", async (c) => {
  const status = c.req.query("status");
  const q = c.req.query("q");
  const dueSoon = c.req.query("due_soon") === "true";
  const orders = await listOrders(c.env.DB, { status, q, dueSoon });
  return c.json({ orders });
});

adminRoutes.get("/orders/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const order = await getOrderById(c.env.DB, id);
  if (!order) return c.json({ error: "Zakaz topilmadi" }, 404);
  return c.json({ order });
});

adminRoutes.post("/orders", async (c) => {
  const body = await c.req.json<Record<string, unknown>>();
  const customerName = String(body.customer_name || "").trim();
  const customerPhone = String(body.customer_phone || "").trim();

  if (customerName.length < 2) {
    return c.json({ error: "Mijoz ismini kiriting" }, 400);
  }
  if (normalizePhoneDigits(customerPhone).length < 9) {
    return c.json({ error: "To'g'ri telefon raqam kiriting" }, 400);
  }

  const category = VALID_CATEGORIES.includes(body.category as JewelryCategory)
    ? (body.category as JewelryCategory)
    : "uzuk";
  const title = String(body.title || "").trim() || `${CATEGORY_LABELS[category]} buyurtmasi`;
  const metal: MetalType = body.metal === "kumush" ? "kumush" : "oltin";
  const proba = String(body.proba || "585").trim();
  const ringSize = String(body.ring_size || "").trim();
  const estimatedWeightG = Number(body.estimated_weight_g || 0);
  const finalWeightG = Number(body.final_weight_g || 0);
  const hasLom = Boolean(body.has_lom);
  const lomWeightG = hasLom ? Number(body.lom_weight_g || 0) : 0;
  const lomProba = String(body.lom_proba || proba).trim();
  const ugorPercent = Number(body.ugor_percent ?? 8);
  const goldPricePerGUzs = toIntUzs(body.gold_price_per_g_uzs as number);
  const stoneDetails = String(body.stone_details || "").trim();
  const stonePriceUzs = toIntUzs(body.stone_price_uzs as number);
  const laborPriceUzs = toIntUzs(body.labor_price_uzs as number);
  const initialZakalat = toIntUzs(body.zakalat_uzs as number);
  const paymentMethod: PaymentMethod =
    body.payment_method === "karta" || body.payment_method === "otkazma" ? body.payment_method : "naqd";
  const status: OrderStatus = VALID_STATUSES.includes(body.status as OrderStatus)
    ? (body.status as OrderStatus)
    : "tasdiqlandi";
  const priority: OrderPriority = body.priority === "shoshilinch" ? "shoshilinch" : "oddiy";
  const dueDate = body.due_date ? String(body.due_date).trim() : null;
  const adminNotes = String(body.admin_notes || "").trim();

  let totalPriceUzs = toIntUzs(body.total_price_uzs as number);
  if (totalPriceUzs === 0 && (estimatedWeightG > 0 || finalWeightG > 0 || laborPriceUzs > 0 || stonePriceUzs > 0)) {
    const calc = calculateLomSummary({
      targetWeightG: finalWeightG > 0 ? finalWeightG : estimatedWeightG,
      hasLom,
      lomWeightG,
      ugorPercent,
      goldPricePerGUzs,
      stonePriceUzs,
      laborPriceUzs,
    });
    totalPriceUzs = calc.suggestedTotalUzs;
  }

  const customerId = await upsertCustomer(c.env.DB, {
    name: customerName,
    phone: customerPhone,
  });
  const orderCode = await generateOrderCode(c.env.DB);
  const trackToken = generateTrackToken();
  const queuePos = await getNextQueuePosition(c.env.DB);

  const inserted = await c.env.DB.prepare(
    `INSERT INTO orders (
      order_code, track_token, customer_id, source, category, title, metal, proba, ring_size,
      estimated_weight_cg, final_weight_cg, has_lom, lom_weight_cg, lom_proba, ugor_percent,
      gold_price_per_g_uzs, stone_details, stone_price_uzs, labor_price_uzs, total_price_uzs,
      status, priority, queue_position, due_date, admin_notes
    ) VALUES (?, ?, ?, 'admin', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  )
    .bind(
      orderCode,
      trackToken,
      customerId,
      category,
      title,
      metal,
      proba,
      ringSize,
      toCentigrams(estimatedWeightG),
      toCentigrams(finalWeightG),
      hasLom ? 1 : 0,
      toCentigrams(lomWeightG),
      lomProba,
      ugorPercent,
      goldPricePerGUzs,
      stoneDetails,
      stonePriceUzs,
      laborPriceUzs,
      totalPriceUzs,
      status,
      priority,
      queuePos,
      dueDate,
      adminNotes,
    )
    .first<{ id: number }>();

  if (!inserted) return c.json({ error: "Zakaz yaratilmadi" }, 500);

  if (initialZakalat > 0) {
    await addOrderPayment(c.env.DB, {
      orderId: inserted.id,
      amountUzs: initialZakalat,
      paymentMethod,
      paymentKind: "zakalat",
      note: "Boshlang'ich zakalat",
    });
  }

  if (typeof body.photo_url === "string" && body.photo_url.trim()) {
    await c.env.DB.prepare(
      "INSERT INTO order_photos (order_id, photo_type, image_url, r2_key) VALUES (?, 'eskiz', ?, '')",
    )
      .bind(inserted.id, body.photo_url.trim())
      .run();
  }

  const order = await getOrderById(c.env.DB, inserted.id);
  return c.json({ order }, 201);
});

adminRoutes.patch("/orders/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const existing = await getOrderById(c.env.DB, id);
  if (!existing) return c.json({ error: "Zakaz topilmadi" }, 404);

  const body = await c.req.json<Record<string, unknown>>();
  const nextStatus: OrderStatus = VALID_STATUSES.includes(body.status as OrderStatus)
    ? (body.status as OrderStatus)
    : existing.status;

  const hasLom = body.has_lom !== undefined ? Boolean(body.has_lom) : existing.has_lom;
  const lomWeightG = body.lom_weight_g !== undefined ? Number(body.lom_weight_g) : existing.lom_weight_g;

  if (body.customer_name !== undefined || body.customer_phone !== undefined) {
    const nextCustName =
      body.customer_name !== undefined ? String(body.customer_name).trim() : existing.customer_name;
    const rawCustPhone =
      body.customer_phone !== undefined ? String(body.customer_phone).trim() : existing.customer_phone;
    const nextDigits = normalizePhoneDigits(rawCustPhone);
    if (nextCustName.length >= 2 && nextDigits.length >= 9) {
      await c.env.DB.prepare(
        "UPDATE customers SET name = ?, phone = ?, phone_digits = ?, updated_at = datetime('now') WHERE id = ?",
      )
        .bind(nextCustName, formatPhoneDisplay(rawCustPhone), nextDigits, existing.customer_id)
        .run();
    }
  }

  const nextPriority: OrderPriority =
    body.priority === "shoshilinch" || body.priority === "oddiy" ? body.priority : existing.priority;

  await c.env.DB.prepare(
    `UPDATE orders SET
      title = ?,
      category = ?,
      metal = ?,
      proba = ?,
      ring_size = ?,
      estimated_weight_cg = ?,
      final_weight_cg = ?,
      has_lom = ?,
      lom_weight_cg = ?,
      lom_proba = ?,
      ugor_percent = ?,
      gold_price_per_g_uzs = ?,
      stone_details = ?,
      stone_price_uzs = ?,
      labor_price_uzs = ?,
      total_price_uzs = ?,
      status = ?,
      priority = ?,
      due_date = ?,
      admin_notes = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
  )
    .bind(
      body.title !== undefined ? String(body.title).trim() : existing.title,
      VALID_CATEGORIES.includes(body.category as JewelryCategory) ? body.category : existing.category,
      body.metal === "kumush" || body.metal === "oltin" ? body.metal : existing.metal,
      body.proba !== undefined ? String(body.proba).trim() : existing.proba,
      body.ring_size !== undefined ? String(body.ring_size).trim() : existing.ring_size,
      toCentigrams(body.estimated_weight_g !== undefined ? Number(body.estimated_weight_g) : existing.estimated_weight_g),
      toCentigrams(body.final_weight_g !== undefined ? Number(body.final_weight_g) : existing.final_weight_g),
      hasLom ? 1 : 0,
      hasLom ? toCentigrams(lomWeightG) : 0,
      body.lom_proba !== undefined ? String(body.lom_proba).trim() : existing.lom_proba,
      body.ugor_percent !== undefined ? Number(body.ugor_percent) : existing.ugor_percent,
      toIntUzs(body.gold_price_per_g_uzs !== undefined ? Number(body.gold_price_per_g_uzs) : existing.gold_price_per_g_uzs),
      body.stone_details !== undefined ? String(body.stone_details).trim() : existing.stone_details,
      toIntUzs(body.stone_price_uzs !== undefined ? Number(body.stone_price_uzs) : existing.stone_price_uzs),
      toIntUzs(body.labor_price_uzs !== undefined ? Number(body.labor_price_uzs) : existing.labor_price_uzs),
      toIntUzs(body.total_price_uzs !== undefined ? Number(body.total_price_uzs) : existing.total_price_uzs),
      nextStatus,
      nextPriority,
      body.due_date !== undefined ? (body.due_date ? String(body.due_date).trim() : null) : existing.due_date,
      body.admin_notes !== undefined ? String(body.admin_notes).trim() : existing.admin_notes,
      id,
    )
    .run();

  const updated = await getOrderById(c.env.DB, id);
  const shouldNotify =
    Boolean(body.notify_customer) || (nextStatus !== existing.status && nextStatus !== "kutilmoqda");

  let telegramSent = false;
  if (updated && shouldNotify) {
    telegramSent = await notifyCustomerOrderStatus(
      c.env,
      updated,
      typeof body.notify_message === "string" ? body.notify_message : undefined,
    );
  }

  const wasActive =
    existing.status === "kutilmoqda" ||
    existing.status === "tasdiqlandi" ||
    existing.status === "jarayonda";
  const nowFinished =
    nextStatus === "tayyor" || nextStatus === "topshirildi" || nextStatus === "bekor_qilindi";
  if (wasActive && nowFinished) {
    await notifyNextCustomerInQueue(c.env, id);
  }

  return c.json({ order: updated, telegram_notified: telegramSent });
});

adminRoutes.post("/orders/:id/payments", async (c) => {
  const id = Number(c.req.param("id"));
  const existing = await getOrderById(c.env.DB, id);
  if (!existing) return c.json({ error: "Zakaz topilmadi" }, 404);

  const body = await c.req.json<{
    amount_uzs?: number;
    payment_method?: PaymentMethod;
    payment_kind?: PaymentKind;
    note?: string;
  }>();

  const amount = toIntUzs(body.amount_uzs);
  if (amount <= 0) {
    return c.json({ error: "To'lov summasini to'g'ri kiriting" }, 400);
  }

  const method: PaymentMethod =
    body.payment_method === "karta" || body.payment_method === "otkazma" ? body.payment_method : "naqd";
  const kind: PaymentKind = body.payment_kind === "zakalat" ? "zakalat" : "tolov";

  await addOrderPayment(c.env.DB, {
    orderId: id,
    amountUzs: amount,
    paymentMethod: method,
    paymentKind: kind,
    note: body.note,
  });

  const updated = await getOrderById(c.env.DB, id);
  return c.json({ order: updated });
});

adminRoutes.post("/orders/:id/notify", async (c) => {
  const id = Number(c.req.param("id"));
  const order = await getOrderById(c.env.DB, id);
  if (!order) return c.json({ error: "Zakaz topilmadi" }, 404);

  const body = await c.req.json<{ message?: string }>().catch(() => ({} as { message?: string }));
  const sent = await notifyCustomerOrderStatus(c.env, order, body.message);
  return c.json({ ok: true, telegram_notified: sent });
});

adminRoutes.post("/orders/:id/deliver", async (c) => {
  const id = Number(c.req.param("id"));
  const existing = await getOrderById(c.env.DB, id);
  if (!existing) return c.json({ error: "Zakaz topilmadi" }, 404);

  const body = await c.req
    .json<{ settle_debt?: boolean; payment_method?: PaymentMethod; notify_customer?: boolean }>()
    .catch(() => ({} as { settle_debt?: boolean; payment_method?: PaymentMethod; notify_customer?: boolean }));

  if (body.settle_debt && existing.remaining_debt_uzs > 0) {
    const method: PaymentMethod =
      body.payment_method === "karta" || body.payment_method === "otkazma"
        ? body.payment_method
        : "naqd";
    await addOrderPayment(c.env.DB, {
      orderId: id,
      amountUzs: existing.remaining_debt_uzs,
      paymentMethod: method,
      paymentKind: "tolov",
      note: "Topshirishda yakuniy to'lov",
    });
  }

  await c.env.DB.prepare(
    "UPDATE orders SET status = 'topshirildi', updated_at = datetime('now') WHERE id = ?",
  )
    .bind(id)
    .run();

  const updated = await getOrderById(c.env.DB, id);
  let sent = false;
  if (updated && body.notify_customer !== false) {
    sent = await notifyCustomerOrderStatus(
      c.env,
      updated,
      "Buyumingiz topshirildi! Xaridingiz uchun rahmat.",
    );
  }
  await notifyNextCustomerInQueue(c.env, id);
  return c.json({ order: updated, telegram_notified: sent });
});

adminRoutes.post("/orders/:id/move", async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ direction?: "up" | "down" }>().catch(() => ({} as { direction?: "up" | "down" }));
  const dir = body.direction === "down" ? "down" : "up";

  const target = await c.env.DB.prepare("SELECT id, status FROM orders WHERE id = ?")
    .bind(id)
    .first<{ id: number; status: string }>();
  if (!target || !["kutilmoqda", "tasdiqlandi", "jarayonda"].includes(target.status)) {
    return c.json({ error: "Faqat faol navbatdagi zakazlarni surish mumkin" }, 400);
  }

  // Bir bosqich (ish navbati yoki yangi so'rovlar) ichida qo'shni bilan almashtiramiz
  const stageFilter =
    target.status === "kutilmoqda"
      ? "status = 'kutilmoqda'"
      : "status IN ('tasdiqlandi', 'jarayonda')";

  const { results: active } = await c.env.DB.prepare(
    `SELECT id, priority, queue_position
     FROM orders
     WHERE ${stageFilter}
     ORDER BY
       CASE priority WHEN 'shoshilinch' THEN 0 ELSE 1 END,
       queue_position ASC,
       id ASC`,
  ).all<{ id: number; priority: string; queue_position: number }>();

  const idx = active.findIndex((o) => Number(o.id) === id);
  if (idx === -1) {
    return c.json({ error: "Faqat faol navbatdagi zakazlarni surish mumkin" }, 400);
  }

  const swapIdx = dir === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= active.length) {
    return c.json({ ok: true });
  }

  const cur = active[idx];
  const neighbor = active[swapIdx];

  // Agar bir xil priority guruhida bo'lsa queue_position ni almashtiramiz
  if (cur.priority === neighbor.priority) {
    const curPos = Number(cur.queue_position) || Number(cur.id);
    const neighborPos = Number(neighbor.queue_position) || Number(neighbor.id);
    if (curPos === neighborPos) {
      await c.env.DB.prepare("UPDATE orders SET queue_position = ? WHERE id = ?")
        .bind(dir === "up" ? curPos - 1 : curPos + 1, cur.id)
        .run();
    } else {
      await c.env.DB.batch([
        c.env.DB.prepare("UPDATE orders SET queue_position = ? WHERE id = ?").bind(neighborPos, cur.id),
        c.env.DB.prepare("UPDATE orders SET queue_position = ? WHERE id = ?").bind(curPos, neighbor.id),
      ]);
    }
  }

  return c.json({ ok: true });
});

adminRoutes.post("/orders/:id/photos", async (c) => {
  const id = Number(c.req.param("id"));
  const existing = await getOrderById(c.env.DB, id);
  if (!existing) return c.json({ error: "Zakaz topilmadi" }, 404);

  const form = await c.req.formData();
  const file = form.get("photo");
  const photoTypeRaw = String(form.get("photo_type") || "tayyor");
  const photoType = photoTypeRaw === "eskiz" || photoTypeRaw === "lom" ? photoTypeRaw : "tayyor";

  if (!file || typeof file !== "object" || !("arrayBuffer" in file)) {
    return c.json({ error: "Rasm faylini tanlang" }, 400);
  }

  try {
    const saved = await saveImageToR2(c.env.BUCKET, file as File, "orders");
    await c.env.DB.prepare(
      "INSERT INTO order_photos (order_id, photo_type, image_url, r2_key) VALUES (?, ?, ?, ?)",
    )
      .bind(id, photoType, saved.url, saved.key)
      .run();
    const updated = await getOrderById(c.env.DB, id);
    return c.json({ order: updated });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Rasm saqlanmadi" }, 400);
  }
});

adminRoutes.delete("/orders/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const existing = await getOrderById(c.env.DB, id);
  if (!existing) return c.json({ error: "Zakaz topilmadi" }, 404);

  if (c.env.BUCKET) {
    const { results: photoRows } = await c.env.DB.prepare(
      "SELECT r2_key FROM order_photos WHERE order_id = ? AND r2_key != ''",
    )
      .bind(id)
      .all<{ r2_key: string }>();
    for (const row of photoRows) {
      await c.env.BUCKET.delete(row.r2_key).catch(() => undefined);
    }
  }

  await c.env.DB.prepare("DELETE FROM orders WHERE id = ?").bind(id).run();
  return c.json({ ok: true });
});

adminRoutes.delete("/orders/:id/payments/:paymentId", async (c) => {
  const id = Number(c.req.param("id"));
  const paymentId = Number(c.req.param("paymentId"));
  await c.env.DB.prepare("DELETE FROM order_payments WHERE id = ? AND order_id = ?")
    .bind(paymentId, id)
    .run();
  const updated = await getOrderById(c.env.DB, id);
  if (!updated) return c.json({ error: "Zakaz topilmadi" }, 404);
  return c.json({ order: updated });
});

adminRoutes.delete("/orders/:id/photos/:photoId", async (c) => {
  const id = Number(c.req.param("id"));
  const photoId = Number(c.req.param("photoId"));
  const row = await c.env.DB.prepare("SELECT r2_key FROM order_photos WHERE id = ? AND order_id = ?")
    .bind(photoId, id)
    .first<{ r2_key: string }>();
  if (row?.r2_key && c.env.BUCKET) {
    await c.env.BUCKET.delete(row.r2_key).catch(() => undefined);
  }
  await c.env.DB.prepare("DELETE FROM order_photos WHERE id = ? AND order_id = ?")
    .bind(photoId, id)
    .run();
  const updated = await getOrderById(c.env.DB, id);
  if (!updated) return c.json({ error: "Zakaz topilmadi" }, 404);
  return c.json({ order: updated });
});

// Mijozlar bazasi
adminRoutes.get("/customers/lookup", async (c) => {
  const phone = String(c.req.query("phone") || "").trim();
  const digits = normalizePhoneDigits(phone);
  if (digits.length < 9) {
    return c.json({ customer: null });
  }
  const customer = await c.env.DB.prepare(
    "SELECT id, name, phone, telegram_username FROM customers WHERE phone_digits = ?",
  )
    .bind(digits)
    .first<{ id: number; name: string; phone: string; telegram_username: string | null }>();
  return c.json({ customer: customer ?? null });
});

adminRoutes.get("/customers", async (c) => {
  const q = String(c.req.query("q") || "").trim();
  const params: unknown[] = [];
  let where = "";
  if (q.length > 0) {
    where = "WHERE c.name LIKE ? OR c.phone LIKE ? OR c.telegram_username LIKE ?";
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const { results } = await c.env.DB.prepare(
    `SELECT
       c.id,
       c.name,
       c.phone,
       c.telegram_chat_id,
       c.telegram_username,
       c.created_at,
       COUNT(o.id) AS order_count,
       COALESCE(SUM(CASE WHEN o.status != 'bekor_qilindi' THEN o.total_price_uzs ELSE 0 END), 0) AS total_spent_uzs,
       COALESCE((
         SELECT SUM(p.amount_uzs)
         FROM order_payments p
         JOIN orders o2 ON o2.id = p.order_id
         WHERE o2.customer_id = c.id AND o2.status != 'bekor_qilindi'
       ), 0) AS total_paid_uzs,
       MAX(o.created_at) AS last_order_at
     FROM customers c
     LEFT JOIN orders o ON o.customer_id = c.id
     ${where}
     GROUP BY c.id
     ORDER BY order_count DESC, c.id DESC
     LIMIT 200`,
  )
    .bind(...params)
    .all<Record<string, unknown>>();

  const customers = results.map((r) => {
    const totalSpent = Number(r.total_spent_uzs || 0);
    const totalPaid = Number(r.total_paid_uzs || 0);
    return {
      id: Number(r.id),
      name: String(r.name),
      phone: String(r.phone),
      telegram_connected: Boolean(r.telegram_chat_id),
      telegram_username: r.telegram_username ? String(r.telegram_username) : null,
      order_count: Number(r.order_count || 0),
      total_spent_uzs: totalSpent,
      total_paid_uzs: totalPaid,
      total_debt_uzs: Math.max(0, totalSpent - totalPaid),
      last_order_at: r.last_order_at ? String(r.last_order_at) : null,
    };
  });

  return c.json({ customers });
});

// Kassa va Moliya hisoboti
adminRoutes.get("/kassa", async (c) => {
  const summary = await c.env.DB.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN date(p.created_at) = date('now') THEN p.amount_uzs ELSE 0 END), 0) AS today_paid_uzs,
       COALESCE(SUM(CASE WHEN strftime('%Y-%m', p.created_at) = strftime('%Y-%m', 'now') THEN p.amount_uzs ELSE 0 END), 0) AS month_paid_uzs,
       COALESCE(SUM(p.amount_uzs), 0) AS total_paid_uzs,
       COALESCE(SUM(CASE WHEN p.payment_method = 'naqd' THEN p.amount_uzs ELSE 0 END), 0) AS naqd_uzs,
       COALESCE(SUM(CASE WHEN p.payment_method = 'karta' THEN p.amount_uzs ELSE 0 END), 0) AS karta_uzs,
       COALESCE(SUM(CASE WHEN p.payment_method = 'otkazma' THEN p.amount_uzs ELSE 0 END), 0) AS otkazma_uzs
     FROM order_payments p
     JOIN orders o ON o.id = p.order_id
     WHERE o.status != 'bekor_qilindi'`,
  ).first<Record<string, number>>();

  const lomRow = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(lom_weight_cg), 0) AS total_lom_cg
     FROM orders
     WHERE has_lom = 1 AND status != 'bekor_qilindi'`,
  ).first<{ total_lom_cg: number }>();

  const { results: recent } = await c.env.DB.prepare(
    `SELECT p.id, p.order_id, p.amount_uzs, p.payment_method, p.payment_kind, p.note, p.created_at,
            o.order_code, o.title AS order_title, c.name AS customer_name, c.phone AS customer_phone
     FROM order_payments p
     JOIN orders o ON o.id = p.order_id
     JOIN customers c ON c.id = o.customer_id
     ORDER BY p.id DESC
     LIMIT 30`,
  ).all<Record<string, unknown>>();

  return c.json({
    today_paid_uzs: Number(summary?.today_paid_uzs || 0),
    month_paid_uzs: Number(summary?.month_paid_uzs || 0),
    total_paid_uzs: Number(summary?.total_paid_uzs || 0),
    by_method: {
      naqd: Number(summary?.naqd_uzs || 0),
      karta: Number(summary?.karta_uzs || 0),
      otkazma: Number(summary?.otkazma_uzs || 0),
    },
    total_lom_g: fromCentigrams(Number(lomRow?.total_lom_cg || 0)),
    recent_payments: recent.map((r) => ({
      id: Number(r.id),
      order_id: Number(r.order_id),
      order_code: String(r.order_code),
      order_title: String(r.order_title),
      customer_name: String(r.customer_name),
      customer_phone: String(r.customer_phone),
      amount_uzs: Number(r.amount_uzs),
      payment_method: String(r.payment_method),
      payment_kind: String(r.payment_kind),
      note: String(r.note || ""),
      created_at: String(r.created_at),
    })),
  });
});

adminRoutes.post("/upload", async (c) => {
  const form = await c.req.formData();
  const file = form.get("file");
  if (!file || typeof file !== "object" || !("arrayBuffer" in file)) {
    return c.json({ error: "Fayl tanlanmadi" }, 400);
  }
  try {
    const saved = await saveMediaToR2(c.env.BUCKET, file as File, "gallery", { allowVideo: true });
    return c.json(saved);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Fayl yuklashda xatolik" }, 400);
  }
});

// Galereya boshqaruvi
adminRoutes.get("/gallery", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM gallery_items ORDER BY sort_order ASC, id DESC",
  ).all<Record<string, unknown>>();
  const items = await attachGalleryMedia(c.env.DB, results.map(mapGalleryRow));
  return c.json({ items });
});

type MediaInput = { media_type?: string; media_url: string; r2_key?: string };

function resolveGalleryMediaInput(body: Record<string, unknown>): MediaInput[] {
  if (Array.isArray(body.media) && body.media.length > 0) {
    return (body.media as MediaInput[]).filter(
      (m) => m && typeof m.media_url === "string" && m.media_url.trim().length > 0,
    );
  }
  const fallbackUrl = String(body.image_url || "").trim();
  return fallbackUrl ? [{ media_type: "image", media_url: fallbackUrl }] : [];
}

adminRoutes.post("/gallery", async (c) => {
  const body = await c.req.json<Record<string, unknown>>();
  const title = String(body.title || "").trim();
  const mediaList = resolveGalleryMediaInput(body);
  const coverImage =
    String(body.image_url || "").trim() ||
    mediaList.find((m) => m.media_type !== "video")?.media_url ||
    mediaList[0]?.media_url ||
    "";

  if (!title || !coverImage) {
    return c.json({ error: "Nomi va kamida bitta rasm yoki video kiriting" }, 400);
  }
  const category = VALID_CATEGORIES.includes(body.category as JewelryCategory)
    ? (body.category as JewelryCategory)
    : "uzuk";
  const metal: MetalType = body.metal === "kumush" ? "kumush" : "oltin";

  const inserted = await c.env.DB.prepare(
    `INSERT INTO gallery_items (
      title, category, metal, proba, approx_weight_cg, approx_price_uzs,
      description, image_url, is_featured, is_visible, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
  )
    .bind(
      title,
      category,
      metal,
      String(body.proba || "585").trim(),
      toCentigrams(Number(body.approx_weight_g || 0)),
      toIntUzs(Number(body.approx_price_uzs || 0)),
      String(body.description || "").trim(),
      coverImage,
      body.is_featured ? 1 : 0,
      body.is_visible === false ? 0 : 1,
      Number(body.sort_order || 0),
    )
    .first<Record<string, unknown>>();

  if (!inserted) return c.json({ error: "Saqlanmadi" }, 500);

  const itemId = Number(inserted.id);
  await replaceGalleryMedia(c.env.DB, itemId, mediaList);
  const [item] = await attachGalleryMedia(c.env.DB, [mapGalleryRow(inserted)]);
  return c.json({ item }, 201);
});

adminRoutes.patch("/gallery/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json<Record<string, unknown>>();
  const existing = await c.env.DB.prepare("SELECT * FROM gallery_items WHERE id = ?")
    .bind(id)
    .first<Record<string, unknown>>();
  if (!existing) return c.json({ error: "Galereya elementi topilmadi" }, 404);

  const hasMediaUpdate = Array.isArray(body.media);
  const mediaList = hasMediaUpdate ? resolveGalleryMediaInput(body) : [];
  const nextCover =
    body.image_url !== undefined && String(body.image_url).trim().length > 0
      ? String(body.image_url).trim()
      : hasMediaUpdate && mediaList.length > 0
        ? mediaList.find((m) => m.media_type !== "video")?.media_url || mediaList[0].media_url
        : String(existing.image_url);

  const updated = await c.env.DB.prepare(
    `UPDATE gallery_items SET
      title = ?, category = ?, metal = ?, proba = ?, approx_weight_cg = ?,
      approx_price_uzs = ?, description = ?, image_url = ?, is_featured = ?, is_visible = ?
     WHERE id = ? RETURNING *`,
  )
    .bind(
      body.title !== undefined ? String(body.title).trim() : existing.title,
      VALID_CATEGORIES.includes(body.category as JewelryCategory) ? body.category : existing.category,
      body.metal === "kumush" || body.metal === "oltin" ? body.metal : existing.metal,
      body.proba !== undefined ? String(body.proba).trim() : existing.proba,
      body.approx_weight_g !== undefined ? toCentigrams(Number(body.approx_weight_g)) : existing.approx_weight_cg,
      body.approx_price_uzs !== undefined ? toIntUzs(Number(body.approx_price_uzs)) : existing.approx_price_uzs,
      body.description !== undefined ? String(body.description).trim() : existing.description,
      nextCover,
      body.is_featured !== undefined ? (body.is_featured ? 1 : 0) : existing.is_featured,
      body.is_visible !== undefined ? (body.is_visible ? 1 : 0) : existing.is_visible,
      id,
    )
    .first<Record<string, unknown>>();

  if (!updated) return c.json({ error: "Yangilanmadi" }, 500);
  if (hasMediaUpdate) {
    await replaceGalleryMedia(c.env.DB, id, mediaList);
  }
  const [item] = await attachGalleryMedia(c.env.DB, [mapGalleryRow(updated)]);
  return c.json({ item });
});

adminRoutes.delete("/gallery/:id", async (c) => {
  const id = Number(c.req.param("id"));
  await c.env.DB.prepare("DELETE FROM gallery_items WHERE id = ?").bind(id).run();
  return c.json({ ok: true });
});

// Sozlamalar
function buildAdminSettingsResponse(settings: Record<string, string>, env: Env) {
  const copy = { ...settings };
  const botConfigured = Boolean(copy.telegram_bot_token || env.TELEGRAM_BOT_TOKEN);
  // Input ichiga soxta "••••••••" bermaymiz — brauzer autofill va xatolarining oldini oladi
  copy.telegram_bot_token = "";
  if (!copy.telegram_bot_username && env.TELEGRAM_BOT_USERNAME) {
    copy.telegram_bot_username = env.TELEGRAM_BOT_USERNAME.trim().replace(/^@/, "");
  }
  if (!copy.admin_telegram_chat_id && env.ADMIN_TELEGRAM_CHAT_ID) {
    copy.admin_telegram_chat_id = env.ADMIN_TELEGRAM_CHAT_ID.trim();
  }
  return {
    settings: copy,
    telegram_bot_configured: botConfigured,
  };
}

adminRoutes.get("/settings", async (c) => {
  const settings = await getSettingsMap(c.env.DB);
  return c.json(buildAdminSettingsResponse(settings, c.env));
});

adminRoutes.put("/settings", async (c) => {
  const body = await c.req.json<{ settings?: Record<string, string> }>();
  const incoming = { ...(body.settings || {}) };

  // Agar username maydoniga adashib token kiritilgan bo'lsa, avtomatik ajratib olamiz
  if (incoming.telegram_bot_username && incoming.telegram_bot_username.includes(":")) {
    incoming.telegram_bot_token = incoming.telegram_bot_username.trim();
    delete incoming.telegram_bot_username;
  }

  if (incoming.telegram_bot_username !== undefined) {
    incoming.telegram_bot_username = incoming.telegram_bot_username.trim().replace(/^@/, "");
  }

  const rawToken = (incoming.telegram_bot_token || "").trim();
  if (!rawToken || rawToken === "••••••••") {
    delete incoming.telegram_bot_token;
  } else {
    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${rawToken}/getMe`);
      const tgData = (await tgRes.json()) as {
        ok?: boolean;
        result?: { username?: string };
      };
      if (!tgRes.ok || !tgData.ok || !tgData.result?.username) {
        return c.json({ error: "Telegram bot tokeni noto'g'ri yoki ishlamayapti" }, 400);
      }
      incoming.telegram_bot_username = tgData.result.username;
    } catch {
      return c.json({ error: "Telegram API bilan bog'lanib bo'lmadi" }, 400);
    }
  }

  for (const [key, value] of Object.entries(incoming)) {
    await c.env.DB.prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    )
      .bind(key, String(value ?? "").trim())
      .run();
  }
  const settings = await getSettingsMap(c.env.DB);
  return c.json(buildAdminSettingsResponse(settings, c.env));
});
