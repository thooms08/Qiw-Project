import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search, UserCheck } from "lucide-react";
import { getAdminRegistrationsRequest } from "../api";
import AdminStatusBadge from "../components/AdminStatusBadge";
import Alert from "../../../components/ui/Alert";
import { formatWibDateTime } from "../../../lib/format";

const STATUS_TABS = [
  { key: "pending", label: "Menunggu" },
  { key: "approved", label: "Disetujui" },
  { key: "rejected", label: "Ditolak" },
  { key: "all", label: "Semua" },
];

const TIER_CHIPS = [
  { key: "", label: "Semua tingkat" },
  { key: "low", label: "Umum" },
  { key: "medium", label: "Menengah" },
  { key: "high", label: "Tinggi" },
];

export default function AdminRegistrationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "pending";
  const riskLevel = searchParams.get("risk_level") || "";
  const page = Number(searchParams.get("page") || 1);

  const [searchInput, setSearchInput] = useState(searchParams.get("q") || "");
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const queryText = searchParams.get("q") || "";

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminRegistrationsRequest({
      status,
      risk_level: riskLevel || undefined,
      q: queryText || undefined,
      page,
    })
      .then((res) => {
        setItems(res.data ?? []);
        setCounts(res.counts ?? { pending: 0, approved: 0, rejected: 0 });
        setMeta(res.meta ?? { current_page: 1, last_page: 1, total: 0 });
      })
      .catch(() => setError("Gagal memuat daftar pendaftaran Mitra."))
      .finally(() => setLoading(false));
  }, [status, riskLevel, queryText, page]);

  useEffect(() => {
    load();
  }, [load]);

  const updateParam = (updates) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === "" || v === null || v === undefined) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    }
    setSearchParams(next);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateParam({ q: searchInput.trim(), page: 1 });
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Verifikasi Pendaftaran Mitra
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          {status === "pending"
            ? "Diurutkan dari pendaftar terlama yang menunggu peninjauan."
            : "Daftar pengajuan akun Mitra berdasarkan status dan tingkat risiko."}
        </p>
      </div>

      {/* Status filter chips */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const active = status === tab.key;
          const count = counts[tab.key];
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => updateParam({ status: tab.key, page: 1 })}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors active:scale-95 ${
                active
                  ? "bg-ink-900 text-white"
                  : "bg-canvas text-ink-700 hover:bg-line"
              }`}
            >
              {tab.label}
              {typeof count === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                    active
                      ? "bg-canvas/20 text-white"
                      : "bg-surface text-ink-700"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search + Tier filter */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {TIER_CHIPS.map((chip) => {
            const active = riskLevel === chip.key;
            return (
              <button
                key={chip.key || "all-tier"}
                type="button"
                onClick={() => updateParam({ risk_level: chip.key, page: 1 })}
                className={`h-9 rounded-full px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
                  active
                    ? "bg-link text-white"
                    : "bg-canvas text-ink-700 hover:bg-link-light"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama pendaftar..."
            aria-label="Cari nama pendaftar"
            className="h-10 w-full rounded-full bg-canvas pl-9 pr-4 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-link"
          />
        </form>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl bg-canvas px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-link-light text-link-dark">
            <UserCheck size={24} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <p className="mt-3 text-base font-bold text-ink-900">
            Tidak ada pendaftaran
          </p>
          <p className="mt-1 text-sm text-ink-500">
            Belum ada pendaftaran Mitra yang sesuai dengan filter saat ini.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile card list */}
          <div className="flex flex-col gap-3 md:hidden">
            {items.map((item) => (
              <Link
                key={item.id}
                to={`/admin/verifikasi-mitra/${item.id}`}
                className="flex flex-col gap-2.5 rounded-2xl bg-canvas p-4 shadow-sm transition-transform active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-ink-900">
                      {item.full_name}
                    </p>
                    <p className="text-xs text-ink-500">
                      NIK: {item.nik_masked ?? "-"}
                    </p>
                  </div>
                  <AdminStatusBadge status={item.status} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-link-light px-2.5 py-1 font-semibold text-link-dark">
                    {item.service_type?.risk_label ?? "-"}
                  </span>
                  <span className="text-ink-700">
                    {item.service_type?.name ?? "-"}
                  </span>
                </div>
                <p className="text-xs text-ink-500">
                  Dikirim: {formatWibDateTime(item.submitted_at)}
                </p>
              </Link>
            ))}
          </div>

          {/* Desktop / tablet table */}
          <div className="hidden overflow-hidden rounded-2xl bg-canvas shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface text-xs font-bold uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-5 py-3.5">Pendaftar</th>
                  <th className="px-5 py-3.5">NIK (Disamarkan)</th>
                  <th className="px-5 py-3.5">Tingkat & Pekerjaan</th>
                  <th className="px-5 py-3.5">Tanggal Kirim</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface/60">
                    <td className="px-5 py-4 font-semibold text-ink-900">
                      {item.full_name}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-ink-700">
                      {item.nik_masked ?? "-"}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-link-light px-2.5 py-0.5 text-xs font-semibold text-link-dark">
                          {item.service_type?.risk_label ?? "-"}
                        </span>
                        <span className="text-ink-700">
                          {item.service_type?.name ?? "-"}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-500">
                      {formatWibDateTime(item.submitted_at)}
                    </td>
                    <td className="px-5 py-4">
                      <AdminStatusBadge status={item.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/admin/verifikasi-mitra/${item.id}`}
                        className="inline-flex h-9 items-center rounded-btn bg-link-light px-3.5 text-xs font-semibold text-link-dark transition-colors hover:bg-link-soft"
                      >
                        Tinjau
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {meta.last_page > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-ink-500">
                Halaman {meta.current_page} dari {meta.last_page} ({meta.total}{" "}
                data)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.current_page <= 1}
                  onClick={() => updateParam({ page: meta.current_page - 1 })}
                  className="inline-flex h-9 items-center gap-1 rounded-btn bg-canvas px-3 text-xs font-semibold text-ink-700 hover:bg-line disabled:opacity-40"
                >
                  <ChevronLeft size={14} /> Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() => updateParam({ page: meta.current_page + 1 })}
                  className="inline-flex h-9 items-center gap-1 rounded-btn bg-canvas px-3 text-xs font-semibold text-ink-700 hover:bg-line disabled:opacity-40"
                >
                  Berikutnya <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
