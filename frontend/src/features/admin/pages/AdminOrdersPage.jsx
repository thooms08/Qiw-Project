import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Camera, Eye, Flag } from "lucide-react";
import { getAdminOrderDetailRequest, getAdminOrdersRequest } from "../api";
import AdminStatusBadge from "../components/AdminStatusBadge";
import AdminMediaViewer from "../components/AdminMediaViewer";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatRupiah, formatWibDateTime } from "../../../lib/format";

const ORDER_STATUSES = [
  { key: "", label: "Semua" },
  { key: "waiting_payment", label: "Menunggu Bayar" },
  { key: "waiting_confirmation", label: "Menunggu Mitra" },
  { key: "on_the_way", label: "Dalam Perjalanan" },
  { key: "in_progress", label: "Dikerjakan" },
  { key: "pending_customer_confirm", label: "Menunggu Konfirmasi" },
  { key: "completed", label: "Selesai" },
  { key: "cancelled", label: "Dibatalkan" },
  { key: "refunded", label: "Direfund" },
];

const FLAG_LABELS = {
  flagged: { label: "Ditandai", cls: "bg-accent-light text-accent-dark" },
  no_customer_proof: {
    label: "Tanpa bukti customer",
    cls: "bg-brand-light text-danger",
  },
  partner_far_from_location: {
    label: "Mitra jauh dari lokasi",
    cls: "bg-brand-light text-danger",
  },
};

export default function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "";
  const paymentMethod = searchParams.get("payment_method") || "";
  const q = searchParams.get("q") || "";
  const flagged = searchParams.get("flagged") || "";

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminOrdersRequest({
      status: status || undefined,
      payment_method: paymentMethod || undefined,
      q: q || undefined,
      flagged: flagged || undefined,
      page,
      per_page: 20,
    })
      .then(setResult)
      .catch(() => setError("Gagal memuat daftar order."))
      .finally(() => setLoading(false));
  }, [status, paymentMethod, q, flagged, page]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [status, paymentMethod, q, flagged]);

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
    try {
      setDetail(await getAdminOrderDetailRequest(id));
    } catch {
      setDetailError("Gagal memuat detail order.");
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Pemantauan Order
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Pantau semua transaksi order. Hanya-baca.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={status}
          onChange={(e) => setParam("status", e.target.value)}
          className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
        >
          {ORDER_STATUSES.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          value={paymentMethod}
          onChange={(e) => setParam("payment_method", e.target.value)}
          className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
        >
          <option value="">Semua metode</option>
          <option value="cash">Tunai</option>
          <option value="xendit">Xendit (DP)</option>
        </select>

        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={flagged === "1"}
            onChange={(e) => setParam("flagged", e.target.checked ? "1" : "")}
            className="accent-brand"
          />
          Hanya bermasalah
          <Flag size={13} className="text-danger" />
        </label>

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
            placeholder="Kode order..."
            className="h-9 w-36 rounded-btn border border-line bg-canvas px-3 text-sm font-mono placeholder:text-ink-300 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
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
          Tidak ada order ditemukan.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Mitra</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3">Dibuat</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((order) => (
                  <tr key={order.id} className="hover:bg-surface">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-ink-900">
                          {order.code}
                        </span>
                        {order.flags?.length > 0 && (
                          <Flag
                            size={12}
                            className="shrink-0 text-danger"
                            aria-label="Order bermasalah"
                          />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {order.customer_name ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {order.partner_name ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink-900">
                      {formatRupiah(order.total)}
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {order.payment_method === "xendit"
                        ? "DP Xendit"
                        : "Tunai"}
                    </td>
                    <td className="px-4 py-3 text-ink-500">
                      {formatWibDateTime(order.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        className="h-8 gap-1 px-2.5 text-xs"
                        onClick={() => openDetail(order.id)}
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

      {/* Drawer detail order */}
      {selectedId !== null && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-ink-900/45 sm:items-center sm:p-4"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-canvas shadow-float sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">
                Detail Order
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
                <div className="h-64 animate-pulse rounded-2xl bg-surface" />
              )}
              {detailError && <Alert variant="error">{detailError}</Alert>}
              {detail && <OrderDetailContent order={detail} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderDetailContent({ order }) {
  const FLAG_LABELS_LOCAL = {
    flagged: "Ditandai untuk ditinjau",
    no_customer_proof: "Selesai tanpa bukti Customer",
    partner_far_from_location: "Mitra jauh dari lokasi saat memulai",
  };

  return (
    <div className="flex flex-col gap-5 text-sm">
      {order.flags?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {order.flags.map((f) => (
            <span
              key={f}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-2.5 py-1 text-xs font-semibold text-danger"
            >
              <Flag size={11} />
              {FLAG_LABELS_LOCAL[f] ?? f}
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field
          label="Kode"
          value={<span className="font-mono font-semibold">{order.code}</span>}
        />
        <Field
          label="Status"
          value={<AdminStatusBadge status={order.status} />}
        />
        <Field
          label="Metode"
          value={order.payment_method === "xendit" ? "DP Xendit" : "Tunai"}
        />
        <Field label="Customer" value={order.customer_name} />
        <Field label="Mitra" value={order.partner_name} />
        <Field label="Layanan" value={order.service_title} />
        <Field
          label="Total"
          value={
            <span className="tabular-nums font-semibold">
              {formatRupiah(order.total)}
            </span>
          }
        />
        <Field
          label="DP"
          value={
            <span className="tabular-nums">
              {formatRupiah(order.dp_amount)}
            </span>
          }
        />
        <Field
          label="Komisi"
          value={
            <span className="tabular-nums">
              {formatRupiah(order.commission_amount)}
            </span>
          }
        />
        <Field
          label="Dijadwalkan"
          value={formatWibDateTime(order.scheduled_at)}
        />
        <Field
          label="ETA tiba"
          value={
            order.eta_arrival_at ? formatWibDateTime(order.eta_arrival_at) : "-"
          }
        />
        <Field label="Dibuat" value={formatWibDateTime(order.created_at)} />
      </div>

      {order.location && (
        <section>
          <p className="mb-2 text-xs font-bold text-ink-700">Lokasi</p>
          <p className="text-ink-700">
            {[
              order.location.address_detail,
              order.location.village_name,
              order.location.district_name,
              order.location.regency_name,
              order.location.province_name,
            ]
              .filter(Boolean)
              .join(", ") || "-"}
          </p>
        </section>
      )}

      {order.refund && (
        <section className="rounded-btn bg-brand-light p-3">
          <p className="text-xs font-bold text-danger">Refund</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Field
              label="Status"
              value={<AdminStatusBadge status={order.refund.status} />}
            />
            <Field
              label="Nominal"
              value={
                <span className="tabular-nums">
                  {formatRupiah(order.refund.amount)}
                </span>
              }
            />
            {order.refund.admin_reference && (
              <Field
                label="Referensi manual"
                value={order.refund.admin_reference}
              />
            )}
            {order.refund.failure_reason && (
              <Field label="Alasan gagal" value={order.refund.failure_reason} />
            )}
          </div>
        </section>
      )}

      {/* Foto Bukti Pelaksanaan (Customer, Mitra, dan Klaim — Butir 14) */}
      <section>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink-700">
            <Camera
              size={14}
              strokeWidth={2}
              className="text-link"
              aria-hidden="true"
            />
            Foto Bukti Pelaksanaan
          </p>
          {order.proofs?.length > 0 && (
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-ink-700">
              {order.proofs.length} foto
            </span>
          )}
        </div>

        {!order.proofs?.length ? (
          <div className="rounded-2xl bg-surface p-4 text-center text-xs font-medium text-ink-500">
            Belum ada foto bukti
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {[
              {
                key: "customer",
                title: "Foto Bukti dari Customer",
                badgeClass: "bg-link-light text-link-dark",
                items: order.proofs.filter((p) => p.kind === "customer_work"),
              },
              {
                key: "partner",
                title: "Foto Bukti dari Mitra",
                badgeClass: "bg-success/10 text-success",
                items: order.proofs.filter(
                  (p) => p.kind === "partner_completion",
                ),
              },
              {
                key: "claim",
                title: "Foto Bukti Klaim",
                badgeClass: "bg-brand-light text-danger",
                items: order.proofs.filter(
                  (p) =>
                    p.kind !== "customer_work" &&
                    p.kind !== "partner_completion",
                ),
              },
            ]
              .filter((group) => group.items.length > 0)
              .map((group) => (
                <div key={group.key} className="rounded-2xl bg-surface p-3.5">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${group.badgeClass}`}
                    >
                      {group.title}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-ink-500">
                      {group.items.length} berkas
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {group.items.map((proof, idx) => (
                      <div
                        key={proof.id}
                        className="flex flex-col gap-1.5 rounded-xl bg-canvas p-2 shadow-sm"
                      >
                        <AdminMediaViewer
                          fileUrl={proof.file_url}
                          mime={proof.mime || "image/webp"}
                          label={`${group.title} #${idx + 1}`}
                          compact
                        />
                        <div className="px-1">
                          <p className="truncate text-xs font-semibold text-ink-900">
                            Diunggah oleh{" "}
                            {proof.uploader_name ??
                              (proof.uploader_role === "customer"
                                ? "Customer"
                                : "Mitra")}
                          </p>
                          <p className="text-[11px] text-ink-500">
                            {formatWibDateTime(proof.created_at)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {order.status_history?.length > 0 && (
        <section>
          <p className="mb-2 text-xs font-bold text-ink-700">Riwayat Status</p>
          <ol className="flex flex-col gap-1.5">
            {order.status_history.map((h, i) => (
              <li
                key={i}
                className="flex items-center gap-2 text-xs text-ink-700"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink-300" />
                <AdminStatusBadge status={h.status} />
                <span className="text-ink-500">
                  {formatWibDateTime(h.created_at)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <p className="text-xs font-semibold text-ink-500">{label}</p>
      <p className="mt-0.5 text-ink-900">{value ?? "-"}</p>
    </div>
  );
}
