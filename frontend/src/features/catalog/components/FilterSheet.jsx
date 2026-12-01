import { useEffect, useState } from 'react';
import BottomSheet from '../../../components/ui/BottomSheet';
import { formatCompactRupiah } from '../../../lib/format';

const PRICE_RANGES = [
  { label: '< Rp 50 rb /jam', min: 0, max: 50000 },
  { label: 'Rp 50-150 rb /jam', min: 50000, max: 150000 },
  { label: 'Rp 150-300 rb /jam', min: 150000, max: 300000 },
  { label: '> Rp 300 rb /jam', min: 300000, max: 10000000 },
];

const DISTANCES = [3, 5, 10, 25];
const RATINGS = [
  { value: 4, label: '4+' },
  { value: 4.5, label: '4,5+' },
];

/**
 * Sheet filter katalog. Bekerja dengan draft state, lalu onApply saat "Terapkan".
 */
export default function FilterSheet({
  open,
  onClose,
  onApply,
  categories = [],
  initialFilters = {},
  hasLocation,
}) {
  const [draft, setDraft] = useState(initialFilters);

  useEffect(() => {
    if (open) setDraft(initialFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (key, value) =>
    setDraft((prev) => ({ ...prev, [key]: prev[key] === value ? undefined : value }));

  const activeCount = [
    draft.category,
    draft.type,
    draft.distance,
    draft.priceMin !== undefined,
    draft.rating,
  ].filter(Boolean).length;

  const typesOfCategory = draft.category
    ? categories.find((c) => c.slug === draft.category)?.types ?? []
    : categories.flatMap((c) => c.types);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Filter"
      footer={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDraft({})}
            className="h-12 rounded-btn px-4 text-sm font-semibold text-ink-500 transition-colors hover:bg-surface"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="h-12 flex-1 rounded-btn bg-brand px-6 text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98]"
          >
            Terapkan{activeCount > 0 ? ` (${activeCount})` : ''}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <section>
          <h3 className="mb-2 text-sm font-bold text-ink-900">Kategori</h3>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <Chip
                key={category.slug}
                active={draft.category === category.slug}
                onClick={() => set('category', category.slug)}
              >
                {category.name}
              </Chip>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-bold text-ink-900">Jenis layanan</h3>
          <div className="flex flex-wrap gap-2">
            {typesOfCategory.map((type) => (
              <Chip
                key={type.slug}
                active={draft.type === type.slug}
                onClick={() => set('type', type.slug)}
              >
                {type.name}
              </Chip>
            ))}
          </div>
        </section>

        {hasLocation && (
          <section>
            <h3 className="mb-2 text-sm font-bold text-ink-900">Jarak maksimal</h3>
            <div className="flex flex-wrap gap-2">
              {DISTANCES.map((km) => (
                <Chip
                  key={km}
                  active={Number(draft.distance) === km}
                  onClick={() => set('distance', km)}
                >
                  {`< ${km} km`}
                </Chip>
              ))}
            </div>
          </section>
        )}

        <section>
          <h3 className="mb-2 text-sm font-bold text-ink-900">Harga (per jam)</h3>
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
          <h3 className="mb-2 text-sm font-bold text-ink-900">Rating minimal</h3>
          <div className="flex flex-wrap gap-2">
            {RATINGS.map((rating) => (
              <Chip
                key={rating.value}
                active={Number(draft.rating) === rating.value}
                onClick={() => set('rating', rating.value)}
              >
                {rating.label}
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
        'h-9 rounded-full px-4 text-sm font-semibold transition-all active:scale-95',
        active
          ? 'bg-ink-900 text-white'
          : 'bg-surface text-ink-700 hover:bg-line',
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
