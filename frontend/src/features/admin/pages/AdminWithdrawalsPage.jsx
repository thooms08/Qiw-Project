import { useCallback, useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { Flag } from "lucide-react";
import {
  approveAdminWithdrawalRequest,
  completeAdminWithdrawalRequest,
  getAdminWithdrawalsRequest,
  rejectAdminWithdrawalRequest,
} from "../api";
import AdminStatusBadge from "../components/AdminStatusBadge";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatRupiah, formatWibDateTime } from "../../../lib/format";
import { useAuth } from "../../auth/AuthContext";
import { getEcho } from "../../../lib/echo";

const STATUS_TABS = [
  { key: "all", label: "Semua" },
  { key: "submitted", label: "Diajukan" },
  { key: "processing", label: "Diproses" },
  { key: "succeeded", label: "Sukses" },
  { key: "failed", label: "Gagal" },
  { key: "rejected", label: "Ditolak" },
];

export default function AdminWithdrawalsPage() {
  const { user } = useAuth();
  const { refreshPendingCounts } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "all";
  const flagged = searchParams.get("flagged") || "";

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionId, setActionId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [completeTarget, setCompleteTarget] = useState(null);
  const [transactionReference, setTransactionReference] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminWithdrawalsRequest({
      status,
      flagged: flagged || undefined,
      page,
      per_page: 20,
    })
      .then(setResult)
      .catch(() => setError("Gagal memuat daftar penarikan."))
      .finally(() => setLoading(false));
  }, [status, flagged, page]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [status, flagged]);
  useEffect(() => {
    if (!user?.id) return undefined;

    const channel = getEcho().private(`user.${user.id}`);
    const refreshOnSubmission = (notification) => {
      if (notification.type === "withdrawal_submitted") load();
    };
    channel.listen(".UserNotificationCreated", refreshOnSubmission);

    return () => {
      channel.stopListening(".UserNotificationCreated", refreshOnSubmission);
    };
  }, [user?.id, load]);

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

  const handleApprove = async (withdrawal) => {
    const flaggedWarning = withdrawal.name_mismatch_flagged
      ? " Rekening ini ditandai karena nama pemilik tidak cocok dengan dokumen."
      : "";
    const confirmed = window.confirm(
      `Setujui penarikan ${withdrawal.reference_id} sebesar ${formatRupiah(withdrawal.amount)} di sistem? Transfer dilakukan manual melalui Xendit.${flaggedWarning}`,
    );
    if (!confirmed) return;

    setActionId(withdrawal.id);
    setActionError("");
    setActionMessage("");
    try {
      const response = await approveAdminWithdrawalRequest(withdrawal.id);
      setActionMessage(response.message);
      load();
      refreshPendingCounts();
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.message ?? "Persetujuan penarikan gagal.",
      );
    } finally {
      setActionId(null);
    }
  };

  const handleComplete = async (event) => {
    event.preventDefault();
    if (!completeTarget) return;

    setActionId(completeTarget.id);
    setActionError("");
    setActionMessage("");
    try {
      const response = await completeAdminWithdrawalRequest(
        completeTarget.id,
        transactionReference.trim(),
      );
      setActionMessage(response.message);
      setCompleteTarget(null);
      setTransactionReference("");
      load();
      refreshPendingCounts();
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.errors?.transaction_reference?.[0] ??
          requestError.response?.data?.message ??
          "Gagal mencatat transfer manual.",
      );
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (event) => {
    event.preventDefault();
    if (!rejectTarget) return;

    setActionId(rejectTarget.id);
    setActionError("");
    setActionMessage("");
    try {
      const response = await rejectAdminWithdrawalRequest(
        rejectTarget.id,
        rejectReason.trim(),
      );
      setActionMessage(response.message);
      setRejectTarget(null);
      setRejectReason("");
      load();
      refreshPendingCounts();
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.message ?? "Penolakan penarikan gagal.",
      );
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Persetujuan Penarikan Saldo
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Setujui pengajuan di sistem, lalu lakukan transfer secara manual
          melalui Xendit. Setelah transfer, catat referensinya di sini.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {actionError && !rejectTarget && !completeTarget && (
        <Alert variant="error">{actionError}</Alert>
      )}
      {actionMessage && <Alert variant="success">{actionMessage}</Alert>}

      {result?.counts && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Diajukan",
              count: result.counts.submitted,
              cls: "text-link-dark",
            },
            {
              label: "Diproses",
              count: result.counts.processing,
              cls: "text-link-dark",
            },
            {
              label: "Sukses",
              count: result.counts.succeeded,
              cls: "text-success",
            },
            { label: "Gagal", count: result.counts.failed, cls: "text-danger" },
            {
              label: "Ditolak",
              count: result.counts.rejected,
              cls: "text-danger",
            },
            {
              label: "Rekening ditandai",
              count: result.counts.flagged_accounts,
              cls: "text-accent-dark",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl bg-canvas p-4 shadow-sm"
            >
              <p className="text-xs font-semibold text-ink-500">{item.label}</p>
              <p
                className={`mt-1 text-2xl font-extrabold tabular-nums ${item.cls}`}
              >
                {item.count}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-surface p-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setParam("status", tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                status === tab.key
                  ? "bg-canvas text-ink-900 shadow-sm"
                  : "text-ink-500 hover:text-ink-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={flagged === "1"}
            onChange={(e) => setParam("flagged", e.target.checked ? "1" : "")}
            className="accent-brand"
          />
          Hanya rekening ditandai
          <Flag size={13} className="text-danger" />
        </label>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : !result?.data?.length ? (
        <div className="rounded-2xl bg-canvas p-10 text-center text-sm text-ink-500 shadow-sm">
          Tidak ada penarikan ditemukan.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3">Mitra</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Nomor rekening</th>
                  <th className="px-4 py-3">Nama pemilik</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Dibuat</th>
                  <th className="sticky right-0 bg-canvas px-4 py-3">
                    Tindakan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((w) => (
                  <tr key={w.id} className="hover:bg-surface">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-ink-900">
                          {w.reference_id}
                        </span>
                        {w.name_mismatch_flagged && (
                          <Flag
                            size={12}
                            className="shrink-0 text-danger"
                            aria-label="Nama rekening tidak cocok KTP"
                          />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-ink-900">
                      {w.partner_name ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink-900">
                      {formatRupiah(w.amount)}
                    </td>
                    <td className="px-4 py-3 text-ink-700">{w.channel_code}</td>
                    <td className="px-4 py-3 text-ink-700">
                      <span className="font-mono">
                        {w.account_number ??
                          `••••${w.account_number_last4 ?? ""}`}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-ink-800">
                      {w.account_holder_name}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge
                        status={w.status}
                        labelOverride={
                          w.status === "rejected" ? "Ditolak Admin" : undefined
                        }
                      />
                      {w.failure_reason && (
                        <p className="mt-1 max-w-xs text-xs text-danger">
                          {w.failure_reason}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500">
                      {formatWibDateTime(w.created_at)}
                    </td>
                    <td className="sticky right-0 bg-canvas px-4 py-3">
                      {w.status === "submitted" ? (
                        <div className="flex min-w-44 gap-2">
                          <button
                            type="button"
                            onClick={() => handleApprove(w)}
                            disabled={actionId !== null}
                            className="rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-50"
                          >
                            {actionId === w.id ? "Memproses..." : "Setujui"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(w);
                              setRejectReason("");
                              setActionError("");
                              setActionMessage("");
                            }}
                            disabled={actionId !== null}
                            className="rounded-lg bg-brand-light px-3 py-2 text-xs font-bold text-danger hover:bg-red-100 disabled:opacity-50"
                          >
                            Tolak
                          </button>
                        </div>
                      ) : w.status === "processing" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCompleteTarget(w);
                            setTransactionReference("");
                            setActionError("");
                          }}
                          disabled={actionId !== null}
                          className="whitespace-nowrap rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-50"
                        >
                          Tandai selesai
                        </button>
                      ) : (
                        <span className="text-xs text-ink-400">-</span>
                      )}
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

      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && actionId === null)
              setRejectTarget(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdrawal-reject-title"
            onSubmit={handleReject}
            className="w-full max-w-md rounded-2xl bg-canvas p-5 shadow-xl"
          >
            <h2
              id="withdrawal-reject-title"
              className="text-lg font-extrabold text-ink-900"
            >
              Tolak pengajuan penarikan
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Saldo Mitra akan dikembalikan. Berikan alasan yang akan dikirim
              kepada Mitra.
            </p>
            <textarea
              required
              minLength={3}
              maxLength={500}
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              className="mt-4 min-h-28 w-full rounded-btn border border-line bg-surface p-3 text-sm text-ink-900 focus:border-link focus:outline-none"
              placeholder="Contoh: Nama pemilik rekening tidak sesuai."
            />
            {actionError && rejectTarget && (
              <Alert variant="error" className="mt-3">
                {actionError}
              </Alert>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={actionId !== null}
                onClick={() => setRejectTarget(null)}
              >
                Batal
              </Button>
              <button
                type="submit"
                disabled={actionId !== null || rejectReason.trim().length < 3}
                className="rounded-btn bg-danger px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {actionId === rejectTarget.id
                  ? "Memproses..."
                  : "Tolak dan kembalikan saldo"}
              </button>
            </div>
          </form>
        </div>
      )}

      {completeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && actionId === null)
              setCompleteTarget(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdrawal-complete-title"
            onSubmit={handleComplete}
            className="w-full max-w-md rounded-2xl bg-canvas p-5 shadow-xl"
          >
            <h2
              id="withdrawal-complete-title"
              className="text-lg font-extrabold text-ink-900"
            >
              Catat transfer berhasil
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Pastikan transfer {formatRupiah(completeTarget.amount)} untuk{" "}
              {completeTarget.reference_id} sudah dilakukan melalui Xendit
              sebelum menandainya selesai.
            </p>
            <label
              htmlFor="withdrawal-transaction-reference"
              className="mt-4 block text-sm font-semibold text-ink-700"
            >
              Referensi transaksi Xendit
            </label>
            <input
              id="withdrawal-transaction-reference"
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={transactionReference}
              onChange={(event) => setTransactionReference(event.target.value)}
              className="mt-1 w-full rounded-btn border border-line bg-surface px-3 py-2 text-sm text-ink-900 focus:border-link focus:outline-none"
              placeholder="Masukkan ID atau referensi transaksi"
            />
            {actionError && (
              <Alert variant="error" className="mt-3">
                {actionError}
              </Alert>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={actionId !== null}
                onClick={() => setCompleteTarget(null)}
              >
                Batal
              </Button>
              <button
                type="submit"
                disabled={
                  actionId !== null || transactionReference.trim().length < 3
                }
                className="rounded-btn bg-green-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {actionId === completeTarget.id
                  ? "Menyimpan..."
                  : "Tandai transfer berhasil"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
