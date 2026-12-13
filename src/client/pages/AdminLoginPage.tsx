import { useState, type FormEvent } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { api } from "../api";

interface AdminLoginPageProps {
  onSuccess: (isDefaultPassword: boolean) => void;
}

export function AdminLoginPage({ onSuccess }: AdminLoginPageProps) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.adminLogin(password);
      onSuccess(res.is_default_password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kirishda xatolik");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <div className="luxury-card w-full rounded-3xl p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#E5D2AA] bg-[#FAF4E6] text-[#A97922]">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <h1 className="font-serif-display mt-4 text-center text-3xl font-bold text-[#221D17]">
          Zargar Admin Paneli
        </h1>
        <p className="mt-1.5 text-center text-sm text-[#6E6254]">
          Zakazlar, hisob-kitob va galereyani boshqarish uchun parolni kiriting.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#4D4337]">
              Admin paroli
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#9B8B77]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#DFD2B8] bg-[#FAF7F2] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#B8862D]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="gold-gradient-btn w-full rounded-full py-3 text-sm font-semibold disabled:opacity-60"
          >
            {loading ? "Tekshirilmoqda..." : "Kirish"}
          </button>
        </form>
      </div>
    </div>
  );
}
