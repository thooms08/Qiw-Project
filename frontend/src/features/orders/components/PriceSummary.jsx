import { formatRupiah } from "../../../lib/format";

const UNIT_LABELS = { minute: "menit", hour: "jam", day: "hari" };

export default function PriceSummary({
  service,
  unit,
  duration,
  paymentMethod,
  quote,
  className = "",
}) {
  if (!service || !duration) return null;

  const rateMap = {
    minute: service.price.per_minute,
    hour: service.price.per_hour,
    day: service.price.per_day,
  };
  const rate = quote?.rate ?? rateMap[unit] ?? service.price.per_hour;
  const total = quote?.total ?? Math.ceil(rate * duration);
  const dp =
    quote?.dp_amount ??
    (paymentMethod === "xendit" ? Math.floor(total * 0.4) : 0);
  const remaining = quote?.remaining_amount ?? total - dp;

  return (
    <div className={`rounded-2xl bg-surface p-4 ${className}`}>
      <p className="mb-3 text-sm font-bold text-ink-900">Rincian biaya</p>
      <div className="flex flex-col gap-1.5 text-sm">
        <Row
          label="Tarif"
          value={`${formatRupiah(rate)} / ${UNIT_LABELS[unit]}`}
        />
        <Row
          label="Durasi awal dari Mitra"
          value={`${duration} ${UNIT_LABELS[unit]}`}
        />
        <div className="my-1 border-t border-line" />
        <Row label="Total" value={formatRupiah(total)} bold />
        {paymentMethod === "xendit" && (
          <>
            <Row label="DP sekarang (40%)" value={formatRupiah(dp)} />
            <Row
              label="Sisa bayar tunai ke Mitra"
              value={formatRupiah(remaining)}
              highlight
            />
          </>
        )}
        {paymentMethod === "cash" && (
          <p className="mt-1 rounded-btn bg-link-light px-3 py-2 text-xs font-semibold text-link-dark">
            Bayar lunas tunai ke Mitra setelah pekerjaan selesai
          </p>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, bold, highlight }) {
  return (
    <div
      className={`flex items-center justify-between gap-4 ${highlight ? "rounded-btn bg-accent-light px-2 py-1" : ""}`}
    >
      <span className="text-ink-500">{label}</span>
      <span
        className={`tabular-nums ${bold ? "text-base font-bold text-ink-900" : "font-semibold text-ink-900"} ${highlight ? "text-accent-dark" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}
