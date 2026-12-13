import type { JewelryCategory, OrderStatus, PaymentMethod } from "../../worker/types";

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

export const STATUS_COLORS: Record<OrderStatus, string> = {
  kutilmoqda: "bg-amber-50 text-amber-800 border-amber-200",
  tasdiqlandi: "bg-sky-50 text-sky-800 border-sky-200",
  jarayonda: "bg-indigo-50 text-indigo-800 border-indigo-200",
  tayyor: "bg-emerald-50 text-emerald-800 border-emerald-200",
  topshirildi: "bg-stone-100 text-stone-700 border-stone-200",
  bekor_qilindi: "bg-rose-50 text-rose-700 border-rose-200",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  naqd: "Naqd",
  karta: "Karta",
  otkazma: "O'tkazma",
};

export function formatUzs(amount: number | null | undefined): string {
  const n = Math.round(Number(amount ?? 0));
  return `${n.toLocaleString("ru-RU").replace(/,/g, " ")} so'm`;
}

export function formatWeight(grams: number | null | undefined): string {
  const n = Number(grams ?? 0);
  return `${n.toFixed(2)} g`;
}

const UZ_MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];

export function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const month = UZ_MONTHS[d.getMonth()] ?? "";
  return `${day} ${month} ${d.getFullYear()}`;
}
