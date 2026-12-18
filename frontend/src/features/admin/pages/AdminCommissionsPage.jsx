import { useEffect, useState } from "react";
import {
  getAdminDashboardRequest,
  getAdminOrdersRequest,
} from "../api";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatRupiah, formatWibDateTime } from "../../../lib/format";

const PER_PAGE = 20;

export default function AdminCommissionsPage() {
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [summaryReload, setSummaryReload] = useState(0);
  const [result, setResult] = useState(null);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [ordersReload, setOrdersReload] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    getAdminDashboardRequest()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setSummaryError("Gagal memuat total komisi platform.");
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [summaryReload]);

  useEffect(() => {
    let active = true;
    getAdminOrdersRequest({
      status: "completed",
      page,
      per_page: PER_PAGE,
    })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active) setOrdersError("Gagal memuat rincian komisi.");
      })
      .finally(() => {
        if (active) setOrdersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, ordersReload]);

  const retrySummary = () => {
    setSummaryLoading(true);
    setSummaryError("");
    setSummaryReload((current) => current + 1);
  };

  const retryOrders = () => {
    setOrdersLoading(true);
    setOrdersError("");
    setOrdersReload((current) => current + 1);
  };

  const changePage = (nextPage) => {
    setOrdersLoading(true);
    setOrdersError("");
    setPage(nextPage);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Komisi Platform
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Rekap komisi dari order yang sudah selesai beserta rincian per order.
        </p>
      </div>

      {summaryError && (
        <div className="flex flex-col gap-3">
          <Alert variant="error">{summaryError}</Alert>
          <div>
            <Button variant="secondary" onClick={retrySummary}>
              Coba lagi
            </Button>
          </div>
        </div>
      )}

      {summaryLoading ? (
        <div className="h-32 animate-pulse rounded-2xl bg-canvas" />
      ) : (
        <section className="rounded-2xl bg-canvas p-5 shadow-sm">
          <p className="text-xs font-semibold text-ink-500">
            Total komisi terkumpul
          </p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-ink-900">
            {formatRupiah(Number(summary?.total_commission_amount ?? 0))}
          </p>
          <p className="mt-1 text-xs text-ink-500">
            Dari {Number(summary?.completed_orders_count ?? 0)} order selesai
          </p>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-bold text-ink-900">Rincian Komisi</h2>
          <p className="mt-1 text-xs text-ink-500">
            Nilai komisi mengikuti persentase yang tercatat pada setiap order.
          </p>
        </div>

        {ordersError && (
          <div className="flex flex-col gap-3">
            <Alert variant="error">{ordersError}</Alert>
            <div>
              <Button variant="secondary" onClick={retryOrders}>
                Coba lagi
              </Button>
            </div>
          </div>
        )}

        {ordersLoading ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-14 animate-pulse rounded-2xl bg-canvas"
              />
            ))}
          </div>
        ) : !result?.data?.length ? (
          <div className="rounded-2xl bg-canvas p-10 text-center text-sm text-ink-500 shadow-sm">
            Belum ada komisi dari order selesai.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Layanan</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Mitra</th>
                    <th className="px-4 py-3 text-right">Total order</th>
                    <th className="px-4 py-3 text-right">Komisi</th>
                    <th className="px-4 py-3">Metode</th>
                    <th className="px-4 py-3">Dibuat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {result.data.map((order) => (
                    <tr key={order.id} className="hover:bg-surface">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink-900">
                        {order.code}
                      </td>
                      <td className="px-4 py-3 text-ink-700">
                        {order.service_title ?? "-"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-700">
                        {order.customer_name ?? "-"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-700">
                        {order.partner_name ?? "-"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-ink-700">
                        {formatRupiah(order.total)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <p className="font-semibold tabular-nums text-success">
                          {formatRupiah(order.commission_amount)}
                        </p>
                        <p className="text-xs text-ink-500">
                          {order.commission_rate}% dari total
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-700">
                        {order.payment_method === "xendit"
                          ? "DP Xendit"
                          : "Tunai"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-500">
                        {formatWibDateTime(order.created_at)}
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
                    onClick={() => changePage(page - 1)}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={page >= result.meta.last_page}
                    onClick={() => changePage(page + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
