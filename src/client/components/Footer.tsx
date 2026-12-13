import { MapPin, Phone, Send } from "lucide-react";
import type { PublicInfo } from "../api";

export function Footer({ info }: { info: PublicInfo | null }) {
  const botUrl = info?.telegram_bot_username
    ? `https://t.me/${info.telegram_bot_username.replace(/^@/, "")}`
    : null;

  return (
    <footer className="mt-12 border-t border-[#EAE0CD] bg-[#F5EFE4] sm:mt-20">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-3 sm:gap-8 sm:px-6 sm:py-12">
        <div>
          <h3 className="font-serif-display text-2xl font-bold text-[#221D17]">
            {info?.workshop_name || "Zargarlik Ustaxonasi"}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#6E6254]">
            Har bir buyurtma mijoz didi, o&apos;lchami va istagiga mos ravishda yuqori aniqlik va mehr
            bilan tayyorlanadi.
          </p>
        </div>

        <div className="space-y-2.5 text-sm text-[#4D4337]">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A7228]">Aloqa</p>
          {info?.workshop_phone && (
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#B8862D]" />
              <span>{info.workshop_phone}</span>
            </p>
          )}
          {info?.workshop_address && (
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#B8862D]" />
              <span>{info.workshop_address}</span>
            </p>
          )}
          {botUrl && (
            <a
              href={botUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 font-medium text-[#9A7228] hover:underline"
            >
              <Send className="h-4 w-4" />
              <span>Telegram bot orqali yozish</span>
            </a>
          )}
        </div>

        <div className="space-y-2 text-sm text-[#4D4337]">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A7228]">
            Xizmatlarimiz
          </p>
          <ul className="space-y-1 text-[#6E6254]">
            <li>• Individual buyurtma va 3D eskiz</li>
            <li>• Mijozning lom tillasidan yasash</li>
            <li>• 585 / 750 oltin va 925 kumush</li>
            <li>• Telegram orqali holat kuzatuvi</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[#E6DAC4] py-4 text-center text-xs text-[#837565]">
        © {new Date().getFullYear()} {info?.workshop_name || "Zargarlik Ustaxonasi"}. Barcha huquqlar
        himoyalangan.
      </div>
    </footer>
  );
}
