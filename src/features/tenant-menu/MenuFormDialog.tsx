import { useEffect, useRef, useState, type FormEvent } from "react";
import type { UpsertMenuPayload } from "@/services/tenantMenuApi";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import type { MenuCategory, MenuItem } from "@/shared/types/api";

const UNIT_OPTIONS = ["porsi", "gelas", "bungkus", "mangkuk"];

export function MenuFormDialog({
  open,
  tenantName,
  categories,
  editingMenu,
  submitting,
  onClose,
  onSubmit,
}: {
  open: boolean;
  tenantName: string;
  categories: MenuCategory[];
  editingMenu: MenuItem | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: UpsertMenuPayload) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id ?? 1);
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [unit, setUnit] = useState("porsi");
  const [prepTime, setPrepTime] = useState("10");
  const [tag, setTag] = useState("");
  const [description, setDescription] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;

    if (editingMenu) {
      setName(editingMenu.name);
      setCategoryId(editingMenu.category_id);
      setPrice(String(editingMenu.price));
      setStock(String(editingMenu.stock));
      setUnit(editingMenu.unit);
      setPrepTime(String(editingMenu.prep_time_minutes));
      setTag(editingMenu.tag ?? "");
      setDescription(editingMenu.description ?? "");
      setIsAvailable(editingMenu.is_available);
    } else {
      setName("");
      setCategoryId(categories[0]?.id ?? 1);
      setPrice("");
      setStock("10");
      setUnit("porsi");
      setPrepTime("10");
      setTag("");
      setDescription("");
      setIsAvailable(true);
    }
    setImageFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.setCustomValidity("");
    }
  }, [open, editingMenu, categories]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({
      name: name.trim(),
      category_id: categoryId,
      price: Math.max(500, Math.floor(Number(price) || 0)),
      stock: editingMenu ? undefined : Math.max(0, Math.floor(Number(stock) || 0)),
      unit,
      prep_time_minutes: Math.max(1, Math.floor(Number(prepTime) || 10)),
      tag: editingMenu ? tag.trim() : tag.trim() || undefined,
      description: editingMenu ? description.trim() : description.trim() || undefined,
      is_available: isAvailable,
      image: imageFile,
    });
  };

  return (
    <ModalOverlay
      closeOnBackdrop={!submitting}
      isOpen={open}
      labelledBy="menu-form-title"
      onClose={onClose}
      panelClassName="max-w-lg"
    >
      <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
              {tenantName}
            </p>
            <h2
              className="mt-1.5 text-2xl font-extrabold tracking-[-0.04em]"
              id="menu-form-title"
            >
              {editingMenu ? "Ubah detail menu" : "Tambah menu baru"}
            </h2>
          </div>
          <button
            aria-label="Tutup formulir menu"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream-soft text-ink-secondary"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="text-xs font-extrabold text-ink-secondary">Nama menu</span>
            <input
              className="mt-1.5 h-12 w-full rounded-2xl border border-espresso/14 bg-cream-input px-4 text-sm font-bold outline-none focus:border-espresso"
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Ayam Crispy Sambal Matah"
              required
              value={name}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">Kategori</span>
              <select
                className="mt-1.5 h-12 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold outline-none focus:border-espresso"
                onChange={(e) => setCategoryId(Number(e.target.value))}
                value={categoryId}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">Harga (IDR)</span>
              <div className="mt-1.5 flex h-12 items-center rounded-2xl border border-espresso/14 bg-cream-input px-3.5 focus-within:border-espresso">
                <span className="text-xs font-extrabold text-ink-muted">Rp</span>
                <input
                  className="min-w-0 flex-1 bg-transparent pl-2 text-sm font-bold outline-none"
                  min={500}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="15000"
                  required
                  step={500}
                  type="number"
                  value={price}
                />
              </div>
            </label>
          </div>

          <div className={`grid gap-3 ${editingMenu ? "grid-cols-2" : "grid-cols-3"}`}>
            {!editingMenu && (
              <label className="block">
                <span className="text-xs font-extrabold text-ink-secondary">Stok awal</span>
                <input
                  className="mt-1.5 h-12 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold outline-none focus:border-espresso"
                  min={0}
                  onChange={(e) => setStock(e.target.value)}
                  required
                  type="number"
                  value={stock}
                />
              </label>
            )}

            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">Satuan</span>
              <select
                className="mt-1.5 h-12 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3 text-sm font-bold outline-none focus:border-espresso"
                onChange={(e) => setUnit(e.target.value)}
                value={unit}
              >
                {UNIT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">Masak (mnt)</span>
              <input
                className="mt-1.5 h-12 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold outline-none focus:border-espresso"
                max={120}
                min={1}
                onChange={(e) => setPrepTime(e.target.value)}
                required
                type="number"
                value={prepTime}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-extrabold text-ink-secondary">Label promosi</span>
              <input
                className="mt-1.5 h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold outline-none focus:border-espresso"
                maxLength={40}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Mis. Terlaris (opsional)"
                value={tag}
              />
            </label>

            <label className="flex items-end pb-1">
              <span className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-xs font-extrabold text-espresso">
                Tampilkan di katalog
                <input
                  checked={isAvailable}
                  className="h-4 w-4 accent-espresso"
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  type="checkbox"
                />
              </span>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-extrabold text-ink-secondary">
              Deskripsi singkat (opsional)
            </span>
            <textarea
              className="mt-1.5 w-full rounded-2xl border border-espresso/14 bg-cream-input p-3.5 text-sm font-semibold outline-none focus:border-espresso"
              maxLength={300}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Catatan bahan, tingkat kepedasan, atau porsi..."
              rows={2}
              value={description}
            />
          </label>

          <div>
            <span className="block text-xs font-extrabold text-ink-secondary">
              Foto menu {editingMenu ? "(kosongkan jika tidak diganti)" : "(opsional)"}
            </span>
            <input
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              id="menu-photo-input"
              onChange={(event) => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                const valid =
                  !file ||
                  (["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
                    file.size <= 5 * 1024 * 1024);
                input.setCustomValidity(
                  valid ? "" : "Pilih foto JPG, PNG, atau WebP maksimal 5 MB.",
                );
                if (!valid) input.reportValidity();
                setImageFile(valid && file ? file : null);
              }}
              ref={fileInputRef}
              type="file"
            />
            <div className="mt-1.5 flex min-h-12 items-center gap-3 rounded-2xl border border-espresso/14 bg-cream-input px-3 py-2">
              <button
                className="min-h-9 shrink-0 rounded-xl bg-cream-soft px-3.5 text-xs font-extrabold text-espresso transition hover:bg-honey-soft"
                onClick={() => fileInputRef.current?.click()}
                type="button"
              >
                Pilih foto
              </button>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-ink-muted">
                {imageFile ? imageFile.name : "Belum ada file dipilih"}
              </span>
              {imageFile && (
                <button
                  aria-label="Hapus foto yang dipilih"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-ink-secondary hover:text-danger"
                  onClick={() => {
                    setImageFile(null);
                    if (fileInputRef.current) {
                      fileInputRef.current.value = "";
                      fileInputRef.current.setCustomValidity("");
                    }
                  }}
                  type="button"
                >
                  <Icon name="close" size={14} />
                </button>
              )}
            </div>
            <span className="mt-1 block text-[11px] font-medium text-ink-muted">
              Format JPG, PNG, atau WebP · ukuran maksimal 5 MB.
            </span>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              className="min-h-12 flex-1 rounded-full border border-espresso/14 bg-white py-3.5 text-sm font-extrabold text-ink-secondary transition hover:bg-cream"
              disabled={submitting}
              onClick={onClose}
              type="button"
            >
              Batal
            </button>
            <button
              className="min-h-12 flex-[2] rounded-full bg-espresso py-3.5 text-sm font-extrabold text-white transition hover:bg-espresso-hover disabled:bg-[#cbb6ad]"
              disabled={submitting}
              type="submit"
            >
              {submitting
                ? "Menyimpan..."
                : editingMenu
                  ? "Simpan perubahan menu"
                  : "Simpan & tampilkan menu"}
            </button>
          </div>
        </form>
    </ModalOverlay>
  );
}
