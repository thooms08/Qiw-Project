import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { getCustomerOrdersRequest } from "../api";
import OrderCard from "../components/OrderCard";

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "traveling", label: "Perjalanan" },
  { key: "processing", label: "Diproses" },
  { key: "completed", label: "Selesai" },
  { key: "history", label: "Riwayat" },
];

export default function CustomerOrdersPage() {
  const [activeTab, setActiveTab] = useState("pending");
  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const abortRef = useRef(null);

  const loadOrders = (tab, pg) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    getCustomerOrdersRequest(tab, pg)
      .then((data) => {
        setOrders(pg === 1 ? data.data : (prev) => [...prev, ...data.data]);
        setLastPage(data.meta.last_page);
        if (data.counts) setCounts(data.counts);
      })
      .catch((err) => {
        if (err.name !== "CanceledError") {
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setPage(1);
    setOrders([]);
    loadOrders(activeTab, 1);
  }, [activeTab]);

  const loadMore = () => {
    const next = page + 1;
    setPage(next);
    loadOrders(activeTab, next);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-6">
      <h1 className="mb-4 text-xl font-extrabold tracking-tight text-ink-900">
        Pesanan
      </h1>

      {/* Tab scroll horizontal */}
      <div className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 pb-3">
        {TABS.map((tab) => {
          const count = counts[tab.key] ?? 0;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-all active:scale-95 ${active ? "bg-ink-900 text-white" : "bg-surface text-ink-700 hover:bg-line"}`}
            >
              {tab.label}
              {count > 0 && (
                <span
                  className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold ${active ? "bg-white/20 text-white" : "bg-brand text-white"}`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Daftar */}
      <div className="flex flex-col gap-3">
        {loading && orders.length === 0 ? (
          [1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl bg-surface"
            />
          ))
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <svg
              width="80"
              height="60"
              viewBox="0 0 80 60"
              fill="none"
              aria-hidden="true"
            >
              <rect x="8" y="8" width="64" height="44" rx="10" fill="#EFF5FF" />
              <rect
                x="20"
                y="20"
                width="40"
                height="6"
                rx="3"
                fill="#1F5FD6"
                opacity="0.4"
              />
              <rect x="20" y="32" width="28" height="4" rx="2" fill="#BDBDBD" />
            </svg>
            <p className="text-base font-bold text-ink-900">
              Belum ada pesanan
            </p>
            <p className="max-w-xs text-sm text-ink-500">
              Pesanan kamu di tab ini akan muncul di sini.
            </p>
          </div>
        ) : (
          orders.map((order) => (
            <OrderCard
              key={order.code}
              order={order}
              basePath="/beranda/pesanan"
            />
          ))
        )}

        {!loading && page < lastPage && (
          <button
            type="button"
            onClick={loadMore}
            className="h-11 w-full rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
          >
            Muat lebih banyak
          </button>
        )}
        {loading && orders.length > 0 && (
          <div className="flex justify-center py-4">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
          </div>
        )}
      </div>
    </div>
  );
}
