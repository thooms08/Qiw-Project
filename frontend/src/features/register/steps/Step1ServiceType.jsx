import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Briefcase, Car, HardHat, HeartPulse, Laptop, Package, Shovel, Sparkles, Wrench } from 'lucide-react';
import { getServiceTypesRequest } from '../api';

const ICON_MAP = {
  'hard-hat': HardHat,
  shovel: Shovel,
  package: Package,
  sparkles: Sparkles,
  car: Car,
  wrench: Wrench,
  'heart-pulse': HeartPulse,
  laptop: Laptop,
  briefcase: Briefcase,
};

const RISK_LABELS = {
  low: { label: 'Kategori Umum', color: 'bg-success/10 text-success' },
  medium: { label: 'Kategori Menengah', color: 'bg-accent-light text-accent-dark' },
  high: { label: 'Kategori Berisiko Tinggi', color: 'bg-brand-light text-danger' },
};

/**
 * Langkah 1: Pilih tingkat dan jenis pekerjaan.
 */
export default function Step1ServiceType({ registration, onNext, isFirstStep = true }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(registration?.service_type?.id ?? null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getServiceTypesRequest()
      .then((data) => setCategories(data.categories))
      .catch(() => setError('Gagal memuat jenis pekerjaan. Periksa koneksi dan coba muat ulang.'))
      .finally(() => setLoading(false));
  }, []);

  const handleNext = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await onNext({ service_type_id: selected });
    } finally {
      setSaving(false);
    }
  };

  const selectedType = categories.flatMap((c) => c.types).find((t) => t.id === selected);
  const selectedCat = categories.find((c) => c.types.some((t) => t.id === selected));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900">Jenis pekerjaan</h2>
        <p className="mt-1 text-sm text-ink-500">Pilih satu jenis pekerjaan yang akan kamu tawarkan.</p>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-brand-light p-4 text-sm text-danger">{error}</div>
      ) : (
        <div className="flex flex-col gap-6">
          {categories.map((cat) => {
            const risk = RISK_LABELS[cat.risk_level] ?? RISK_LABELS.low;
            return (
              <section key={cat.slug}>
                <div className="mb-2 flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${risk.color}`}>
                    {risk.label}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {cat.types.map((type, idx) => {
                    const Icon = ICON_MAP[type.icon] ?? Briefcase;
                    const isActive = selected === type.id;
                    return (
                      <motion.button
                        key={type.id}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelected(type.id)}
                        className={[
                          'flex items-center gap-4 rounded-2xl p-4 text-left transition-all',
                          isActive
                            ? 'bg-brand text-white shadow-sm'
                            : 'bg-surface text-ink-900 hover:bg-link-light hover:text-ink-900',
                        ].join(' ')}
                      >
                        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${isActive ? 'bg-white/20' : 'bg-canvas'}`}>
                          <Icon size={22} strokeWidth={1.75} className={isActive ? 'text-white' : 'text-link'} aria-hidden="true" />
                        </span>
                        <span className="flex-1">
                          <span className={`block text-base font-bold ${isActive ? 'text-white' : 'text-ink-900'}`}>
                            {type.name}
                          </span>
                          <span className={`text-sm ${isActive ? 'text-white/80' : 'text-ink-500'}`}>
                            {cat.name}
                          </span>
                        </span>
                        {isActive && <ChevronRight size={18} strokeWidth={2} className="shrink-0 text-white/80" aria-hidden="true" />}
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {selectedCat && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-link-light p-4"
        >
          <p className="text-sm font-bold text-ink-900">Persyaratan berkas untuk {selectedType?.name}</p>
          <ul className="mt-2 flex flex-col gap-1 text-sm text-ink-700">
            <li>Foto KTP dan selfie (wajib untuk semua tingkat)</li>
            <li>Minimal {selectedCat.min_photos} foto bukti pekerjaan</li>
            <li>Minimal {selectedCat.min_videos} video bukti (masing-masing min. 15 detik)</li>
            {selectedCat.min_certificates > 0 && (
              <li>Minimal {selectedCat.min_certificates} bukti sertifikasi</li>
            )}
            <li className="mt-1 font-semibold text-ink-900">Semua pendaftar wajib diverifikasi admin sebelum aktif.</li>
          </ul>
        </motion.div>
      )}

      <button
        type="button"
        onClick={handleNext}
        disabled={!selected || saving || loading}
        className="h-12 w-full rounded-btn bg-brand text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
      >
        {saving ? 'Menyimpan...' : 'Lanjut'}
      </button>
    </div>
  );
}
