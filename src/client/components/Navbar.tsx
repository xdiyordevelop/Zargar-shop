import { Gem, Search, ShieldCheck, Sparkles } from "lucide-react";

export type AppRoute = "home" | "track" | "admin";

interface NavbarProps {
  workshopName: string;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenOrder: () => void;
}

export function Navbar({ workshopName, route, onNavigate, onOpenOrder }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#EAE0CD] bg-[#FAF7F2]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3.5">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="flex min-w-0 items-center gap-2 text-left transition-opacity hover:opacity-85 sm:gap-2.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DFC99B] bg-gradient-to-br from-[#FFF9EC] to-[#F3E2BA] text-[#A2741C] shadow-sm sm:h-10 sm:w-10">
            <Gem className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-serif-display truncate text-lg font-bold leading-none tracking-tight text-[#221D17] sm:text-2xl">
              {workshopName}
            </p>
            <p className="mt-0.5 hidden text-[11px] font-medium uppercase tracking-[0.18em] text-[#9A7228] sm:block">
              Qo&apos;l mehnati &amp; Nafislik
            </p>
          </div>
        </button>

        <nav className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className={`hidden rounded-full px-3.5 py-2 text-sm font-medium transition-colors sm:inline-flex ${
              route === "home"
                ? "bg-[#F3ECE1] text-[#8C6419]"
                : "text-[#5C5144] hover:bg-[#F3ECE1]/60 hover:text-[#221D17]"
            }`}
          >
            Galereya
          </button>

          <button
            type="button"
            onClick={() => onNavigate("track")}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2 ${
              route === "track"
                ? "bg-[#F3ECE1] text-[#8C6419]"
                : "border border-[#E5D7BC] bg-white text-[#5C5144] hover:bg-[#F3ECE1]/60 hover:text-[#221D17] sm:border-transparent sm:bg-transparent"
            }`}
            title="Zakazni tekshirish"
          >
            <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Zakazni tekshirish</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("admin")}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-2 ${
              route === "admin"
                ? "bg-[#221D17] text-[#F5E6C4]"
                : "border border-[#E2D4B7] bg-white text-[#5C5144] hover:border-[#C59B38] hover:text-[#221D17]"
            }`}
            title="Zargar Admin Paneli"
          >
            <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden md:inline">Admin</span>
          </button>

          <button
            type="button"
            onClick={onOpenOrder}
            className="gold-gradient-btn inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Zakaz berish</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
