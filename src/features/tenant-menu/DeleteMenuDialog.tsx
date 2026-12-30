import { ModalOverlay } from "@/shared/components/ModalOverlay";
import type { MenuItem } from "@/shared/types/api";

export function DeleteMenuDialog({
  menu,
  deleting,
  onClose,
  onConfirm,
}: {
  menu: MenuItem | null;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalOverlay
      centeredOnMobile
      closeOnBackdrop={!deleting}
      isOpen={Boolean(menu)}
      labelledBy="delete-menu-title"
      onClose={onClose}
      panelClassName="max-w-sm"
    >
      <h2 className="text-lg font-extrabold" id="delete-menu-title">
        Hapus menu ini?
      </h2>
      <p className="mt-2 text-sm leading-6 text-ink-secondary">
        <strong>{menu?.name}</strong> akan disembunyikan permanen dari katalog dan keranjang.
        Riwayat pesanan sebelumnya tetap aman tersimpan.
      </p>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          className="min-h-11 rounded-xl bg-cream-soft text-sm font-extrabold text-espresso"
          disabled={deleting}
          onClick={onClose}
          type="button"
        >
          Batal
        </button>
        <button
          className="min-h-11 rounded-xl bg-danger text-sm font-extrabold text-white disabled:opacity-60"
          disabled={deleting}
          onClick={onConfirm}
          type="button"
        >
          {deleting ? "Menghapus..." : "Hapus menu"}
        </button>
      </div>
    </ModalOverlay>
  );
}
