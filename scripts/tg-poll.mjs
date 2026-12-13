import fs from "node:fs";
import net from "node:net";
import path from "node:path";

// WSL2 va ayrim tarmoqlarda IPv6 timeout bo'lmasligi uchun IPv4 ni ustuvor qilamiz
net.setDefaultAutoSelectFamily(false);

function loadDevVarsToken() {
  if (process.env.TELEGRAM_BOT_TOKEN) return process.env.TELEGRAM_BOT_TOKEN.trim();
  const devVarsPath = path.resolve(process.cwd(), ".dev.vars");
  if (!fs.existsSync(devVarsPath)) return "";
  const content = fs.readFileSync(devVarsPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^TELEGRAM_BOT_TOKEN=(.+)$/);
    if (m) return m[1].trim();
  }
  return "";
}

const token = loadDevVarsToken();
const targetUrl = process.env.WEBHOOK_TARGET || "http://127.0.0.1:5173/api/telegram/webhook";

if (!token) {
  console.error("TELEGRAM_BOT_TOKEN .dev.vars ichida topilmadi.");
  process.exit(1);
}

async function tgCall(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  return res.json();
}

async function main() {
  const me = await tgCall("getMe");
  if (!me.ok) {
    console.error("Bot tokeni noto'g'ri:", me);
    process.exit(1);
  }
  await tgCall("deleteWebhook", { drop_pending_updates: false });
  console.log(`Telegram bot (@${me.result.username}) lokal polling rejimida ulandi -> ${targetUrl}`);

  let offset = 0;
  while (true) {
    try {
      const updatesRes = await tgCall("getUpdates", { offset, timeout: 25 });
      if (updatesRes.ok && Array.isArray(updatesRes.result)) {
        for (const update of updatesRes.result) {
          offset = update.update_id + 1;
          try {
            const resp = await fetch(targetUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(update),
            });
            if (!resp.ok) {
              console.error("Webhook xatosi:", resp.status);
            }
          } catch (err) {
            console.error("Lokal serverga ulanib bo'lmadi:", err.message);
          }
        }
      }
    } catch (err) {
      console.error("Polling xatosi:", err.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main();
