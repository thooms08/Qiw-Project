import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Eye } from "lucide-react";
import {
  getAdminUserDetailRequest,
  getAdminUsersRequest,
  suspendUserRequest,
  unsuspendUserRequest,
} from "../api";
import AdminStatusBadge from "../components/AdminStatusBadge";
import ConfirmActionDialog from "../components/ConfirmActionDialog";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatWibDateTime } from "../../../lib/format";

const ROLE_TABS = [
  { key: "", label: "Semua" },
  { key: "customer", label: "Customer" },
  { key: "partner", label: "Mitra" },
];

const STATUS_OPTS = [
  { key: "all", label: "Semua status" },
  { key: "active", label: "Aktif" },
  { key: "suspended", label: "Ditangguhkan" },
];

export default function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const role = searchParams.get("role") || "";
  const status = searchParams.get("status") || "all";
  const q = searchParams.get("q") || "";

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState("");

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [unsuspendOpen, setUnsuspendOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminUsersRequest({
      role: role || undefined,
      status,
      q: q || undefined,
      page,
      per_page: 20,
    })
      .then(setResult)
      .catch(() => setError("Gagal memuat daftar pengguna."))
      .finally(() => setLoading(false));
  }, [role, status, q, page]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [role, status, q]);

  const setParam = (key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      return next;
    });
  };

  const openDetail = async (id) => {
    setSelectedId(id);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    setActionError("");
    try {
      setDetail(await getAdminUserDetailRequest(id));
    } catch {
      setDetailError("Gagal memuat detail pengguna.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSuspend = async (reason) => {
    setSubmitting(true);
    setActionError("");
    try {
      const res = await suspendUserRequest(selectedId, reason);
      setSuspendOpen(false);
      setSelectedId(null);
      setDetail(null);
      let msg = "Akun berhasil ditangguhkan.";
      if (res.has_active_orders) {
        msg += ` Perhatian: pengguna masih memiliki ${res.active_order_count} order aktif yang tetap berjalan.`;
      }
      setToast(msg);
      load();
    } catch (err) {
      setActionError(
        err.response?.data?.errors?.reason?.[0] ??
          err.response?.data?.message ??
          "Gagal menangguhkan akun.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnsuspend = async () => {
    setSubmitting(true);
    setActionError("");
    try {
      await unsuspendUserRequest(selectedId);
      setUnsuspendOpen(false);
      setSelectedId(null);
      setDetail(null);
      setToast("Akun berhasil diaktifkan kembali.");
      load();
    } catch (err) {
      setActionError(err.response?.data?.message ?? "Gagal mengaktifkan akun.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Kelola Pengguna
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Pantau, tangguhkan, atau aktifkan kembali akun Customer dan Mitra.
        </p>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-surface p-1">
          {ROLE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setParam("role", tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                role === tab.key
                  ? "bg-canvas text-ink-900 shadow-sm"
                  : "text-ink-500 hover:text-ink-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={status}
          onChange={(e) => setParam("status", e.target.value)}
          className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
        >
          {STATUS_OPTS.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>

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
            placeholder="Cari nama / username..."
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

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : !result?.data?.length ? (
        <div className="rounded-2xl bg-canvas p-10 text-center text-sm text-ink-500 shadow-sm">
          Tidak ada pengguna ditemukan.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Bergabung</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((user) => (
                  <tr key={user.id} className="hover:bg-surface">
                    <td className="px-4 py-3 font-semibold text-ink-900">
                      {user.name}
                    </td>
                    <td className="px-4 py-3 text-ink-500">
                      @{user.username ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {user.role === "customer" ? "Customer" : "Mitra"}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge
                        status={user.is_suspended ? "suspended" : "active"}
                      />
                    </td>
                    <td className="px-4 py-3 text-ink-500">
                      {formatWibDateTime(user.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        className="h-8 gap-1 px-2.5 text-xs"
                        onClick={() => openDetail(user.id)}
                      >
                        <Eye size={14} /> Detail
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result.meta && result.meta.last_page > 1 && (
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-ink-500 tabular-nums">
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

      {/* Drawer detail */}
      {selectedId !== null && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-ink-900/45 sm:items-center sm:p-4"
          onClick={() => !submitting && setSelectedId(null)}
        >
          <div
            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-canvas shadow-float sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">
                Detail Pengguna
              </h2>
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
                <div className="flex flex-col gap-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-10 animate-pulse rounded bg-surface"
                    />
                  ))}
                </div>
              )}
              {detailError && <Alert variant="error">{detailError}</Alert>}
              {detail && (
                <div className="flex flex-col gap-4 text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs font-semibold text-ink-500">Nama</p>
                      <p className="font-semibold text-ink-900">
                        {detail.name}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Username
                      </p>
                      <p className="text-ink-700">@{detail.username ?? "-"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Peran
                      </p>
                      <p className="text-ink-700">
                        {detail.role === "customer" ? "Customer" : "Mitra"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Status
                      </p>
                      <AdminStatusBadge
                        status={detail.is_suspended ? "suspended" : "active"}
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Total order
                      </p>
                      <p className="tabular-nums text-ink-900">
                        {detail.order_count ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Order aktif
                      </p>
                      <p
                        className={`tabular-nums font-semibold ${detail.active_order_count > 0 ? "text-accent-dark" : "text-ink-900"}`}
                      >
                        {detail.active_order_count ?? 0}
                      </p>
                    </div>

                    {detail.role === "partner" && (
                      <>
                        <div>
                          <p className="text-xs font-semibold text-ink-500">
                            Status verifikasi
                          </p>
                          <AdminStatusBadge
                            status={
                              detail.partner_verification_status ?? "pending"
                            }
                          />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-ink-500">
                            Layanan
                          </p>
                          <p className="text-ink-700">
                            {detail.partner_service_type ?? "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-ink-500">
                            Kota
                          </p>
                          <p className="text-ink-700">
                            {detail.partner_city ?? "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-ink-500">
                            Pekerjaan selesai
                          </p>
                          <p className="tabular-nums text-ink-700">
                            {detail.partner_completed_jobs ?? 0}
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  {detail.is_suspended && detail.suspension_reason && (
                    <div className="rounded-btn bg-brand-light p-3">
                      <p className="text-xs font-semibold text-danger">
                        Alasan penangguhan
                      </p>
                      <p className="mt-1 text-sm text-danger">
                        {detail.suspension_reason}
                      </p>
                      {detail.suspended_at && (
                        <p className="mt-1 text-xs text-ink-500">
                          Ditangguhkan: {formatWibDateTime(detail.suspended_at)}
                        </p>
                      )}
                    </div>
                  )}

                  {detail.active_order_count > 0 && !detail.is_suspended && (
                    <Alert variant="warning">
                      Pengguna ini memiliki {detail.active_order_count} order
                      aktif. Penangguhan tidak akan menghentikan order yang
                      sedang berjalan.
                    </Alert>
                  )}
                </div>
              )}
            </div>

            {detail && (
              <div className="border-t border-line p-4">
                {actionError && (
                  <p className="mb-3 rounded-btn bg-brand-light px-3 py-2 text-sm font-medium text-danger">
                    {actionError}
                  </p>
                )}
                <div className="flex gap-2.5">
                  {detail.is_suspended ? (
                    <Button
                      variant="primary"
                      className="flex-1"
                      onClick={() => {
                        setActionError("");
                        setUnsuspendOpen(true);
                      }}
                    >
                      Aktifkan Kembali
                    </Button>
                  ) : (
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={() => {
                        setActionError("");
                        setSuspendOpen(true);
                      }}
                    >
                      Tangguhkan
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmActionDialog
        open={suspendOpen}
        onClose={() => setSuspendOpen(false)}
        onConfirm={handleSuspend}
        title="Tangguhkan akun pengguna?"
        description="Akun yang ditangguhkan tidak dapat login. Order yang sedang berjalan tidak dihentikan secara otomatis."
        confirmLabel="Tangguhkan"
        confirmVariant="destructive"
        requireReason
        reasonLabel="Alasan penangguhan"
        loading={submitting}
        serverError={actionError}
      />

      <ConfirmActionDialog
        open={unsuspendOpen}
        onClose={() => setUnsuspendOpen(false)}
        onConfirm={handleUnsuspend}
        title="Aktifkan kembali akun?"
        description="Pengguna akan dapat login kembali dan Mitra akan muncul kembali di katalog."
        confirmLabel="Aktifkan Kembali"
        confirmVariant="primary"
        loading={submitting}
        serverError={actionError}
      />
    </div>
  );
}
