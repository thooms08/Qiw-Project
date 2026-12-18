import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { getTermsRequest } from "../api";

export default function TermsPage() {
  const navigate = useNavigate();
  const [terms, setTerms] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTermsRequest()
      .then(setTerms)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 hover:bg-line active:scale-95"
          aria-label="Kembali"
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className="text-base font-bold text-ink-900">
          Syarat dan Ketentuan
        </h1>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6 pb-24">
        {loading ? (
          <div className="flex flex-col gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-2xl bg-surface"
              />
            ))}
          </div>
        ) : terms ? (
          <div className="flex flex-col gap-6">
            <p className="text-sm text-ink-500">
              Versi {terms.version} - Terakhir diperbarui {terms.updated_at}
            </p>
            <div className="rounded-2xl bg-accent-light px-4 py-3 text-sm font-semibold text-accent-dark">
              Rancangan awal. Perlu ditinjau ahli hukum sebelum digunakan dalam
              operasional nyata.
            </div>
            {terms.sections?.map((section, i) => (
              <section key={i} className="flex flex-col gap-2">
                <h2 className="text-base font-bold text-ink-900">
                  {section.title}
                </h2>
                <p className="text-sm leading-relaxed text-ink-700">
                  {section.body}
                </p>
              </section>
            ))}
          </div>
        ) : (
          <p className="text-center text-sm text-ink-500">
            Gagal memuat syarat dan ketentuan.
          </p>
        )}
      </main>
    </div>
  );
}
