export interface ScheduleSlotOption {
  label: string;
  timeValue: string; // HH:mm
  iso: string;
}

function parseTimeToMinutes(hhmm: string): number {
  const [hStr = "08", mStr = "00"] = hhmm.trim().split(":");
  const hours = Number.parseInt(hStr, 10);
  const minutes = Number.parseInt(mStr, 10);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return 8 * 60;
  return hours * 60 + minutes;
}

function formatMinutesToHhmm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Membangun string ISO lokal (+HH:MM) untuk tanggal tertentu pada jam HH:mm.
 */
export function buildLocalIsoForDateAndTime(baseDate: Date, hhmm: string): string {
  const [hStr = "10", mStr = "00"] = hhmm.trim().split(":");
  const hours = Number.parseInt(hStr, 10);
  const minutes = Number.parseInt(mStr, 10);

  const target = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    Number.isNaN(hours) ? 10 : hours,
    Number.isNaN(minutes) ? 0 : minutes,
    0,
    0,
  );

  const tzOffsetMin = -target.getTimezoneOffset();
  const sign = tzOffsetMin >= 0 ? "+" : "-";
  const absOffset = Math.abs(tzOffsetMin);
  const offH = String(Math.floor(absOffset / 60)).padStart(2, "0");
  const offM = String(absOffset % 60).padStart(2, "0");

  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, "0");
  const dd = String(target.getDate()).padStart(2, "0");
  const hh = String(target.getHours()).padStart(2, "0");
  const min = String(target.getMinutes()).padStart(2, "0");

  return `${yyyy}-${mm}-${dd}T${hh}:${min}:00${sign}${offH}:${offM}`;
}

/**
 * Menghasilkan daftar preset slot waktu Pre-Order khusus hari ini (kelipatan 15/30 menit)
 * sesuai jam buka & minimal jeda persiapan.
 */
export function generateScheduleSlots(
  openTime: string,
  closeTime: string,
  minLeadMinutes: number,
  now: Date = new Date(),
): ScheduleSlotOption[] {
  const openMin = parseTimeToMinutes(openTime);
  const closeMin = parseTimeToMinutes(closeTime);
  if (openMin >= closeMin) return [];

  const earliestDate = new Date(now.getTime() + Math.max(1, minLeadMinutes) * 60_000);
  const isSameDayAsNow =
    earliestDate.getFullYear() === now.getFullYear() &&
    earliestDate.getMonth() === now.getMonth() &&
    earliestDate.getDate() === now.getDate();

  if (!isSameDayAsNow) return [];

  const earliestMinToday = earliestDate.getHours() * 60 + earliestDate.getMinutes();
  if (earliestMinToday > closeMin) return [];

  const startMinRaw = Math.max(openMin, earliestMinToday);
  const roundedStartMin = Math.ceil(startMinRaw / 15) * 15;
  if (roundedStartMin > closeMin) return [];

  const slots: ScheduleSlotOption[] = [];
  const step = closeMin - roundedStartMin > 180 ? 30 : 15;

  for (let m = roundedStartMin; m <= closeMin; m += step) {
    const timeValue = formatMinutesToHhmm(m);
    slots.push({
      label: timeValue,
      timeValue,
      iso: buildLocalIsoForDateAndTime(now, timeValue),
    });
    if (slots.length >= 10) break;
  }

  return slots;
}

/**
 * Validasi input jam manual Pre-Order hari ini di sisi klien (disinkronkan dengan aturan backend).
 */
export function validateManualScheduleTime(
  hhmm: string,
  openTime: string,
  closeTime: string,
  minLeadMinutes: number,
  now: Date = new Date(),
): { valid: true; iso: string } | { valid: false; message: string } {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) {
    return { valid: false, message: "Format jam tidak valid. Gunakan format HH:MM." };
  }

  const chosenMin = parseTimeToMinutes(hhmm);
  const openMin = parseTimeToMinutes(openTime);
  const closeMin = parseTimeToMinutes(closeTime);

  if (chosenMin < openMin || chosenMin > closeMin) {
    return {
      valid: false,
      message: `Jam pengambilan harus di antara ${openTime.slice(0, 5)}–${closeTime.slice(0, 5)} WIB.`,
    };
  }

  const iso = buildLocalIsoForDateAndTime(now, hhmm);
  const chosenMs = Date.parse(iso);
  const earliestMs = now.getTime() + Math.max(1, minLeadMinutes) * 60_000;

  if (chosenMs < earliestMs) {
    const earliestDate = new Date(earliestMs);
    const minStr = `${String(earliestDate.getHours()).padStart(2, "0")}:${String(
      earliestDate.getMinutes(),
    ).padStart(2, "0")}`;
    return {
      valid: false,
      message: `Jadwal pengambilan hari ini minimal ${minLeadMinutes} menit dari sekarang (paling cepat ${minStr} WIB).`,
    };
  }

  return { valid: true, iso };
}

export function formatCommissionPercent(bps: number): string {
  const safe = Number.isFinite(bps) ? Math.max(0, Math.round(bps)) : 0;
  const pct = safe / 100;
  return `${pct.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
}
