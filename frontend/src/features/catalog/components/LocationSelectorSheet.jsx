import { Check, Loader2, MapPin, Navigation } from "lucide-react";
import BottomSheet from "../../../components/ui/BottomSheet";
import { PRESET_AREAS } from "../../../hooks/useGeolocation";

/**
 * Sheet pemilih lokasi: aktifkan GPS perangkat atau pilih area layanan terdekat.
 */
export default function LocationSelectorSheet({
  open,
  onClose,
  status,
  areaLabel,
  onRequestGps,
  onSelectArea,
}) {
  const isRequesting = status === "requesting";
  const isGpsActive = status === "granted";

  return (
    <BottomSheet open={open} onClose={onClose} title="Pilih lokasi layanan">
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={async () => {
            await onRequestGps();
            onClose();
          }}
          disabled={isRequesting}
          className={[
            "flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] disabled:opacity-60",
            isGpsActive
              ? "border-link bg-link-light/80"
              : "border-link/20 bg-link-light/40 hover:border-link/40 hover:bg-link-light",
          ].join(" ")}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-link text-white shadow-sm">
            {isRequesting ? (
              <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            ) : (
              <Navigation size={18} strokeWidth={2} aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-link-dark">
              {isRequesting ? "Mendeteksi lokasi..." : "Gunakan GPS perangkat"}
            </span>
            <span className="mt-0.5 block text-xs text-ink-500">
              Hitung jarak mitra terdekat secara real-time
            </span>
          </span>
          {isGpsActive && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-[11px] font-bold text-link shadow-sm">
              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
              Aktif
            </span>
          )}
        </button>

        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-500">
            Atau pilih area populer
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PRESET_AREAS.map((area) => {
              const selected = status === "manual" && areaLabel === area.label;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => {
                    onSelectArea(area);
                    onClose();
                  }}
                  className={[
                    "group flex min-h-[60px] w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all active:scale-[0.98]",
                    selected
                      ? "border-ink-900 bg-ink-900 text-white shadow-sm"
                      : "border-line bg-surface/60 text-ink-900 hover:border-link/40 hover:bg-canvas",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                      selected
                        ? "bg-white/15 text-accent"
                        : "bg-canvas text-ink-500 group-hover:bg-link-light group-hover:text-link",
                    ].join(" ")}
                  >
                    <MapPin size={16} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">
                      {area.label}
                    </span>
                    <span
                      className={`block truncate text-[11px] ${
                        selected ? "text-white/75" : "text-ink-500"
                      }`}
                    >
                      {area.sublabel}
                    </span>
                  </span>
                  {selected && (
                    <Check
                      size={16}
                      strokeWidth={2.5}
                      className="shrink-0 text-accent"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
