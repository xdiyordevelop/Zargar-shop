import { describe, expect, it } from "vitest";
import {
  calculateLomSummary,
  formatPhoneDisplay,
  fromCentigrams,
  normalizePhoneDigits,
  toCentigrams,
} from "../src/worker/db";
import { app } from "../src/worker/index";

describe("Zargarlik hisob-kitob va yordamchi funksiyalar", () => {
  it("grammni santigrammga aniq o'tkazadi", () => {
    expect(toCentigrams(5.45)).toBe(545);
    expect(fromCentigrams(545)).toBe(5.45);
    expect(fromCentigrams(toCentigrams(0.1) + toCentigrams(0.2))).toBe(0.3);
  });

  it("O'zbekiston telefon raqamlarini bir xil formatga keltiradi", () => {
    expect(normalizePhoneDigits("+998 (90) 123-45-67")).toBe("998901234567");
    expect(normalizePhoneDigits("90 123 45 67")).toBe("998901234567");
    expect(formatPhoneDisplay("901234567")).toBe("+998 90 123 45 67");
  });

  it("lom va ugor foizini to'g'ri hisoblaydi (qo'shimcha oltin kerak bo'lganda)", () => {
    const res = calculateLomSummary({
      targetWeightG: 12,
      hasLom: true,
      lomWeightG: 10,
      ugorPercent: 8,
      goldPricePerGUzs: 1_000_000,
      stonePriceUzs: 500_000,
      laborPriceUzs: 1_200_000,
    });

    expect(res.netLomG).toBe(9.2);
    expect(res.extraGoldG).toBe(2.8);
    expect(res.surplusGoldG).toBe(0);
    expect(res.goldCostUzs).toBe(2_800_000);
    expect(res.suggestedTotalUzs).toBe(4_500_000);
  });

  it("lom ortib qolganda ortiqcha qismini chiqaradi", () => {
    const res = calculateLomSummary({
      targetWeightG: 7.5,
      hasLom: true,
      lomWeightG: 10,
      ugorPercent: 10,
      goldPricePerGUzs: 950_000,
      stonePriceUzs: 0,
      laborPriceUzs: 800_000,
    });

    expect(res.netLomG).toBe(9);
    expect(res.extraGoldG).toBe(0);
    expect(res.surplusGoldG).toBe(1.5);
    expect(res.goldCostUzs).toBe(0);
    expect(res.suggestedTotalUzs).toBe(800_000);
  });
});

describe("API xavfsizlik va asosiy yo'llar", () => {
  const mockEnv = {
    DEV_MODE: "true",
    ADMIN_PASSWORD: "test-secret-password",
    SESSION_SECRET: "0123456789abcdef0123456789abcdef",
  };

  it("/api/health ishlaydi", async () => {
    const res = await app.request("/api/health", {}, mockEnv as never);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean };
    expect(body.ok).toBe(true);
  });

  it("avtorizatsiyasiz /api/admin/orders, /kassa va /customers 401 qaytaradi", async () => {
    const [ordersRes, kassaRes, customersRes] = await Promise.all([
      app.request("/api/admin/orders", {}, mockEnv as never),
      app.request("/api/admin/kassa", {}, mockEnv as never),
      app.request("/api/admin/customers", {}, mockEnv as never),
    ]);
    expect(ordersRes.status).toBe(401);
    expect(kassaRes.status).toBe(401);
    expect(customersRes.status).toBe(401);
  });

  it("noto'g'ri admin paroli 401 qaytaradi", async () => {
    const res = await app.request(
      "/api/admin/login",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "wrong" }),
      },
      mockEnv as never,
    );
    expect(res.status).toBe(401);
  });

  it("to'g'ri admin paroli bilan login cookie beradi va sessiyani tasdiqlaydi", async () => {
    const loginRes = await app.request(
      "/api/admin/login",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "test-secret-password" }),
      },
      mockEnv as never,
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie");
    expect(setCookie).toContain("zargar_admin_session=");

    const sessionRes = await app.request(
      "/api/admin/session",
      {
        headers: { Cookie: setCookie!.split(";")[0] },
      },
      mockEnv as never,
    );
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as { authenticated: boolean };
    expect(sessionBody.authenticated).toBe(true);
  });
});
