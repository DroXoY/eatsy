import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/authStore";
import { ApiError } from "@/services/apiClient";
import { authApi } from "@/services/authApi";
import { Icon } from "@/shared/components/Icon";
import { useToastStore } from "@/shared/components/toastStore";
import type { UserRole } from "@/shared/types/api";

const ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  placeholder: string;
  hint: string;
  quickFill: string;
}> = [
  {
    role: "student",
    label: "Mahasiswa",
    placeholder: "NIM, username, atau email (mis. mhs1)",
    hint: "Contoh demo: mhs1 · mhs2 · mhs3 (sandi: password)",
    quickFill: "mhs1",
  },
  {
    role: "tenant_owner",
    label: "Tenant",
    placeholder: "Email tenant (mis. rini@tenant.com)",
    hint: "Contoh demo: rini@tenant.com · djo@tenant.com · sari@tenant.com",
    quickFill: "rini@tenant.com",
  },
  {
    role: "admin",
    label: "Admin",
    placeholder: "Email admin (mis. admin@eatsy.id)",
    hint: "Contoh demo: admin@eatsy.id (sandi: password)",
    quickFill: "admin@eatsy.id",
  },
];

const SHOW_DEMO_HINTS =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_HINTS === "true";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((state) => state.setSession);
  const pushToast = useToastStore((state) => state.push);

  const [selectedRole, setSelectedRole] = useState<UserRole>("student");
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeConfig =
    ROLE_OPTIONS.find((item) => item.role === selectedRole) ?? ROLE_OPTIONS[0];

  const rawRedirectTo = (location.state as { from?: string } | null)?.from;
  const studentRedirectTo =
    rawRedirectTo &&
    rawRedirectTo !== "/profile" &&
    rawRedirectTo !== "/login" &&
    rawRedirectTo !== "/register" &&
    !rawRedirectTo.startsWith("/tenant") &&
    !rawRedirectTo.startsWith("/admin")
      ? rawRedirectTo
      : "/canteen";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const session = await authApi.login({
        identity: identity.trim(),
        password,
        role: selectedRole,
      });
      setSession(session.token, session.user);
      pushToast(`Selamat datang, ${session.user.name}!`, "success");

      if (session.user.role === "tenant_owner") {
        navigate("/tenant", { replace: true });
      } else if (session.user.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate(studentRedirectTo, { replace: true });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Gagal masuk. Periksa koneksi server dan coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-espresso p-5">
      <div className="login-glow absolute inset-0" />
      <div className="login-dots absolute inset-0 opacity-35" />

      <section className="relative z-10 w-full max-w-[390px]">
        <div className="relative w-full rounded-[26px] border border-white/10 bg-white p-6 shadow-[0_24px_70px_rgba(0,0,0,0.24)]">
          <div className="mb-5 flex items-center justify-center gap-2.5">
            <img
              alt="Logo EatSy"
              className="h-10 w-10 rounded-[13px] object-cover shadow-sm"
              src="/assets/eatsy-logo.jpeg"
            />
            <span className="text-[23px] font-extrabold tracking-[-0.05em] text-espresso">
              Eat<span className="text-chili-hover">Sy</span>
            </span>
          </div>

          <p className="text-center text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
            Selamat datang
          </p>
          <h1 className="mt-1.5 text-center text-[28px] font-extrabold tracking-[-0.05em] text-espresso">
            Masuk ke EatSy
          </h1>
          <p className="mt-2 text-center text-xs font-medium leading-5 text-ink-muted">
            Pilih jenis akun untuk melanjutkan ke EatSy.
          </p>

          <div className="mt-5 grid grid-cols-3 rounded-2xl bg-cream-soft p-1.5">
            {ROLE_OPTIONS.map((option) => (
              <button
                className={`min-h-11 rounded-xl px-2 text-xs font-extrabold transition ${
                  selectedRole === option.role
                    ? "bg-white text-espresso shadow-sm"
                    : "text-ink-muted hover:text-espresso"
                }`}
                key={option.role}
                onClick={() => {
                  setSelectedRole(option.role);
                  setErrorMessage(null);
                }}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>

          {errorMessage && (
            <div
              aria-live="polite"
              className="mt-4 flex items-start gap-2 rounded-2xl border border-danger/20 bg-status-received-bg p-3 text-xs font-bold text-danger"
              role="alert"
            >
              <Icon className="mt-0.5 shrink-0" name="warning" size={16} />
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">
                {selectedRole === "student" ? "Akun mahasiswa" : "Email akun"}
              </span>
              <input
                autoComplete="username"
                className="mt-2 h-12 w-full rounded-2xl border border-espresso/14 bg-cream-input px-4 text-sm font-bold text-espresso outline-none transition placeholder:font-medium placeholder:text-ink-subtle focus:border-espresso"
                onChange={(event) => setIdentity(event.target.value)}
                placeholder={activeConfig.placeholder}
                required
                type="text"
                value={identity}
              />
              {SHOW_DEMO_HINTS && (
                <span className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-ink-muted">
                  <span>{activeConfig.hint}</span>
                  <button
                    className="shrink-0 font-extrabold text-chili hover:underline"
                    onClick={() => {
                      setIdentity(activeConfig.quickFill);
                      setPassword("password");
                    }}
                    type="button"
                  >
                    Isi demo
                  </button>
                </span>
              )}
            </label>

            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">Kata sandi</span>
              <input
                autoComplete="current-password"
                className="mt-2 h-12 w-full rounded-2xl border border-espresso/14 bg-cream-input px-4 text-sm font-bold text-espresso outline-none transition placeholder:font-medium placeholder:text-ink-subtle focus:border-espresso"
                minLength={6}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan kata sandi"
                required
                type="password"
                value={password}
              />
            </label>

            <button
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-espresso py-3.5 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-espresso-hover disabled:cursor-not-allowed disabled:bg-[#cbb6ad] disabled:hover:translate-y-0"
              disabled={submitting}
              type="submit"
            >
              {submitting ? "Memproses..." : "Masuk sekarang"}
              <Icon name="chevron" size={17} />
            </button>
          </form>

          <div className="mt-5 space-y-2 text-center text-xs font-semibold text-ink-muted">
            {selectedRole === "student" && (
              <p>
                Belum punya akun mahasiswa?{" "}
                <Link className="font-extrabold text-espresso hover:underline" to="/register">
                  Daftar sekarang
                </Link>
              </p>
            )}
            <p>
              <Link className="font-extrabold text-chili hover:underline" to="/canteen">
                Lihat katalog tanpa masuk →
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
