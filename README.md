# Zargarlik Ustaxonasi — Zakaz, Navbat va Galereya Tizimi

Cloudflare ekotizimi (**Workers + Static Assets + D1 + R2 + Cron Triggers**) da 0$ bepul tarifda 24/7 ishlaydigan zargarlik zakaz olish, ish navbati, galereya va Telegram bot tizimi.

## Imkoniyatlar
- **Ommaviy sayt:**
  - Kategoriya bo'yicha galereya va alohida mahsulot sahifasi (`/mahsulot/:id`)
  - Galereyadan tanlab yoki o'z rasmini yuklab zakaz berish (`navbat` raqami bilan)
  - Zakaz kodi va telefon raqamning oxirgi 4 raqami orqali holat va navbatni tekshirish (`/tekshirish`)
- **Zargar Admin Paneli (`/admin`):**
  - Bosqichlarga ajratilgan zakazlar (`Yangi`, `Ish navbati`, `Tayyor`, `Arxiv`) va `⚡ Shoshilinch` / `Oddiy` navbat boshqaruvi
  - Lom + ugor (%) kalkulyatorli zakaz boshqaruvi, to'lovlar (`zakalat` / `to'lov`), kassa va mijozlar tarixi
  - Galereya (ko'plab rasm/video yuklash) va ustaxona narxlari sozlamalari
- **Telegram Bot:**
  - Saytdan zakaz tushganda zargarga xabar, mijozga holat va `#1` navbat xabarlari
  - Bot ichidan zakaz berish va zakaz holatini tekshirish
  - Har kuni ertalab muddati yaqin zakazlar bo'yicha eslatma

---

## Lokal ishga tushirish

1. Paketlarni o'rnating:
   ```bash
   npm install
   ```
2. Lokal D1 bazani migratsiya qiling:
   ```bash
   npm run db:migrate:local
   ```
3. Sayt va Telegram botni ishga tushiring:
   ```bash
   npm run dev
   npm run bot:poll
   ```

---

## Cloudflare'ga bepul (24/7) joylash

> **Oldindan tayyorlik:** Cloudflare.com saytida bepul akkaunt oching va chap menyuda **R2 Object Storage** bo'limini bir marta faollashtirib qo'ying (bepul limit ichida to'lov olinmaydi).

1. **Cloudflare akkauntga kiring:**
   ```bash
   npx wrangler login
   ```
   *(Brauzer ochiladi — **Allow** tugmasini bosing.)*

2. **Cloudflare'da D1 baza va R2 ombor yarating:**
   ```bash
   npx wrangler d1 create zargarlik_db
   npx wrangler r2 bucket create zargarlik-media
   ```
   `wrangler d1 create` buyrug'i chiqargan `database_id` (UUID) ni `wrangler.jsonc` faylidagi `"00000000-0000-0000-0000-000000000000"` o'rniga yozing.

3. **Serverdagi D1 bazaga jadvallarni o'tkazing:**
   ```bash
   npm run db:migrate:remote
   ```

4. **Maxfiy kalitlarni (`Secrets`) o'rnating:**
   ```bash
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put TELEGRAM_BOT_USERNAME
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
   npx wrangler secret put ADMIN_TELEGRAM_CHAT_ID
   npx wrangler secret put PUBLIC_SITE_URL
   ```
   - `ADMIN_PASSWORD`: admin panelga kirish uchun kuchli parol
   - `SESSION_SECRET`: kamida 20 ta tasodifiy belgi
   - `TELEGRAM_BOT_TOKEN` va `TELEGRAM_BOT_USERNAME`: `@BotFather` dan olingan token va `@` siz username
   - `TELEGRAM_WEBHOOK_SECRET`: istalgan tasodifiy kalit so'z (webhook himoyasi uchun)
   - `ADMIN_TELEGRAM_CHAT_ID`: botga `/myid` yuborganingizda qaytadigan raqam
   - `PUBLIC_SITE_URL`: deploydan keyingi sayt manzilingiz (masalan `https://zargarlik-zakaz.<subdomain>.workers.dev`)

5. **Sayt va Worker'ni serverga chiqaring:**
   ```bash
   npm run deploy
   ```

6. **Telegram botni serverga doimiy ulang (`setWebhook`, bir marta):**
   ```bash
   curl -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url":"https://<SIZNING_WORKER_URL>/api/telegram/webhook","secret_token":"<TELEGRAM_WEBHOOK_SECRET>"}'
   ```
   Shundan so'ng kompyuteringiz o'chiq bo'lganda ham sayt va Telegram bot 24/7 to'xtovsiz ishlaydi.
