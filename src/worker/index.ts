import { Hono } from "hono";
import type { Env } from "./types";
import { publicRoutes } from "./routes/public";
import { adminRoutes } from "./routes/admin";
import { sendDailyRemindersToAdmin } from "./telegram";

export const app = new Hono<{ Bindings: Env }>();

app.route("/api", publicRoutes);
app.route("/api/admin", adminRoutes);

app.onError((err, c) => {
  console.error("Worker error:", err);
  return c.json({ error: "Ichki server xatosi yuz berdi" }, 500);
});

app.all("*", async (c) => {
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text("Not found", 404);
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(sendDailyRemindersToAdmin(env));
  },
};
