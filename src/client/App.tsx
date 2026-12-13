import { useCallback, useEffect, useState } from "react";
import type { GalleryItem } from "../worker/types";
import { api, type PublicInfo } from "./api";
import { Footer } from "./components/Footer";
import { Navbar, type AppRoute } from "./components/Navbar";
import { OrderModal } from "./components/OrderModal";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { HomePage } from "./pages/HomePage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { TrackOrderPage } from "./pages/TrackOrderPage";

interface RouteState {
  page: AppRoute | "product";
  productId?: number;
}

function readRouteFromPath(): RouteState {
  const path = window.location.pathname;
  if (path.startsWith("/admin")) return { page: "admin" };
  if (path.startsWith("/tekshirish") || path.startsWith("/track")) return { page: "track" };
  const productMatch = path.match(/^\/mahsulot\/(\d+)\/?$/);
  if (productMatch) {
    return { page: "product", productId: Number(productMatch[1]) };
  }
  return { page: "home" };
}

export function App() {
  const [routeState, setRouteState] = useState<RouteState>(readRouteFromPath);
  const route: AppRoute = routeState.page === "product" ? "home" : routeState.page;
  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [selectedGalleryItem, setSelectedGalleryItem] = useState<GalleryItem | null>(null);
  const [adminAuthed, setAdminAuthed] = useState<boolean | null>(null);
  const [isDefaultPassword, setIsDefaultPassword] = useState(false);

  const loadInfo = useCallback(() => {
    api
      .getPublicInfo()
      .then(setInfo)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  useEffect(() => {
    const onPopState = () => setRouteState(readRouteFromPath());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (routeState.page === "admin" && adminAuthed === null) {
      api
        .getAdminSession()
        .then((res) => {
          setAdminAuthed(res.authenticated);
          setIsDefaultPassword(Boolean(res.is_default_password));
        })
        .catch(() => setAdminAuthed(false));
    }
  }, [routeState.page, adminAuthed]);

  function navigate(next: AppRoute) {
    const path = next === "admin" ? "/admin" : next === "track" ? "/tekshirish" : "/";
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setRouteState({ page: next });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openProduct(id: number) {
    const path = `/mahsulot/${id}`;
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setRouteState({ page: "product", productId: id });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openCustomOrder() {
    setSelectedGalleryItem(null);
    setOrderModalOpen(true);
  }

  function openGalleryOrder(item: GalleryItem) {
    setSelectedGalleryItem(item);
    setOrderModalOpen(true);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#221D17]">
      <Navbar
        workshopName={info?.workshop_name || "Zargarlik Ustaxonasi"}
        route={route}
        onNavigate={navigate}
        onOpenOrder={openCustomOrder}
      />

      <main className="flex-1">
        {routeState.page === "home" && (
          <HomePage
            info={info}
            onOrderCustom={openCustomOrder}
            onOrderItem={openGalleryOrder}
            onOpenProduct={openProduct}
            onGoTrack={() => navigate("track")}
          />
        )}

        {routeState.page === "product" && routeState.productId && (
          <ProductDetailPage
            productId={routeState.productId}
            info={info}
            onBackHome={() => navigate("home")}
            onOpenProduct={openProduct}
            onOrderItem={openGalleryOrder}
          />
        )}

        {routeState.page === "track" && <TrackOrderPage />}

        {routeState.page === "admin" &&
          (adminAuthed === null ? (
            <div className="py-24 text-center text-sm text-[#6E6254]">Yuklanmoqda...</div>
          ) : adminAuthed ? (
            <AdminDashboardPage
              info={info}
              isDefaultPassword={isDefaultPassword}
              onLogout={() => setAdminAuthed(false)}
              onInfoChanged={loadInfo}
            />
          ) : (
            <AdminLoginPage
              onSuccess={(isDefault) => {
                setIsDefaultPassword(isDefault);
                setAdminAuthed(true);
              }}
            />
          ))}
      </main>

      <Footer info={info} />

      <OrderModal
        key={selectedGalleryItem?.id ?? "custom"}
        isOpen={orderModalOpen}
        selectedItem={selectedGalleryItem}
        activeQueueCount={info?.active_queue_count ?? 0}
        onClose={() => setOrderModalOpen(false)}
      />
    </div>
  );
}
