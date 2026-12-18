import { useEffect, useRef, useState } from "react";
import { getPartnerOrdersRequest } from "../api";
import OrderCard from "../components/OrderCard";

const TABS = [
  { key: "new", label: "Pesanan Baru" },
  { key: "traveling", label: "Perjalanan" },
  { key: "processing", label: "Dikerjakan" },
  { key: "history", label: "Riwayat" },
];

export default function PartnerOrdersPage() {
  const [activeTab, setActiveTab] = useState("new");
  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);

  const loadOrders = (tab, pg) => {
    setLoading(true);
    getPartnerOrdersRequest(tab, pg)
      .then((data) => {
        setOrders(pg === 1 ? data.data : (prev) => [...prev, ...data.data]);
        setLastPage(data.meta.last_page);
        if (data.counts) setCounts(data.counts);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setPage(1);
    setOrders([]);
    loadOrders(activeTab, 1);
  }, [activeTab]);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-6">
      <h1 className="mb-4 text-xl font-extrabold tracking-tight text-ink-900">
        Pesanan Masuk
      </h1>

      <div className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 pb-3">
        {TABS.map((tab) => {
          const count = counts[tab.key] ?? 0;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-all ${active ? "bg-ink-900 text-white" : "bg-surface text-ink-700 hover:bg-line"}`}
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
            <p className="text-base font-bold text-ink-900">
              Belum ada pesanan
            </p>
            <p className="max-w-xs text-sm text-ink-500">
              Pesanan masuk akan muncul di sini.
            </p>
          </div>
        ) : (
          orders.map((order) => (
            <OrderCard
              key={order.code}
              order={order}
              basePath="/partner/pesanan"
              isPartner
            />
          ))
        )}

        {!loading && page < lastPage && (
          <button
            onClick={() => {
              const n = page + 1;
              setPage(n);
              loadOrders(activeTab, n);
            }}
            className="h-11 w-full rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
          >
            Muat lebih banyak
          </button>
        )}
      </div>
    </div>
  );
}
