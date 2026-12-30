import { useEffect, useState } from "react";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import type { MenuItem } from "@/shared/types/api";

export function StockEditorSheet({
  menu,
  saving,
  onClose,
  onSave,
}: {
  menu: MenuItem | null;
  saving: boolean;
  onClose: () => void;
  onSave: (stock: number) => void;
}) {
  const [draft, setDraft] = useState("0");

  useEffect(() => {
    if (menu) {
      setDraft(String(menu.stock));
    }
  }, [menu]);

  if (!menu) return null;

  const numericStock = Math.max(0, Math.floor(Number(draft) || 0));

  return (
    <ModalOverlay
      closeOnBackdrop={!saving}
      isOpen={Boolean(menu)}
      labelledBy="stock-editor-title"
      onClose={onClose}
      panelClassName="max-w-md"
    >
      <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
              Kelola ketersediaan
            </p>
            <h2
              className="mt-1.5 text-2xl font-extrabold tracking-[-0.04em] text-espresso"
              id="stock-editor-title"
            >
              Atur stok menu
            </h2>
            <p className="mt-1 text-sm font-medium text-ink-muted">{menu.name}</p>
          </div>
          <button
            aria-label="Tutup pengaturan stok"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream-soft text-ink-secondary"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <label className="mt-5 block">
          <span className="text-xs font-extrabold text-ink-secondary">Jumlah stok baru</span>
          <div className="mt-2 flex items-center rounded-2xl border border-espresso/14 bg-cream-input px-4 focus-within:border-espresso">
            <input
              className="h-14 min-w-0 flex-1 bg-transparent text-2xl font-black tabular-nums text-espresso outline-none"
              min={0}
              onChange={(event) => setDraft(event.target.value)}
              type="number"
              value={draft}
            />
            <span className="text-sm font-extrabold text-ink-muted">{menu.unit}</span>
          </div>
        </label>

        <div className="mt-4">
          <p className="text-xs font-extrabold text-ink-secondary">Tambah cepat</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            <button
              className="min-h-11 rounded-xl border border-danger/20 bg-status-received-bg text-xs font-extrabold text-danger"
              onClick={() => setDraft("0")}
              type="button"
            >
              Habis (0)
            </button>
            {[5, 10, 20].map((amount) => (
              <button
                className="min-h-11 rounded-xl border border-espresso/10 bg-cream-soft text-sm font-extrabold text-espresso hover:bg-honey-soft"
                key={amount}
                onClick={() => setDraft(String(numericStock + amount))}
                type="button"
              >
                +{amount}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-honey-soft p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-honey text-espresso">
            <Icon name="check" size={18} />
          </span>
          <p className="text-xs font-semibold leading-5 text-ink-warm">
            Stok akan diperbarui menjadi{" "}
            <strong>
              {numericStock} {menu.unit}
            </strong>{" "}
            dan dicatat otomatis ke riwayat stok.
          </p>
        </div>

        <button
          className="mt-5 min-h-12 w-full rounded-full bg-espresso py-3.5 text-sm font-extrabold text-white transition hover:bg-espresso-hover disabled:bg-[#cbb6ad]"
          disabled={saving}
          onClick={() => onSave(numericStock)}
          type="button"
        >
          {saving ? "Menyimpan stok..." : "Simpan stok"}
        </button>
    </ModalOverlay>
  );
}
