import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/authStore";
import { ApiError } from "@/services/apiClient";
import { authApi } from "@/services/authApi";
import { BackButton } from "@/shared/components/BackButton";
import { Icon } from "@/shared/components/Icon";
import { useToastStore } from "@/shared/components/toastStore";

const ROLE_LABELS = {
  student: "Mahasiswa",
  tenant_owner: "Pemilik tenant",
  admin: "Admin pengelola kantin",
} as const;

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);
  const pushToast = useToastStore((state) => state.push);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  if (!user) return null;

  const backTarget =
    user.role === "tenant_owner"
      ? "/tenant"
      : user.role === "admin"
        ? "/admin"
        : "/canteen";

  const handlePasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      pushToast("Konfirmasi kata sandi baru tidak cocok.", "error");
      return;
    }

    setSavingPassword(true);
    try {
      await authApi.updatePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordForm(false);
      pushToast("Kata sandi berhasil diperbarui.", "success");
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : "Gagal memperbarui kata sandi.";
      pushToast(message, "error");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authApi.logout();
    } catch {
      // Tetap bersihkan sesi lokal meskipun token sudah kedaluwarsa.
    } finally {
      setLoggingOut(false);
      navigate("/login", { replace: true, state: null });
      clearSession();
      pushToast("Kamu telah keluar dari akun.", "info");
    }
  };

  const accountRows: Array<[string, string]> = [
    ["Jenis akun", ROLE_LABELS[user.role]],
    ["Email", user.email],
    ...(user.nim ? ([["NIM", user.nim]] as Array<[string, string]>) : []),
    ...(user.username ? ([["Username", user.username]] as Array<[string, string]>) : []),
    [
      user.role === "tenant_owner" ? "Stan dikelola" : "Lokasi kantin",
      user.tenant ? user.tenant.name : "Kantin Universitas Dinamika",
    ],
  ];

  return (
    <main className="px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
      <BackButton label="Kembali" onClick={() => navigate(backTarget)} />

      <section className="mt-4 overflow-hidden rounded-[30px] border border-espresso/8 bg-white shadow-[0_18px_60px_rgba(75,33,24,0.07)]">
        <div className="relative bg-honey p-6">
          <div className="relative flex items-center gap-4">
            <span className="grid h-18 w-18 shrink-0 place-items-center rounded-[22px] bg-espresso text-white shadow-lg">
              <Icon name={user.role === "tenant_owner" ? "store" : "user"} size={34} />
            </span>
            <div className="min-w-0">
              <span className="inline-flex rounded-full bg-white/65 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-espresso">
                {ROLE_LABELS[user.role]}
              </span>
              <h1 className="mt-2 truncate text-2xl font-extrabold tracking-[-0.04em] text-espresso">
                {user.name}
              </h1>
              <p className="mt-0.5 truncate text-xs font-semibold text-ink-warm">
                {user.tenant
                  ? `${user.tenant.name} · ${user.tenant.specialty || "Stan kantin"}`
                  : "Universitas Dinamika"}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-[1fr_280px]">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-[0.13em] text-chili">
              Informasi akun
            </p>
            <div className="mt-3 overflow-hidden rounded-2xl border border-espresso/8">
              {accountRows.map(([label, value], index) => (
                <div
                  className={`flex flex-col justify-between gap-0.5 p-4 sm:flex-row sm:items-center ${
                    index > 0 ? "border-t border-espresso/8" : ""
                  }`}
                  key={label}
                >
                  <p className="text-xs font-bold text-ink-muted">{label}</p>
                  <p className="text-sm font-extrabold text-espresso">{value}</p>
                </div>
              ))}
            </div>

            <button
              className="mt-4 min-h-11 w-full rounded-2xl border border-espresso/14 bg-cream px-4 py-3 text-sm font-extrabold text-ink-secondary transition hover:border-espresso/30 hover:text-espresso"
              onClick={() => setShowPasswordForm((prev) => !prev)}
              type="button"
            >
              {showPasswordForm ? "Tutup form ubah kata sandi" : "Ubah kata sandi"}
            </button>

            {showPasswordForm && (
              <form
                className="mt-4 space-y-3 rounded-2xl border border-espresso/10 bg-cream-input p-4"
                onSubmit={handlePasswordChange}
              >
                <label className="block">
                  <span className="text-xs font-extrabold text-ink-secondary">
                    Kata sandi saat ini
                  </span>
                  <input
                    className="mt-1.5 h-11 w-full rounded-xl border border-espresso/14 bg-white px-3.5 text-sm font-bold outline-none focus:border-espresso"
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    type="password"
                    value={currentPassword}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-extrabold text-ink-secondary">
                    Kata sandi baru
                  </span>
                  <input
                    className="mt-1.5 h-11 w-full rounded-xl border border-espresso/14 bg-white px-3.5 text-sm font-bold outline-none focus:border-espresso"
                    minLength={6}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    type="password"
                    value={newPassword}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-extrabold text-ink-secondary">
                    Konfirmasi kata sandi baru
                  </span>
                  <input
                    className="mt-1.5 h-11 w-full rounded-xl border border-espresso/14 bg-white px-3.5 text-sm font-bold outline-none focus:border-espresso"
                    minLength={6}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    type="password"
                    value={confirmPassword}
                  />
                </label>
                <button
                  className="min-h-11 w-full rounded-full bg-espresso py-2.5 text-sm font-extrabold text-white transition hover:bg-espresso-hover disabled:bg-[#cbb6ad]"
                  disabled={savingPassword}
                  type="submit"
                >
                  {savingPassword ? "Menyimpan..." : "Simpan kata sandi"}
                </button>
              </form>
            )}
          </div>

          <aside className="h-fit rounded-[24px] bg-espresso p-5 text-white">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-honey">
              <Icon name="logout" size={20} />
            </span>
            <h2 className="mt-4 text-lg font-extrabold">Keluar dari akun?</h2>
            <p className="mt-1.5 text-xs font-medium leading-5 text-white/65">
              Token sesi akan dicabut dan kamu perlu masuk kembali untuk mengakses panel akunmu.
            </p>
            <button
              className="mt-5 min-h-11 w-full rounded-full bg-chili py-3 text-sm font-extrabold text-white transition hover:bg-chili-hover disabled:opacity-60"
              disabled={loggingOut}
              onClick={handleLogout}
              type="button"
            >
              {loggingOut ? "Keluar..." : "Keluar"}
            </button>
          </aside>
        </div>
      </section>
    </main>
  );
}
