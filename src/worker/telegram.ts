import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  type Env,
  type JewelryCategory,
  type OrderRecord,
  type OrderStatus,
} from "./types";
import {
  generateOrderCode,
  generateTrackToken,
  getFirstWorkshopOrderId,
  getNextQueuePosition,
  getOrderByCode,
  getOrderById,
  getSettingsMap,
  upsertCustomer,
} from "./db";

async function resolveTelegramConfig(env: Env): Promise<{
  token: string | undefined;
  adminChatId: string | undefined;
  workshopName: string;
}> {
  const settings = await getSettingsMap(env.DB);
  return {
    token: env.TELEGRAM_BOT_TOKEN || settings.telegram_bot_token || undefined,
    adminChatId: env.ADMIN_TELEGRAM_CHAT_ID || settings.admin_telegram_chat_id || undefined,
    workshopName: settings.workshop_name || env.APP_NAME || "Zargarlik Ustaxonasi",
  };
}

interface TgUser {
  id: number;
  first_name?: string;
  username?: string;
}

interface TgPhotoSize {
  file_id: string;
  file_size?: number;
}

interface TgMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: TgUser;
  text?: string;
  caption?: string;
  photo?: TgPhotoSize[];
  contact?: { phone_number: string; first_name?: string };
}

interface TgCallbackQuery {
  id: string;
  from: TgUser;
  message?: TgMessage;
  data?: string;
}

export interface TgUpdate {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallbackQuery;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatUzs(amount: number): string {
  return `${Math.round(amount).toLocaleString("ru-RU").replace(/,/g, " ")} so'm`;
}

export async function callTelegramApi(
  token: string | undefined,
  method: string,
  body: Record<string, unknown>,
): Promise<boolean> {
  if (!token) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function notifyAdminNewOrder(env: Env, order: OrderRecord): Promise<void> {
  const { token, adminChatId } = await resolveTelegramConfig(env);
  if (!token || !adminChatId) return;

  const sourceLabel =
    order.source === "web" ? "🌐 Sayt orqali" : order.source === "bot" ? "🤖 Telegram bot" : "🛠 Admin";

  const lines = [
    `<b>✨ Yangi zakaz keldi: ${escapeHtml(order.order_code)}</b>`,
    `Manba: ${sourceLabel}`,
    order.queue_rank
      ? `Navbat: <b>#${order.queue_rank}</b> (${order.priority === "shoshilinch" ? "⚡ Shoshilinch" : "Oddiy"})`
      : "",
    `Buyum: <b>${escapeHtml(order.title)}</b> (${CATEGORY_LABELS[order.category]})`,
    `Metall: ${order.metal === "oltin" ? "Oltin" : "Kumush"} • ${escapeHtml(order.proba)} proba`,
    order.ring_size ? `O'lcham: ${escapeHtml(order.ring_size)}` : "",
    order.estimated_weight_g > 0 ? `Taxminiy og'irlik: ${order.estimated_weight_g.toFixed(2)} g` : "",
    order.has_lom ? `Lom: ${order.lom_weight_g.toFixed(2)} g (${escapeHtml(order.lom_proba)} proba)` : "",
    `Mijoz: <b>${escapeHtml(order.customer_name)}</b>`,
    `Telefon: <code>${escapeHtml(order.customer_phone)}</code>`,
    order.customer_notes ? `Izoh: ${escapeHtml(order.customer_notes)}` : "",
    env.PUBLIC_SITE_URL ? `\n🔗 <a href="${env.PUBLIC_SITE_URL}/admin">Admin panelda ochish</a>` : "",
  ].filter(Boolean);

  await callTelegramApi(token, "sendMessage", {
    chat_id: adminChatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    disable_web_page_preview: true,
  });
}

export async function notifyCustomerOrderStatus(
  env: Env,
  order: OrderRecord,
  customMessage?: string,
): Promise<boolean> {
  const { token } = await resolveTelegramConfig(env);
  if (!token || !order.customer_telegram_chat_id) return false;

  const statusEmoji: Record<OrderStatus, string> = {
    kutilmoqda: "⏳",
    tasdiqlandi: "✅",
    jarayonda: "🔨",
    tayyor: "💎",
    topshirildi: "🤝",
    bekor_qilindi: "❌",
  };

  const lines = [
    `${statusEmoji[order.status]} <b>Zakaz holati yangilandi: ${escapeHtml(order.order_code)}</b>`,
    `Buyum: <b>${escapeHtml(order.title)}</b>`,
    `Holati: <b>${STATUS_LABELS[order.status]}</b>`,
    order.queue_rank ? `Navbatdagi o'rningiz: <b>#${order.queue_rank}</b>` : "",
    order.final_weight_g > 0 ? `Yakuniy og'irlik: ${order.final_weight_g.toFixed(2)} g` : "",
    order.total_price_uzs > 0 ? `Umumiy summa: ${formatUzs(order.total_price_uzs)}` : "",
    order.paid_amount_uzs > 0 ? `To'langan (zakalat): ${formatUzs(order.paid_amount_uzs)}` : "",
    order.remaining_debt_uzs > 0 ? `Qolgan to'lov: <b>${formatUzs(order.remaining_debt_uzs)}</b>` : "",
    order.due_date ? `Topshirish sanasi: ${escapeHtml(order.due_date)}` : "",
    customMessage ? `\n💬 Zargardan xabar: ${escapeHtml(customMessage)}` : "",
    order.status === "tayyor"
      ? "\n✨ Buyumingiz tayyor bo'ldi! Ustaxonamizdan olib ketishingiz mumkin."
      : "",
  ].filter(Boolean);

  const captionText = lines.join("\n");
  const readyPhoto = order.photos.find((p) => p.photo_type === "tayyor") ?? order.photos[0];
  if (
    order.status === "tayyor" &&
    readyPhoto &&
    env.PUBLIC_SITE_URL &&
    readyPhoto.image_url.startsWith("/")
  ) {
    const fullUrl = `${env.PUBLIC_SITE_URL.replace(/\/$/, "")}${readyPhoto.image_url}`;
    const photoOk = await callTelegramApi(token, "sendPhoto", {
      chat_id: order.customer_telegram_chat_id,
      photo: fullUrl,
      caption: captionText,
      parse_mode: "HTML",
    });
    if (photoOk) return true;
  }

  return callTelegramApi(token, "sendMessage", {
    chat_id: order.customer_telegram_chat_id,
    text: captionText,
    parse_mode: "HTML",
  });
}

export async function notifyNextCustomerInQueue(
  env: Env,
  completedOrderId: number,
): Promise<boolean> {
  const { token } = await resolveTelegramConfig(env);
  if (!token) return false;

  const firstId = await getFirstWorkshopOrderId(env.DB);
  if (!firstId || firstId === completedOrderId) return false;

  const nextOrder = await getOrderById(env.DB, firstId);
  if (!nextOrder || !nextOrder.customer_telegram_chat_id) return false;

  return callTelegramApi(token, "sendMessage", {
    chat_id: nextOrder.customer_telegram_chat_id,
    text: `🔔 <b>Navbatingiz yetib keldi!</b>\n\nZakazingiz: <b>${escapeHtml(nextOrder.order_code)}</b> — ${escapeHtml(nextOrder.title)}\nHozir ustaxonada <b>#1 navbatda</b> ishlanmoqda.`,
    parse_mode: "HTML",
  });
}

export async function sendDailyRemindersToAdmin(env: Env): Promise<number> {
  const { token, adminChatId } = await resolveTelegramConfig(env);
  if (!token || !adminChatId) return 0;

  const { results } = await env.DB.prepare(
    `SELECT o.order_code, o.title, o.due_date, o.status, c.name AS customer_name, c.phone AS customer_phone
     FROM orders o
     JOIN customers c ON c.id = o.customer_id
     WHERE o.status IN ('tasdiqlandi', 'jarayonda', 'tayyor')
       AND o.due_date IS NOT NULL
       AND date(o.due_date) <= date('now', '+2 days')
     ORDER BY o.due_date ASC
     LIMIT 25`,
  ).all<{
    order_code: string;
    title: string;
    due_date: string;
    status: OrderStatus;
    customer_name: string;
    customer_phone: string;
  }>();

  // Kunlik ping bazani doimiy aktiv ushlab turadi; muddati yaqin zakazlar bo'lsa eslatma yuboradi.
  if (results.length === 0) return 0;

  const lines = [
    "<b>📅 Muddati yaqinlashgan yoki kechikayotgan zakazlar:</b>",
    "",
    ...results.map(
      (r) =>
        `• <b>${escapeHtml(r.order_code)}</b> — ${escapeHtml(r.title)} (${STATUS_LABELS[r.status]})\n  Mijoz: ${escapeHtml(r.customer_name)} (${escapeHtml(r.customer_phone)}) | Muddat: <b>${escapeHtml(r.due_date)}</b>`,
    ),
  ];

  await callTelegramApi(token, "sendMessage", {
    chat_id: adminChatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
  });

  return results.length;
}

const MAIN_MENU_KEYBOARD = {
  inline_keyboard: [
    [{ text: "💍 Yangi zakaz berish", callback_data: "new_order" }],
    [
      { text: "📋 Mening zakazlarim", callback_data: "my_orders" },
      { text: "🔍 Kod orqali tekshirish", callback_data: "track_order" },
    ],
  ],
};

const CATEGORY_KEYBOARD = {
  inline_keyboard: [
    [
      { text: "💍 Uzuk", callback_data: "cat:uzuk" },
      { text: "✨ Zirak", callback_data: "cat:zirak" },
    ],
    [
      { text: "⛓ Zanjir", callback_data: "cat:zanjir" },
      { text: "📿 Bilaguzuk", callback_data: "cat:bilaguzuk" },
    ],
    [
      { text: "🔸 Kulon", callback_data: "cat:kulon" },
      { text: "👑 To'plam", callback_data: "cat:toplam" },
    ],
    [{ text: "❌ Bekor qilish", callback_data: "cancel_flow" }],
  ],
};

interface BotDraft {
  category?: JewelryCategory;
  title?: string;
  notes?: string;
  customer_name?: string;
}

async function setBotSession(db: D1Database, chatId: string, step: string, draft: BotDraft): Promise<void> {
  await db
    .prepare(
      `INSERT INTO bot_sessions (chat_id, step, draft_json, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(chat_id) DO UPDATE SET step = excluded.step, draft_json = excluded.draft_json, updated_at = datetime('now')`,
    )
    .bind(chatId, step, JSON.stringify(draft))
    .run();
}

async function getBotSession(db: D1Database, chatId: string): Promise<{ step: string; draft: BotDraft }> {
  const row = await db
    .prepare("SELECT step, draft_json FROM bot_sessions WHERE chat_id = ?")
    .bind(chatId)
    .first<{ step: string; draft_json: string }>();

  if (!row) return { step: "idle", draft: {} };
  try {
    return { step: row.step, draft: JSON.parse(row.draft_json) as BotDraft };
  } catch {
    return { step: "idle", draft: {} };
  }
}

export async function handleTelegramUpdate(env: Env, update: TgUpdate): Promise<void> {
  const { token, workshopName } = await resolveTelegramConfig(env);
  if (!token) return;

  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = String(cq.message?.chat.id ?? cq.from.id);
    const data = cq.data ?? "";
    await callTelegramApi(token, "answerCallbackQuery", { callback_query_id: cq.id });

    if (data === "new_order") {
      await setBotSession(env.DB, chatId, "choose_category", {
        customer_name: cq.from.first_name || "Mijoz",
      });
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text: "Qaysi turdagi taqinchoq yasattirmoqchisiz? Tanlang:",
        reply_markup: CATEGORY_KEYBOARD,
      });
      return;
    }

    if (data === "my_orders") {
      const { results } = await env.DB.prepare(
        `SELECT o.order_code, o.title, o.status, o.total_price_uzs, o.due_date,
                COALESCE((SELECT SUM(p.amount_uzs) FROM order_payments p WHERE p.order_id = o.id), 0) AS paid_amount_uzs
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE c.telegram_chat_id = ?
         ORDER BY o.id DESC
         LIMIT 10`,
      )
        .bind(chatId)
        .all<{
          order_code: string;
          title: string;
          status: OrderStatus;
          total_price_uzs: number;
          due_date: string | null;
          paid_amount_uzs: number;
        }>();

      if (results.length === 0) {
        await callTelegramApi(token, "sendMessage", {
          chat_id: chatId,
          text: "Sizda hozircha Telegramingizga ulangan zakazlar yo'q.\n\nAgar saytdan zakaz bergan bo'lsangiz, tasdiqlash ekranidagi \"Telegram botda ulash\" tugmasini bosing yoki \"Kod orqali tekshirish\"dan foydalaning.",
          reply_markup: MAIN_MENU_KEYBOARD,
        });
        return;
      }

      const lines = [
        "<b>📋 Sizning zakazlaringiz:</b>",
        "",
        ...results.map((r) => {
          const debt = Math.max(0, Number(r.total_price_uzs || 0) - Number(r.paid_amount_uzs || 0));
          return `• <b>${escapeHtml(r.order_code)}</b> — ${escapeHtml(r.title)}\n  Holati: <b>${STATUS_LABELS[r.status]}</b>${r.total_price_uzs > 0 ? ` | Summa: ${formatUzs(r.total_price_uzs)}` : ""}${debt > 0 ? ` | Qoldiq: ${formatUzs(debt)}` : ""}${r.due_date ? ` | Muddat: ${escapeHtml(r.due_date)}` : ""}`;
        }),
      ];

      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        reply_markup: MAIN_MENU_KEYBOARD,
      });
      return;
    }

    if (data === "track_order") {
      await setBotSession(env.DB, chatId, "await_track_code", {});
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text: "Zakaz kodingizni yuboring (masalan: <code>Z-1001</code>):",
        parse_mode: "HTML",
      });
      return;
    }

    if (data === "cancel_flow") {
      await setBotSession(env.DB, chatId, "idle", {});
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text: "Jarayon bekor qilindi. Quyidagi menyudan foydalanishingiz mumkin:",
        reply_markup: MAIN_MENU_KEYBOARD,
      });
      return;
    }

    if (data.startsWith("cat:")) {
      const cat = data.slice(4) as JewelryCategory;
      if (cat in CATEGORY_LABELS) {
        const session = await getBotSession(env.DB, chatId);
        await setBotSession(env.DB, chatId, "enter_details", {
          ...session.draft,
          category: cat,
        });
        await callTelegramApi(token, "sendMessage", {
          chat_id: chatId,
          text: `Tanlandi: <b>${CATEGORY_LABELS[cat]}</b>.\n\nEndi buyurtma haqida qisqacha yozing (masalan: 585 oltin, 17 razmer, ustida mayda toshlari bilan):`,
          parse_mode: "HTML",
        });
      }
      return;
    }
    return;
  }

  const msg = update.message;
  if (!msg) return;
  const chatId = String(msg.chat.id);
  const text = (msg.text || msg.caption || "").trim();

  if (text === "/myid") {
    await callTelegramApi(token, "sendMessage", {
      chat_id: chatId,
      text: `Sizning Telegram Chat ID raqamingiz:\n<code>${escapeHtml(chatId)}</code>\n\nBuni Admin panel → Sozlamalar → <b>Admin Telegram Chat ID</b> maydoniga kiritsangiz, saytdan kelgan yangi zakazlar sizga darhol yuboriladi.`,
      parse_mode: "HTML",
    });
    return;
  }

  // Deep link: /start link_Z-1001_<token>
  if (text.startsWith("/start")) {
    const arg = text.split(/\s+/)[1] || "";
    if (arg.startsWith("link_")) {
      const parts = arg.slice(5).split("_");
      const code = parts[0];
      const trackToken = parts[1];
      if (code && trackToken) {
        const order = await getOrderByCode(env.DB, code);
        if (order && order.track_token === trackToken) {
          await env.DB.prepare(
            "UPDATE customers SET telegram_chat_id = ?, telegram_username = ?, updated_at = datetime('now') WHERE id = ?",
          )
            .bind(chatId, msg.from?.username ?? null, order.customer_id)
            .run();

          await callTelegramApi(token, "sendMessage", {
            chat_id: chatId,
            text: `✅ <b>${escapeHtml(order.order_code)}</b> raqamli zakazingiz Telegramingizga muvaffaqiyatli ulandi!\n\nBuyum: <b>${escapeHtml(order.title)}</b>\nHolati: <b>${STATUS_LABELS[order.status]}</b>\n\nZakaz holati o'zgarganda sizga shu yerda xabar yuboramiz.`,
            parse_mode: "HTML",
            reply_markup: MAIN_MENU_KEYBOARD,
          });
          return;
        }
      }
    }

    await setBotSession(env.DB, chatId, "idle", {});
    const siteHint = env.PUBLIC_SITE_URL
      ? `\n\n🌐 Galereya va to'liq katalog: ${env.PUBLIC_SITE_URL}`
      : "";
    await callTelegramApi(token, "sendMessage", {
      chat_id: chatId,
      text: `Assalomu alaykum! <b>${escapeHtml(workshopName)}</b> botiga xush kelibsiz.${siteHint}\n\nQuyidagi tugmalardan birini tanlang:`,
      parse_mode: "HTML",
      reply_markup: MAIN_MENU_KEYBOARD,
    });
    return;
  }

  const session = await getBotSession(env.DB, chatId);

  if (session.step === "await_track_code") {
    const order = await getOrderByCode(env.DB, text);
    await setBotSession(env.DB, chatId, "idle", {});
    if (!order) {
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text: "Bunday zakaz kodi topilmadi. Kodni tekshirib qayta urinib ko'ring (masalan: Z-1001).",
        reply_markup: MAIN_MENU_KEYBOARD,
      });
      return;
    }
    if (order.customer_telegram_chat_id !== chatId) {
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text: `Zakaz topildi: <b>${escapeHtml(order.order_code)}</b>\nHolati: <b>${STATUS_LABELS[order.status]}</b>\n\nBatafsil ma'lumot va narxlarni ko'rish uchun saytdagi "Zakazni tekshirish" bo'limidan telefon raqamingiz bilan kiring.`,
        parse_mode: "HTML",
        reply_markup: MAIN_MENU_KEYBOARD,
      });
      return;
    }
    await callTelegramApi(token, "sendMessage", {
      chat_id: chatId,
      text: `📦 <b>${escapeHtml(order.order_code)}</b> — ${escapeHtml(order.title)}\nHolati: <b>${STATUS_LABELS[order.status]}</b>\nUmumiy summa: ${order.total_price_uzs > 0 ? formatUzs(order.total_price_uzs) : "Kelishilmoqda"}\nTo'langan: ${formatUzs(order.paid_amount_uzs)}`,
      parse_mode: "HTML",
      reply_markup: MAIN_MENU_KEYBOARD,
    });
    return;
  }

  if (session.step === "enter_details") {
    const details = text || "Rasm/tavsif yuborildi";
    await setBotSession(env.DB, chatId, "enter_phone", {
      ...session.draft,
      notes: details,
      title: `${CATEGORY_LABELS[session.draft.category ?? "boshqa"]} buyurtmasi`,
    });
    await callTelegramApi(token, "sendMessage", {
      chat_id: chatId,
      text: "Rahmat! Endi bog'lanish uchun telefon raqamingizni yuboring (masalan: +998 90 123 45 67):",
      reply_markup: {
        keyboard: [[{ text: "📱 Telefon raqamni ulashish", request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true,
      },
    });
    return;
  }

  if (session.step === "enter_phone") {
    const rawPhone = msg.contact?.phone_number || text;
    const digits = rawPhone.replace(/\D/g, "");
    if (digits.length < 9) {
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text: "Iltimos, to'g'ri telefon raqam kiriting (kamida 9 ta raqam, masalan: +998 90 123 45 67):",
      });
      return;
    }

    const customerName = msg.contact?.first_name || msg.from?.first_name || session.draft.customer_name || "Mijoz";
    const customerId = await upsertCustomer(env.DB, {
      name: customerName,
      phone: rawPhone,
      telegramChatId: chatId,
      telegramUsername: msg.from?.username ?? null,
    });

    const orderCode = await generateOrderCode(env.DB);
    const trackToken = generateTrackToken();
    const queuePos = await getNextQueuePosition(env.DB);
    const category = session.draft.category ?? "boshqa";
    const title = session.draft.title || `${CATEGORY_LABELS[category]} buyurtmasi`;

    const inserted = await env.DB.prepare(
      `INSERT INTO orders (
        order_code, track_token, customer_id, source, category, title, metal, proba, customer_notes, status, priority, queue_position
      ) VALUES (?, ?, ?, 'bot', ?, ?, 'oltin', '585', ?, 'kutilmoqda', 'oddiy', ?) RETURNING id`,
    )
      .bind(orderCode, trackToken, customerId, category, title, session.draft.notes ?? "", queuePos)
      .first<{ id: number }>();

    await setBotSession(env.DB, chatId, "idle", {});

    let queueRankText = "";
    if (inserted) {
      const order = await getOrderById(env.DB, inserted.id);
      if (order) {
        if (order.queue_rank) {
          queueRankText = `\nNavbatdagi o'rningiz: <b>#${order.queue_rank}</b>`;
        }
        await notifyAdminNewOrder(env, order);
      }
    }

    await callTelegramApi(token, "sendMessage", {
      chat_id: chatId,
      text: `✅ Zakazingiz qabul qilindi!\n\nZakaz kodi: <b>${orderCode}</b>\nHolati: <b>Kutilmoqda</b>${queueRankText}\n\nTez orada ustamiz siz bilan bog'lanib, batafsil kelishib oladi.`,
      parse_mode: "HTML",
      reply_markup: { remove_keyboard: true },
    });
    await callTelegramApi(token, "sendMessage", {
      chat_id: chatId,
      text: "Yana nima xizmat?",
      reply_markup: MAIN_MENU_KEYBOARD,
    });
    return;
  }

  await callTelegramApi(token, "sendMessage", {
    chat_id: chatId,
    text: "Buyurtma berish yoki zakaz holatini tekshirish uchun quyidagi tugmalardan foydalaning:",
    reply_markup: MAIN_MENU_KEYBOARD,
  });
}
