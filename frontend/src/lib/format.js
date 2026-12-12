/**
 * Util format angka, mata uang, jarak, dan satuan tarif.
 */

export function formatRupiah(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'Rp 0';
  }
  return `Rp ${Number(value).toLocaleString('id-ID')}`;
}

export function formatCompactRupiah(value) {
  const n = Number(value);
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (n >= 1_000) return `Rp ${(n / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return formatRupiah(n);
}

export function formatDistance(km) {
  if (km === null || km === undefined) return null;
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toLocaleString('id-ID', { maximumFractionDigits: 1 })} km`;
}

/** Label satuan tarif. */
export const UNIT_LABELS = {
  minute: 'menit',
  hour: 'jam',
  day: 'hari',
};

/** Faktor konversi satuan ke menit (konsisten dengan backend). */
export const UNIT_MINUTES = {
  minute: 1,
  hour: 60,
  day: 1440,
};

export function formatDuration(value, unit) {
  const label = UNIT_LABELS[unit] ?? 'jam';
  return `${value} ${label}`;
}

/**
 * Format timestamp ISO menjadi waktu Asia/Jakarta (WIB).
 */
export function formatWibDateTime(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatted} WIB`;
}

export function formatWibDate(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
