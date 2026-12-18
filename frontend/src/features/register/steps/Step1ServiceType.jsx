import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Briefcase,
  Car,
  Check,
  FileCheck2,
  HardHat,
  HeartPulse,
  Laptop,
  Package,
  Shovel,
  Sparkles,
  Wrench,
} from "lucide-react";
import { getServiceTypesRequest } from "../api";

const ICON_MAP = {
  "hard-hat": HardHat,
  shovel: Shovel,
  package: Package,
  sparkles: Sparkles,
  car: Car,
  wrench: Wrench,
  "heart-pulse": HeartPulse,
  laptop: Laptop,
  briefcase: Briefcase,
};

const RISK_META = {
  low: {
    label: "Kategori Umum",
    hint: "Verifikasi identitas & foto kerja",
    badgeClass: "bg-success/10 text-success",
  },
  medium: {
    label: "Kategori Menengah",
    hint: "Butuh bukti foto dan sertifikasi keahlian",
    badgeClass: "bg-accent-light text-accent-dark",
  },
  high: {
    label: "Kategori Khusus",
    hint: "Wajib sertifikat atau portofolio",
    badgeClass: "bg-brand-light text-danger",
  },
};

export default function Step1ServiceType({ registration, onNext }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(
    registration?.service_type?.id ?? null,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getServiceTypesRequest()
      .then((data) => setCategories(data.categories ?? []))
      .catch(() =>
        setError(
          "Gagal memuat jenis pekerjaan. Periksa koneksi dan coba muat ulang.",
        ),
      )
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

  const selectedType = categories
    .flatMap((c) => c.types)
    .find((t) => t.id === selected);
  const selectedCat = categories.find((c) =>
    c.types.some((t) => t.id === selected),
  );

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          Pilih jenis pekerjaan
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Pilih satu keahlian utama yang paling sesuai dengan layanan yang kamu
          tawarkan.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-[72px] animate-pulse rounded-2xl bg-surface"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-brand-light p-4 text-sm font-medium text-danger">
          {error}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {categories.map((cat) => {
            const risk = RISK_META[cat.risk_level] ?? RISK_META.low;
            return (
              <section key={cat.slug} className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${risk.badgeClass}`}
                  >
                    {risk.label}
                  </span>
                  <span className="text-xs text-ink-500">{risk.hint}</span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {cat.types.map((type, idx) => {
                    const Icon = ICON_MAP[type.icon] ?? Briefcase;
                    const isActive = selected === type.id;

                    return (
                      <motion.button
                        key={type.id}
                        type="button"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(idx * 0.025, 0.2) }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelected(type.id)}
                        className={[
                          "group flex min-h-[68px] items-center gap-3 rounded-2xl border p-3.5 text-left transition-all",
                          isActive
                            ? "border-link bg-link-light/70 ring-1 ring-link"
                            : "border-line bg-canvas hover:border-link/40 hover:bg-surface",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors",
                            isActive
                              ? "bg-link text-white"
                              : "bg-surface text-link group-hover:bg-link-light",
                          ].join(" ")}
                        >
                          <Icon
                            size={20}
                            strokeWidth={1.85}
                            aria-hidden="true"
                          />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-ink-900 sm:text-[15px]">
                            {type.name}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-ink-500">
                            {cat.name}
                          </span>
                        </span>

                        <span
                          className={[
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                            isActive
                              ? "border-link bg-link text-white"
                              : "border-line bg-canvas text-transparent",
                          ].join(" ")}
                        >
                          <Check
                            size={13}
                            strokeWidth={2.5}
                            aria-hidden="true"
                          />
                        </span>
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
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-link/20 bg-link-light/60 p-4"
        >
          <div className="flex items-center gap-2">
            <FileCheck2
              size={18}
              className="shrink-0 text-link"
              strokeWidth={2}
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-ink-900">
              Syarat berkas untuk {selectedType?.name}
            </p>
          </div>
          <ul className="mt-2.5 grid grid-cols-1 gap-1.5 text-sm text-ink-700 sm:grid-cols-2">
            <li className="flex items-center gap-2">
              <Check
                size={14}
                className="shrink-0 text-success"
                strokeWidth={2.5}
                aria-hidden="true"
              />
              <span>Foto KTP & selfie</span>
            </li>
            <li className="flex items-center gap-2">
              <Check
                size={14}
                className="shrink-0 text-success"
                strokeWidth={2.5}
                aria-hidden="true"
              />
              <span>Min. {selectedCat.min_photos} foto bukti kerja</span>
            </li>
            {selectedCat.min_certificates > 0 && (
              <li className="flex items-center gap-2">
                <Check
                  size={14}
                  className="shrink-0 text-success"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
                <span>
                  Min. {selectedCat.min_certificates} sertifikasi / SIM
                </span>
              </li>
            )}
          </ul>
          <p className="mt-2.5 text-xs font-semibold text-ink-700">
            Seluruh pendaftaran diverifikasi tim admin QIW sebelum akun aktif
            menerima pesanan.
          </p>
        </motion.div>
      )}

      <button
        type="button"
        onClick={handleNext}
        disabled={!selected || saving || loading}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-brand text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
      >
        <span>{saving ? "Menyimpan..." : "Lanjut ke pembuatan akun"}</span>
        {!saving && <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />}
      </button>
    </div>
  );
}
