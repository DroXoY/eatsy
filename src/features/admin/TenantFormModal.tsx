import { useEffect, useState } from "react";
import type { CreateAdminTenantPayload, UpdateAdminTenantPayload } from "@/services/adminApi";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import type { AdminTenant } from "@/shared/types/api";

const BADGE_COLOR_PRESETS = [
  { label: "Persik Hangat", value: "#ffede6" },
  { label: "Kuning Mentega", value: "#fff0c8" },
  { label: "Hijau Limau", value: "#e8f3d2" },
  { label: "Biru Langit", value: "#e0f2fe" },
  { label: "Lavender Lembut", value: "#f3e8ff" },
] as const;

interface TenantFormModalProps {
  isOpen: boolean;
  editingTenant: AdminTenant | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onCreate: (payload: CreateAdminTenantPayload) => void;
  onUpdate: (tenantId: number, payload: UpdateAdminTenantPayload) => void;
}

export function TenantFormModal({
  isOpen,
  editingTenant,
  isSubmitting,
  errorMessage,
  onClose,
  onCreate,
  onUpdate,
}: TenantFormModalProps) {
  const isEdit = editingTenant !== null;

  // Owner fields (create only)
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerUsername, setOwnerUsername] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");

  // Tenant stall fields
  const [name, setName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [initials, setInitials] = useState("");
  const [badgeColor, setBadgeColor] = useState<string>(BADGE_COLOR_PRESETS[0].value);
  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("16:00");
  const [defaultPrepMinutes, setDefaultPrepMinutes] = useState("10");
  const [commissionPercent, setCommissionPercent] = useState("5");
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [isOpenStall, setIsOpenStall] = useState(true);
  const [isActiveStall, setIsActiveStall] = useState(true);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTenant) {
      setName(editingTenant.name);
      setSpecialty(editingTenant.specialty ?? "");
      setInitials(editingTenant.initials);
      setBadgeColor(editingTenant.badge_color || BADGE_COLOR_PRESETS[0].value);
      setOpenTime(editingTenant.open_time.slice(0, 5));
      setCloseTime(editingTenant.close_time.slice(0, 5));
      setDefaultPrepMinutes(String(editingTenant.default_prep_minutes));
      setCommissionPercent(String(editingTenant.commission_rate_bps / 100));
      setBankName(editingTenant.bank_name ?? "");
      setBankAccountNumber(editingTenant.bank_account_number ?? "");
      setBankAccountName(editingTenant.bank_account_name ?? "");
      setIsOpenStall(editingTenant.is_open);
      setIsActiveStall(editingTenant.is_active);
    } else {
      setOwnerName("");
      setOwnerEmail("");
      setOwnerUsername("");
      setOwnerPhone("");
      setOwnerPassword("");
      setName("");
      setSpecialty("");
      setInitials("");
      setBadgeColor(BADGE_COLOR_PRESETS[0].value);
      setOpenTime("08:00");
      setCloseTime("16:00");
      setDefaultPrepMinutes("10");
      setCommissionPercent("5");
      setBankName("");
      setBankAccountNumber("");
      setBankAccountName("");
      setIsOpenStall(true);
      setIsActiveStall(true);
    }
  }, [isOpen, editingTenant]);

  if (!isOpen) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsedPct = Number.parseFloat(commissionPercent.replace(",", "."));
    const commissionRateBps = Number.isNaN(parsedPct)
      ? 0
      : Math.max(0, Math.min(5000, Math.round(parsedPct * 100)));
    const parsedPrep = Math.max(1, Math.min(120, Number.parseInt(defaultPrepMinutes, 10) || 10));

    if (isEdit && editingTenant) {
      onUpdate(editingTenant.id, {
        name: name.trim(),
        specialty: specialty.trim() || null,
        initials: initials.trim().toUpperCase() || editingTenant.initials,
        badge_color: badgeColor,
        open_time: openTime,
        close_time: closeTime,
        default_prep_minutes: parsedPrep,
        commission_rate_bps: commissionRateBps,
        is_open: isOpenStall,
        is_active: isActiveStall,
        bank_name: bankName.trim() || null,
        bank_account_number: bankAccountNumber.trim() || null,
        bank_account_name: bankAccountName.trim() || null,
      });
      return;
    }

    onCreate({
      owner_name: ownerName.trim(),
      owner_email: ownerEmail.trim(),
      owner_username: ownerUsername.trim() || null,
      owner_phone: ownerPhone.trim() || null,
      owner_password: ownerPassword,
      name: name.trim(),
      specialty: specialty.trim() || null,
      initials: initials.trim().toUpperCase() || null,
      badge_color: badgeColor,
      open_time: openTime,
      close_time: closeTime,
      default_prep_minutes: parsedPrep,
      commission_rate_bps: commissionRateBps,
      is_open: isOpenStall,
      is_active: isActiveStall,
      bank_name: bankName.trim() || null,
      bank_account_number: bankAccountNumber.trim() || null,
      bank_account_name: bankAccountName.trim() || null,
    });
  };

  return (
    <ModalOverlay
      closeOnBackdrop={!isSubmitting}
      isOpen={isOpen}
      labelledBy="tenant-form-modal-title"
      onClose={onClose}
      panelClassName="max-w-2xl"
    >
      <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-chili">
              {isEdit ? "Perbarui profil stan" : "Registrasi mitra baru"}
            </p>
            <h2
              className="mt-1 text-2xl font-extrabold tracking-[-0.04em] text-espresso"
              id="tenant-form-modal-title"
            >
              {isEdit ? `Edit ${editingTenant.name}` : "Tambah Stan Tenant & Akun Pemilik"}
            </h2>
          </div>
          <button
            aria-label="Tutup form tenant"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream-soft text-espresso transition hover:bg-honey-soft"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {errorMessage && (
          <div
            className="mt-4 flex items-center gap-2 rounded-2xl border border-danger/20 bg-status-received-bg px-4 py-3 text-xs font-bold text-danger"
            role="alert"
          >
            <Icon name="warning" size={16} />
            {errorMessage}
          </div>
        )}

        <form className="mt-5 space-y-5" onSubmit={handleSubmit}>
          {!isEdit && (
            <fieldset className="space-y-3 rounded-2xl border border-espresso/10 bg-cream p-4">
              <legend className="px-2 text-xs font-extrabold uppercase tracking-[0.1em] text-espresso">
                1. Akun Pemilik Stan
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-ink-secondary">
                  Nama Pemilik *
                  <input
                    className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-semibold text-espresso outline-none focus:border-espresso"
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Contoh: Bu Wati"
                    required
                    value={ownerName}
                  />
                </label>
                <label className="block text-xs font-bold text-ink-secondary">
                  Email Login *
                  <input
                    className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-semibold text-espresso outline-none focus:border-espresso"
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="wati@tenant.com"
                    required
                    type="email"
                    value={ownerEmail}
                  />
                </label>
                <label className="block text-xs font-bold text-ink-secondary">
                  Username (Opsional)
                  <input
                    className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-semibold text-espresso outline-none focus:border-espresso"
                    onChange={(e) => setOwnerUsername(e.target.value)}
                    placeholder="wati"
                    value={ownerUsername}
                  />
                </label>
                <label className="block text-xs font-bold text-ink-secondary">
                  No. WhatsApp (Opsional)
                  <input
                    className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-semibold text-espresso outline-none focus:border-espresso"
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    value={ownerPhone}
                  />
                </label>
              </div>
              <label className="block text-xs font-bold text-ink-secondary">
                Kata Sandi Awal * (min. 6 karakter)
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-semibold text-espresso outline-none focus:border-espresso"
                  minLength={6}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  required
                  type="password"
                  value={ownerPassword}
                />
              </label>
            </fieldset>
          )}

          <fieldset className="space-y-3 rounded-2xl border border-espresso/10 bg-cream p-4">
            <legend className="px-2 text-xs font-extrabold uppercase tracking-[0.1em] text-espresso">
              {isEdit ? "Profil Stan & Operasional" : "2. Profil Stan & Operasional"}
            </legend>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-ink-secondary">
                Nama Stan *
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-semibold text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Warung Bakso Bu Wati"
                  required
                  value={name}
                />
              </label>
              <label className="block text-xs font-bold text-ink-secondary">
                Spesialisasi Menu
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-semibold text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="Bakso, soto & siomay"
                  value={specialty}
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-bold text-ink-secondary">
                Inisial (maks 4)
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-extrabold uppercase text-espresso outline-none focus:border-espresso"
                  maxLength={4}
                  onChange={(e) => setInitials(e.target.value.toUpperCase())}
                  placeholder="BW"
                  value={initials}
                />
              </label>
              <label className="block text-xs font-bold text-ink-secondary">
                Jam Buka *
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-bold tabular-nums text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setOpenTime(e.target.value)}
                  required
                  type="time"
                  value={openTime}
                />
              </label>
              <label className="block text-xs font-bold text-ink-secondary">
                Jam Tutup *
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-bold tabular-nums text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setCloseTime(e.target.value)}
                  required
                  type="time"
                  value={closeTime}
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-ink-secondary">
                Tarif Komisi Platform (%) *
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-bold tabular-nums text-espresso outline-none focus:border-espresso"
                  max={50}
                  min={0}
                  onChange={(e) => setCommissionPercent(e.target.value)}
                  required
                  step="0.25"
                  type="number"
                  value={commissionPercent}
                />
                <span className="mt-1 block text-[11px] font-medium text-ink-muted">
                  Contoh: 5 = 5% (500 bps) dipotong otomatis saat split payment.
                </span>
              </label>
              <label className="block text-xs font-bold text-ink-secondary">
                Estimasi Masak Default (menit)
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3.5 text-sm font-bold tabular-nums text-espresso outline-none focus:border-espresso"
                  max={120}
                  min={1}
                  onChange={(e) => setDefaultPrepMinutes(e.target.value)}
                  type="number"
                  value={defaultPrepMinutes}
                />
              </label>
            </div>

            <div>
              <span className="block text-xs font-bold text-ink-secondary">Warna Badge Stan</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {BADGE_COLOR_PRESETS.map((preset) => (
                  <button
                    aria-label={`Pilih warna ${preset.label}`}
                    className={`flex h-9 items-center gap-2 rounded-full border px-3 text-[11px] font-extrabold transition ${
                      badgeColor === preset.value
                        ? "border-espresso ring-2 ring-espresso/20"
                        : "border-espresso/12"
                    }`}
                    key={preset.value}
                    onClick={() => setBadgeColor(preset.value)}
                    style={{ backgroundColor: preset.value }}
                    type="button"
                  >
                    <span className="text-espresso">{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              <label className="block text-xs font-bold text-ink-secondary">
                Bank / E-Wallet
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="BCA / BRI / GoPay"
                  value={bankName}
                />
              </label>
              <label className="block text-xs font-bold text-ink-secondary">
                No. Rekening
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  placeholder="1234567890"
                  value={bankAccountNumber}
                />
              </label>
              <label className="block text-xs font-bold text-ink-secondary">
                Atas Nama Rekening
                <input
                  className="mt-1 h-11 w-full rounded-xl border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso outline-none focus:border-espresso"
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="Nama pemilik rekening"
                  value={bankAccountName}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-extrabold text-espresso">
                <input
                  checked={isActiveStall}
                  className="h-4 w-4 accent-espresso"
                  onChange={(e) => setIsActiveStall(e.target.checked)}
                  type="checkbox"
                />
                Stan aktif (tampil di katalog publik)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-extrabold text-espresso">
                <input
                  checked={isOpenStall}
                  className="h-4 w-4 accent-espresso"
                  onChange={(e) => setIsOpenStall(e.target.checked)}
                  type="checkbox"
                />
                Status buka sekarang
              </label>
            </div>
          </fieldset>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              className="min-h-11 rounded-full border border-espresso/15 bg-white px-5 text-xs font-extrabold text-ink-secondary transition hover:bg-cream-soft"
              disabled={isSubmitting}
              onClick={onClose}
              type="button"
            >
              Batal
            </button>
            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-espresso px-6 text-xs font-extrabold text-white transition hover:bg-espresso-hover disabled:opacity-60"
              disabled={isSubmitting}
              type="submit"
            >
              <Icon name="check" size={16} />
              {isSubmitting
                ? "Menyimpan..."
                : isEdit
                  ? "Simpan perubahan"
                  : "Daftarkan stan tenant"}
            </button>
          </div>
        </form>
    </ModalOverlay>
  );
}
