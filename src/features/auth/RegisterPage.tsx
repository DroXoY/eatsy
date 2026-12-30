import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/authStore";
import { ApiError } from "@/services/apiClient";
import { authApi } from "@/services/authApi";
import { Icon } from "@/shared/components/Icon";
import { useToastStore } from "@/shared/components/toastStore";

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const pushToast = useToastStore((state) => state.push);

  const [name, setName] = useState("");
  const [nim, setNim] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (password !== passwordConfirmation) {
      setErrorMessage("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setSubmitting(true);
    try {
      const session = await authApi.register({
        name: name.trim(),
        nim: nim.trim(),
        username: username.trim() || undefined,
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
      });
      setSession(session.token, session.user);
      pushToast("Akun mahasiswa berhasil dibuat!", "success");
      navigate("/canteen", { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        const firstFieldError = error.errors
          ? Object.values(error.errors)[0]?.[0]
          : undefined;
        setErrorMessage(firstFieldError || error.message);
      } else {
        setErrorMessage("Gagal mendaftar. Coba lagi beberapa saat.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-espresso p-5">
      <div className="login-glow absolute inset-0" />
      <div className="login-dots absolute inset-0 opacity-35" />

      <section className="relative z-10 w-full max-w-[400px]">
        <div className="rounded-[26px] border border-white/10 bg-white p-6 shadow-[0_24px_70px_rgba(0,0,0,0.24)]">
          <p className="text-center text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
            Registrasi mahasiswa
          </p>
          <h1 className="mt-1.5 text-center text-[26px] font-extrabold tracking-[-0.05em] text-espresso">
            Buat akun EatSy
          </h1>
          <p className="mt-1.5 text-center text-xs font-medium text-ink-muted">
            Daftar cepat untuk memesan dari seluruh stan kantin Universitas Dinamika.
          </p>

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

          <form className="mt-5 space-y-3.5" onSubmit={handleSubmit}>
            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">Nama lengkap</span>
              <input
                className="mt-1.5 h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-4 text-sm font-bold text-espresso outline-none focus:border-espresso"
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Yani Putri"
                required
                type="text"
                value={name}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-extrabold text-ink-secondary">NIM</span>
                <input
                  className="mt-1.5 h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setNim(e.target.value)}
                  placeholder="24410100099"
                  required
                  type="text"
                  value={nim}
                />
              </label>
              <label className="block">
                <span className="text-xs font-extrabold text-ink-secondary">Username</span>
                <input
                  className="mt-1.5 h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="opsional"
                  type="text"
                  value={username}
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">Email</span>
              <input
                autoComplete="email"
                className="mt-1.5 h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-4 text-sm font-bold text-espresso outline-none focus:border-espresso"
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@dinamika.ac.id"
                required
                type="email"
                value={email}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-extrabold text-ink-secondary">Kata sandi</span>
                <input
                  autoComplete="new-password"
                  className="mt-1.5 h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold text-espresso outline-none focus:border-espresso"
                  minLength={6}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 karakter"
                  required
                  type="password"
                  value={password}
                />
              </label>
              <label className="block">
                <span className="text-xs font-extrabold text-ink-secondary">Ulangi sandi</span>
                <input
                  autoComplete="new-password"
                  className="mt-1.5 h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold text-espresso outline-none focus:border-espresso"
                  minLength={6}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  placeholder="Konfirmasi"
                  required
                  type="password"
                  value={passwordConfirmation}
                />
              </label>
            </div>

            <button
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-espresso py-3.5 text-sm font-extrabold text-white transition hover:bg-espresso-hover disabled:bg-[#cbb6ad]"
              disabled={submitting}
              type="submit"
            >
              {submitting ? "Mendaftarkan..." : "Daftar & masuk"}
              <Icon name="chevron" size={17} />
            </button>
          </form>

          <p className="mt-4 text-center text-xs font-semibold text-ink-muted">
            Sudah punya akun?{" "}
            <Link className="font-extrabold text-espresso hover:underline" to="/login">
              Masuk di sini
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
