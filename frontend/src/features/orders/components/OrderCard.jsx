import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import OrderStatusBadge from "./OrderStatusBadge";
import { formatRupiah } from "../../../lib/format";

export default function OrderCard({
  order,
  basePath = "/beranda/pesanan",
  isPartner = false,
}) {
  const displayName = isPartner
    ? (order.customer?.name ?? "Customer")
    : (order.partner?.name ?? "Mitra");

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
    >
      <Link
        to={`${basePath}/${order.code}`}
        className="flex items-center gap-3 rounded-2xl bg-canvas p-4 shadow-sm transition-all hover:shadow active:scale-[0.99]"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-bold text-ink-900">
              {order.service_title}
            </p>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-0.5 text-xs text-ink-500">{displayName}</p>
          {!isPartner &&
            order.status === "rejected" &&
            order.cancel_reason_text && (
              <p className="mt-1.5 rounded-btn bg-brand-light px-2.5 py-1.5 text-xs font-medium text-danger">
                {order.cancel_reason_text}
              </p>
            )}
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-ink-900">
              {formatRupiah(order.total)}
            </span>
            <span className="text-xs text-ink-500">
              {order.payment_method === "xendit" ? "DP Xendit" : "Tunai"}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-300">{order.code}</p>
        </div>
        <ChevronRight
          size={18}
          strokeWidth={2}
          className="shrink-0 text-ink-300"
          aria-hidden="true"
        />
      </Link>
    </motion.div>
  );
}
