export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  if (safe < 0) {
    return `-Rp${Math.abs(safe).toLocaleString("id-ID")}`;
  }
  return `Rp${safe.toLocaleString("id-ID")}`;
}

export function formatPrepTime(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  const upper = safe + 3;
  return `${safe}–${upper} mnt`;
}

export function formatStockLabel(stock: number, unit: string): string {
  if (stock <= 0) {
    return "Stok habis";
  }
  if (stock <= 5) {
    return `Hampir habis · sisa ${stock} ${unit}`;
  }
  return `Sisa ${stock} ${unit}`;
}

export function formatOperatingHours(openTime: string, closeTime: string): string {
  const open = openTime.slice(0, 5).replace(":", ".");
  const close = closeTime.slice(0, 5).replace(":", ".");
  return `${open}–${close}`;
}
