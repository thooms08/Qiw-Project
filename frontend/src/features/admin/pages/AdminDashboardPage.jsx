import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  FileCheck2,
  RotateCcw,
  Users,
  Wallet,
} from "lucide-react";
import { getAdminDashboardRequest } from "../api";
import { formatRupiah } from "../../../lib/format";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminDashboardRequest()
      .then(setSummary)
      .catch(() => setError("Gagal memuat ringkasan dashboard."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cards = summary
    ? [
        {
          title: "Pendaftaran Mitra menunggu",
          value: summary.pending_registrations_count,
          to: "/admin/verifikasi-mitra?status=pending",
          icon: Clock,
          tint: "bg-accent-light text-accent-dark",
          highlight: summary.pending_registrations_count > 0,
        },
        {
          title: "Bukti tambahan menunggu",
          value: summary.pending_proofs_count,
          to: "/admin/bukti-tambahan?status=pending",
          icon: FileCheck2,
          tint: "bg-link-light text-link-dark",
          highlight: summary.pending_proofs_count > 0,
        },
        {
          title: "Customer aktif",
          value: summary.active_customers_count,
          to: "/admin/pengguna?role=customer&status=active",
          icon: Users,
          tint: "bg-link-light text-link-dark",
        },
        {
          title: "Mitra aktif terverifikasi",
          value: summary.active_partners_count,
          to: "/admin/pengguna?role=partner&status=active",
          icon: BadgeCheck,
          tint: "bg-green-50 text-success",
        },
        {
          title: "Order aktif berjalan",
          value: summary.active_orders_count,
          to: "/admin/order",
          icon: Briefcase,
          tint: "bg-link-light text-link-dark",
        },
        {
          title: "Order selesai",
          value: summary.completed_orders_count,
          to: "/admin/order?status=completed",
          icon: CheckCircle2,
          tint: "bg-green-50 text-success",
        },
        {
          title: "Refund manual menunggu",
          value: summary.pending_manual_refunds_count,
          to: "/admin/refund?status=manual",
          icon: RotateCcw,
          tint: "bg-brand-light text-danger",
          highlight: summary.pending_manual_refunds_count > 0,
        },
        {
          title: "Total komisi tercatat",
          value: formatRupiah(summary.total_commission_amount),
          to: "/admin/order?status=completed",
          icon: Wallet,
          tint: "bg-accent-light text-accent-dark",
          isCurrency: true,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Dashboard Admin
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Pantau verifikasi Mitra, aktivitas pesanan, dan status pengembalian
          dana QIW.
        </p>
      </div>

      {error && (
        <div className="flex flex-col gap-3">
          <Alert variant="error">{error}</Alert>
          <div>
            <Button variant="secondary" onClick={load}>
              Coba lagi
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            const inner = (
              <div className="flex h-full flex-col justify-between gap-4 rounded-2xl bg-canvas p-5 shadow-sm transition-all">
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.tint}`}
                  >
                    <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  {card.to && (
                    <ArrowRight
                      size={16}
                      className="text-ink-400"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-ink-500">
                    {card.title}
                  </p>
                  <p
                    className={`mt-1 font-extrabold tracking-tight tabular-nums text-ink-900 ${
                      card.isCurrency ? "text-xl" : "text-2xl"
                    }`}
                  >
                    {card.value}
                  </p>
                </div>
              </div>
            );

            return card.to ? (
              <Link
                key={card.title}
                to={card.to}
                className="block rounded-2xl ring-link transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 active:scale-[0.98]"
              >
                {inner}
              </Link>
            ) : (
              <div key={card.title}>{inner}</div>
            );
          })}
        </div>
      )}
    </div>
  );
}
