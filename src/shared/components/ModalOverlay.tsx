import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "@/shared/hooks/useBodyScrollLock";

interface ModalOverlayProps {
  isOpen: boolean;
  labelledBy: string;
  onClose?: () => void;
  closeOnBackdrop?: boolean;
  centeredOnMobile?: boolean;
  panelClassName?: string;
  children: ReactNode;
}

/**
 * Portal modal / bottom-sheet terpadu:
 * - Selalu tampil di atas header & bottom navigation (`z-[80]` via document.body portal).
 * - Mengunci scroll halaman belakang secara menyeluruh (mobile & desktop).
 * - Panel internal mendukung scroll vertikal (`max-h-[90dvh] overflow-y-auto overscroll-contain`)
 *   dengan safe-area bottom padding agar tombol aksi tidak pernah terpotong.
 */
export function ModalOverlay({
  isOpen,
  labelledBy,
  onClose,
  closeOnBackdrop = true,
  centeredOnMobile = false,
  panelClassName = "max-w-md",
  children,
}: ModalOverlayProps) {
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen || !onClose || !closeOnBackdrop) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, closeOnBackdrop]);

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      aria-labelledby={labelledBy}
      aria-modal="true"
      className={`fixed inset-0 z-[80] flex touch-none justify-center bg-espresso-deep/55 backdrop-blur-sm ${
        centeredOnMobile
          ? "items-center p-4"
          : "items-end p-0 sm:items-center sm:p-4"
      }`}
      onClick={(event) => {
        if (closeOnBackdrop && onClose && event.target === event.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
    >
      <div
        className={`max-h-[90dvh] w-full touch-pan-y overflow-y-auto overscroll-contain bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-espresso shadow-[0_24px_60px_rgba(43,18,14,0.3)] ${
          centeredOnMobile ? "rounded-[24px]" : "rounded-t-[30px] sm:rounded-[26px]"
        } ${panelClassName}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
