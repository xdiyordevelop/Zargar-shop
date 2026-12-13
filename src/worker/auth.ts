import type { Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Env } from "./types";

const COOKIE_NAME = "zargar_admin_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 kun

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

export function getAdminPassword(env: Env): { password: string; isDefault: boolean } {
  if (env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.trim().length > 0) {
    return { password: env.ADMIN_PASSWORD.trim(), isDefault: false };
  }
  if (env.DEV_MODE === "true") {
    return { password: "zargar123", isDefault: true };
  }
  throw new Error("ADMIN_PASSWORD maxfiy kaliti sozlanmagan");
}

function getSessionSecret(env: Env): string {
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim().length >= 16) {
    return env.SESSION_SECRET.trim();
  }
  const { password } = getAdminPassword(env);
  return `zargarlik-hmac-${password}-secret-v1`;
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return toHex(sig);
}

export async function verifyAdminPassword(env: Env, candidate: string): Promise<boolean> {
  const { password } = getAdminPassword(env);
  return timingSafeEqual(candidate, password);
}

export async function createSessionCookie(c: Context<{ Bindings: Env }>): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const nonce = crypto.randomUUID().slice(0, 8);
  const payload = `admin.${exp}.${nonce}`;
  const sig = await signPayload(payload, getSessionSecret(c.env));
  const token = `${payload}.${sig}`;
  const isHttps = c.req.url.startsWith("https://");

  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_SEC,
  });
}

export function clearSessionCookie(c: Context<{ Bindings: Env }>): void {
  deleteCookie(c, COOKIE_NAME, { path: "/" });
}

export async function isAuthenticatedAdmin(c: Context<{ Bindings: Env }>): Promise<boolean> {
  const token = getCookie(c, COOKIE_NAME);
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 4) return false;

  const [role, expStr, nonce, sig] = parts;
  if (role !== "admin") return false;

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }

  try {
    const expected = await signPayload(`${role}.${expStr}.${nonce}`, getSessionSecret(c.env));
    return timingSafeEqual(sig, expected);
  } catch {
    return false;
  }
}
