import { useEffect, useState } from "react";
import { Check, MapPin, Star } from "lucide-react";
import BottomSheet from "../../../components/ui/BottomSheet";

const PRICE_RANGES = [
  { label: "< Rp 50 rb /jam", min: 0, max: 50000 },
  { label: "Rp 50-150 rb /jam", min: 50000, max: 150000 },
  { label: "Rp 150-300 rb /jam", min: 150000, max: 300000 },
  { label: "> Rp 300 rb /jam", min: 300000, max: 10000000 },
];

const DISTANCES = [3, 5, 10, 25];
const RATINGS = [
  { value: 4, label: "4,0+" },
  { value: 4.5, label: "4,5+" },
];

export default function FilterSheet({
  open,
  onClose,
  onApply,
  categories = [],
  initialFilters = {},
  hasLocation,
  onRequestLocation,
}) {
  const [draft, setDraft] = useState(initialFilters);

  useEffect(() => {
    if (open) {
      Promise.resolve().then(() => setDraft(initialFilters));
    }
  }, [open]);

  const set = (key, value) =>
    setDraft((prev) => ({
      ...prev,
      [key]: prev[key] === value ? undefined : value,
    }));

  const activeCount = [
    draft.type,
    draft.distance,
    draft.priceMin !== undefined,
    draft.rating,
  ].filter(Boolean).length;

  const allTypes = categories.flatMap((c) => c.types ?? []);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Filter layanan"
      footer={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDraft({})}
            className="h-12 rounded-btn px-4 text-sm font-semibold text-ink-500 transition-colors hover:bg-surface active:scale-95"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="h-12 flex-1 rounded-btn bg-brand px-6 text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98]"
          >
            Terapkan{activeCount > 0 ? ` (${activeCount})` : ""}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <section>
          <h3 className="mb-2.5 text-sm font-bold text-ink-900">
            Jenis layanan
          </h3>
          <div className="flex flex-wrap gap-2">
            {allTypes.map((type) => (
              <Chip
                key={type.slug}
                active={draft.type === type.slug}
                onClick={() => set("type", type.slug)}
              >
                {type.name}
              </Chip>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-bold text-ink-900">
            Jarak maksimal
          </h3>
          {hasLocation ? (
            <div className="flex flex-wrap gap-2">
              {DISTANCES.map((km) => (
                <Chip
                  key={km}
                  active={Number(draft.distance) === km}
                  onClick={() => set("distance", km)}
                >
                  {`< ${km} km`}
                </Chip>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={onRequestLocation}
              className="flex w-full items-center gap-2.5 rounded-xl bg-link-light px-4 py-3 text-left text-sm font-semibold text-link-dark transition-colors hover:bg-link-soft active:scale-[0.98]"
            >
              <MapPin
                size={16}
                strokeWidth={2}
                className="shrink-0 text-link"
                aria-hidden="true"
              />
              <span>Aktifkan lokasi atau pilih area untuk filter jarak</span>
            </button>
          )}
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-bold text-ink-900">
            Tarif per jam
          </h3>
          <div className="flex flex-wrap gap-2">
            {PRICE_RANGES.map((range) => {
              const active =
                draft.priceMin === range.min && draft.priceMax === range.max;
              return (
                <Chip
                  key={range.label}
                  active={active}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      priceMin: active ? undefined : range.min,
                      priceMax: active ? undefined : range.max,
                    }))
                  }
                >
                  {range.label}
                </Chip>
              );
            })}
          </div>
        </section>

        <section>
          <h3 className="mb-2.5 text-sm font-bold text-ink-900">
            Rating minimal
          </h3>
          <div className="flex flex-wrap gap-2">
            {RATINGS.map((rating) => (
              <Chip
                key={rating.value}
                active={Number(draft.rating) === rating.value}
                onClick={() => set("rating", rating.value)}
              >
                <span className="inline-flex items-center gap-1">
                  <Star
                    size={13}
                    strokeWidth={2}
                    className="fill-accent text-accent-muted"
                    aria-hidden="true"
                  />
                  {rating.label}
                </span>
              </Chip>
            ))}
          </div>
        </section>
      </div>
    </BottomSheet>
  );
}

function Chip({ active, children, ...props }) {
  return (
    <button
      type="button"
      className={[
        "inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-all active:scale-95",
        active
          ? "border-ink-900 bg-ink-900 text-white"
          : "border-line bg-surface text-ink-700 hover:border-link/40 hover:bg-link-light/60",
      ].join(" ")}
      {...props}
    >
      {active && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
      {children}
    </button>
  );
}
