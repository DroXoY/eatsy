import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import { formatOperatingHours } from "@/shared/utils/format";
import {
  generateScheduleSlots,
  validateManualScheduleTime,
} from "@/shared/utils/schedule";

interface PickupScheduleSheetProps {
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  minLeadMinutes: number;
  selectedIso: string | null;
  onClose: () => void;
  onSelect: (iso: string) => void;
}

export function PickupScheduleSheet({
  isOpen,
  openTime,
  closeTime,
  minLeadMinutes,
  selectedIso,
  onClose,
  onSelect,
}: PickupScheduleSheetProps) {
  const slots = useMemo(
    () => generateScheduleSlots(openTime, closeTime, minLeadMinutes),
    [openTime, closeTime, minLeadMinutes],
  );

  const [manualTime, setManualTime] = useState<string>(() => {
    if (selectedIso) {
      const d = new Date(selectedIso);
      if (!Number.isNaN(d.getTime())) {
        return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      }
    }
    return slots[0]?.timeValue ?? openTime.slice(0, 5);
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    if (selectedIso) {
      const d = new Date(selectedIso);
      if (!Number.isNaN(d.getTime())) {
        setManualTime(
          `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
        );
      }
    } else if (slots[0]) {
      setManualTime(slots[0].timeValue);
    }
  }, [isOpen, selectedIso, slots]);

  if (!isOpen) return null;

  const handleApplyManual = () => {
    const validation = validateManualScheduleTime(
      manualTime,
      openTime,
      closeTime,
      minLeadMinutes,
    );
    if (!validation.valid) {
      setErrorMessage(validation.message);
      return;
    }
    setErrorMessage(null);
    onSelect(validation.iso);
    onClose();
  };

  return (
    <ModalOverlay
      isOpen={isOpen}
      labelledBy="schedule-sheet-title"
      onClose={onClose}
      panelClassName="max-w-[430px]"
    >
      <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-chili">
              Pre-Order dari kelas
            </p>
            <h2
              className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-espresso"
              id="schedule-sheet-title"
            >
              Pilih jam pengambilan
            </h2>
            <p className="mt-1 text-xs font-medium text-ink-muted">
              Khusus hari ini · jam operasional {formatOperatingHours(openTime, closeTime)} WIB ·
              jeda persiapan min. {minLeadMinutes} menit.
            </p>
          </div>
          <button
            aria-label="Tutup pilihan jadwal"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream-soft text-espresso transition hover:bg-honey-soft"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="mt-5">
          <p className="text-xs font-extrabold text-espresso">Preset jam populer hari ini</p>
          {slots.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-status-received-bg p-3 text-xs font-semibold text-danger">
              Tidak ada slot Pre-Order tersisa untuk hari ini (jam operasional{" "}
              {formatOperatingHours(openTime, closeTime)} WIB sudah berakhir atau terlalu dekat
              dengan jam tutup).
            </p>
          ) : (
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {slots.map((slot) => {
                const isSelected = selectedIso === slot.iso;
                return (
                  <button
                    className={`min-h-11 rounded-2xl border px-2 py-2 text-xs font-extrabold tabular-nums transition ${
                      isSelected
                        ? "border-espresso bg-espresso text-white"
                        : "border-espresso/12 bg-cream-input text-espresso hover:border-espresso/40"
                    }`}
                    key={slot.iso}
                    onClick={() => {
                      onSelect(slot.iso);
                      onClose();
                    }}
                    type="button"
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-5 border-t border-espresso/10 pt-4">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-espresso" htmlFor="manual-pickup-time">
              Atau masukkan jam manual (Hari ini)
            </label>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <input
              className="h-12 flex-1 rounded-2xl border border-espresso/15 bg-cream-input px-4 text-base font-extrabold tabular-nums text-espresso outline-none focus:border-espresso"
              id="manual-pickup-time"
              max={closeTime.slice(0, 5)}
              min={openTime.slice(0, 5)}
              onChange={(event) => {
                setManualTime(event.target.value);
                setErrorMessage(null);
              }}
              type="time"
              value={manualTime}
            />
            <button
              className="min-h-12 rounded-full bg-espresso px-5 text-xs font-extrabold text-white transition hover:bg-espresso-hover"
              onClick={handleApplyManual}
              type="button"
            >
              Terapkan
            </button>
          </div>

          {errorMessage && (
            <p className="mt-2 text-xs font-bold text-danger" role="alert">
              {errorMessage}
            </p>
          )}
        </div>
    </ModalOverlay>
  );
}
