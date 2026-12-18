import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle, Eye, MapPin, XCircle } from "lucide-react";
import {
  approveAdminAddressChangeRequest,
  getAdminAddressChangeDetailRequest,
  getAdminAddressChangesRequest,
  rejectAdminAddressChangeRequest,
} from "../api";
import AdminStatusBadge from "../components/AdminStatusBadge";
import ConfirmActionDialog from "../components/ConfirmActionDialog";
import MapPicker from "../../../components/ui/MapPicker";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatWibDateTime } from "../../../lib/format";

const STATUS_TABS = [
  { key: "", label: "Semua" },
  { key: "pending", label: "Menunggu" },
  { key: "approved", label: "Disetujui" },
  { key: "rejected", label: "Ditolak" },
  { key: "cancelled", label: "Dibatalkan" },
];

function formatAddress(addr) {
  if (!addr) return "-";
  const parts = [
    addr.address_detail,
    addr.village_name,
    addr.district_name,
    addr.regency_name,
    addr.province_name,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "-";
}

export default function AdminAddressChangesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "";
  const q = searchParams.get("q") || "";

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [actionMode, setActionMode] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3500);
  };

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminAddressChangesRequest({
      status: status || undefined,
      q: q || undefined,
      page,
      per_page: 15,
    })
      .then(setResult)
      .catch(() => setError("Gagal memuat daftar pengajuan ubah alamat."))
      .finally(() => setLoading(false));
  }, [status, q, page]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [status, q]);

  const setParam = (key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  };

  const openDetail = async (id) => {
    setSelectedId(id);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      setDetail(await getAdminAddressChangeDetailRequest(id));
    } catch {
      setDetailError("Gagal memuat detail pengajuan.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleConfirmAction = async (reason) => {
    if (!detail || actionLoading) return;
    setActionLoading(true);
    setActionError("");
    try {
      const res =
        actionMode === "approve"
          ? await approveAdminAddressChangeRequest(detail.id)
          : await rejectAdminAddressChangeRequest(detail.id, reason);
      setDetail(res.request);
      setActionMode(null);
      showToast(res.message ?? "Keputusan berhasil disimpan.");
      load();
    } catch (err) {
      setActionError(
        err.response?.data?.message ?? "Gagal memproses keputusan.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const counts = result?.counts ?? {};

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Pengajuan Ubah Alamat Mitra
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Bandingkan alamat domisili lama dan baru sebelum menyetujui. Order
          yang sedang berjalan tidak berubah.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Filter status & pencarian */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = status === tab.key;
            const badge = tab.key === "" ? counts.all : counts[tab.key];
            return (
              <button
                key={tab.key || "all"}
                type="button"
                onClick={() => setParam("status", tab.key)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
                  active
                    ? "bg-ink-900 text-white"
                    : "bg-canvas text-ink-700 hover:bg-line"
                }`}
              >
                <span>{tab.label}</span>
                {badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${active ? "bg-white/20 text-white" : "bg-surface text-ink-500"}`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setParam("q", new FormData(e.target).get("q"));
          }}
          className="flex items-center gap-2"
        >
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama Mitra..."
            className="h-9 w-44 rounded-btn border border-line bg-canvas px-3 text-sm placeholder:text-ink-300 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
          />
          <Button
            type="submit"
            variant="secondary"
            className="h-9 px-3 text-xs"
          >
            Cari
          </Button>
        </form>
      </div>

      {/* Daftar pengajuan */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : !result?.data?.length ? (
        <div className="rounded-2xl bg-canvas p-10 text-center text-sm text-ink-500 shadow-sm">
          Belum ada pengajuan ubah alamat.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                  <th className="px-4 py-3">Mitra</th>
                  <th className="px-4 py-3">Alamat Lama</th>
                  <th className="px-4 py-3">Alamat Baru</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Diajukan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((item) => (
                  <tr key={item.id} className="hover:bg-surface">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-900">
                        {item.partner?.name ?? "-"}
                      </p>
                      <p className="text-xs text-ink-500">
                        {item.partner?.service_type ?? "-"}
                      </p>
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-xs text-ink-600">
                      {formatAddress(item.old_address)}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-xs font-medium text-ink-900">
                      {formatAddress(item.new_address)}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500">
                      {formatWibDateTime(item.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        className="h-8 gap-1 px-2.5 text-xs"
                        onClick={() => openDetail(item.id)}
                      >
                        <Eye size={14} /> Tinjau
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result.meta && result.meta.last_page > 1 && (
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="tabular-nums text-ink-500">
                Halaman {result.meta.current_page} dari {result.meta.last_page}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="secondary"
                  disabled={page >= result.meta.last_page}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal perbandingan alamat lama & baru */}
      {selectedId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detail pengajuan ubah alamat"
          className="fixed inset-0 z-40 flex items-end justify-center bg-ink-900/45 sm:items-center sm:p-4"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-canvas shadow-float sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-ink-900">
                  Detail Pengajuan Ubah Alamat
                </h2>
                {detail?.partner?.name && (
                  <p className="text-xs text-ink-500">
                    {detail.partner.name}{" "}
                    {detail.partner.username
                      ? `(@${detail.partner.username})`
                      : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-xs font-semibold text-ink-500 hover:text-ink-900"
              >
                Tutup
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {detailLoading && (
                <div className="h-64 animate-pulse rounded-2xl bg-surface" />
              )}
              {detailError && <Alert variant="error">{detailError}</Alert>}
              {detail && (
                <div className="flex flex-col gap-5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <AdminStatusBadge status={detail.status} />
                    <span className="text-xs text-ink-500">
                      Diajukan {formatWibDateTime(detail.created_at)}
                    </span>
                  </div>

                  {/* Perbandingan alamat lama vs baru */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <AddressCompareCard
                      title="Alamat Domisili Lama"
                      badgeClass="bg-surface text-ink-700"
                      address={detail.old_address}
                    />
                    <AddressCompareCard
                      title="Alamat Domisili Baru (Diajukan)"
                      badgeClass="bg-link-light text-link-dark"
                      address={detail.new_address}
                    />
                  </div>

                  {detail.status === "rejected" && detail.rejection_reason && (
                    <div className="rounded-2xl bg-brand-light p-3.5 text-sm">
                      <p className="text-xs font-bold text-danger">
                        Alasan Penolakan
                      </p>
                      <p className="mt-1 text-ink-900">
                        {detail.rejection_reason}
                      </p>
                    </div>
                  )}

                  {detail.reviewed_at && (
                    <p className="text-xs text-ink-500">
                      Ditinjau oleh{" "}
                      <strong>{detail.reviewed_by_name ?? "Admin"}</strong> pada{" "}
                      {formatWibDateTime(detail.reviewed_at)}
                    </p>
                  )}

                  {detail.status === "pending" && (
                    <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-4 sm:flex-row sm:justify-end">
                      <Button
                        type="button"
                        variant="danger"
                        className="gap-1.5"
                        onClick={() => {
                          setActionError("");
                          setActionMode("reject");
                        }}
                      >
                        <XCircle size={16} strokeWidth={2} />
                        Tolak Pengajuan
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        className="gap-1.5"
                        onClick={() => {
                          setActionError("");
                          setActionMode("approve");
                        }}
                      >
                        <CheckCircle size={16} strokeWidth={2} />
                        Setujui Perubahan
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Dialog konfirmasi Setujui / Tolak */}
      <ConfirmActionDialog
        open={actionMode !== null}
        onClose={() => !actionLoading && setActionMode(null)}
        onConfirm={handleConfirmAction}
        title={
          actionMode === "approve"
            ? "Setujui perubahan alamat?"
            : "Tolak pengajuan ubah alamat?"
        }
        description={
          actionMode === "approve"
            ? "Alamat domisili dan koordinat Mitra akan segera diperbarui. Order yang sedang berjalan tidak akan berubah."
            : "Tuliskan alasan penolakan yang jelas agar Mitra mengetahui hal yang perlu diperbaiki."
        }
        confirmLabel={
          actionMode === "approve" ? "Ya, setujui" : "Tolak pengajuan"
        }
        confirmVariant={actionMode === "approve" ? "primary" : "danger"}
        requireReason={actionMode === "reject"}
        reasonLabel="Alasan penolakan"
        reasonPlaceholder="Contoh: Titik koordinat peta tidak sesuai dengan alamat kelurahan yang diisi..."
        loading={actionLoading}
        serverError={actionError}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink-900 px-5 py-3 text-sm font-medium text-white shadow-float"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function AddressCompareCard({ title, badgeClass, address }) {
  const hasCoords = address?.latitude != null && address?.longitude != null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeClass}`}
        >
          <MapPin size={12} strokeWidth={2} aria-hidden="true" />
          {title}
        </span>
      </div>

      <div className="text-sm">
        <p className="font-semibold text-ink-900">{formatAddress(address)}</p>
        {address?.postal_code && (
          <p className="mt-1 text-xs text-ink-500">
            Kode pos: {address.postal_code}
          </p>
        )}
        <p className="mt-1 text-xs tabular-nums text-ink-500">
          Koordinat:{" "}
          {hasCoords
            ? `${Number(address.latitude).toFixed(5)}, ${Number(address.longitude).toFixed(5)}`
            : "Belum tersedia"}
        </p>
      </div>

      {hasCoords && (
        <MapPicker
          lat={Number(address.latitude)}
          lng={Number(address.longitude)}
          onChange={null}
          height="170px"
          disabled
        />
      )}
    </div>
  );
}
