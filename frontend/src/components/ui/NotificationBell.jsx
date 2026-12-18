import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Bell, CheckCheck, Clock, Package, X } from "lucide-react";
import BottomSheet from "./BottomSheet";
import {
  getNotificationsRequest,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
} from "../../features/notifications/api";
import { formatRupiah, formatWibDateTime } from "../../lib/format";
import { getEcho } from "../../lib/echo";
import { useAuth } from "../../features/auth/AuthContext";

const ORDER_STATUS_LABEL = {
  waiting_payment: "Menunggu pembayaran",
  waiting_confirmation: "Menunggu konfirmasi Mitra",
  on_the_way: "Mitra dalam perjalanan",
  partner_arrived: "Mitra sudah tiba",
  waiting_duration_approval: "Menunggu persetujuan durasi",
  in_progress: "Sedang dikerjakan",
  completed: "Selesai",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

export default function NotificationBell({
  className = "",
  variant = "default",
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const modalCloseBtnRef = useRef(null);
  const previousFocusRef = useRef(null);

  const load = useCallback(() => {
    if (!user?.id) return;
    getNotificationsRequest()
      .then((res) => {
        setNotifications(res.notifications ?? []);
        setUnreadCount(res.unread_count ?? 0);
      })
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const echo = getEcho();
    if (!echo) return undefined;

    const channel = echo.private(`user.${user.id}`);
    channel.listen(".UserNotificationCreated", (payload) => {
      setNotifications((prev) => [payload, ...prev.slice(0, 24)]);
      setUnreadCount((c) => c + 1);
    });

    const conn = echo.connector?.pusher?.connection;
    const onConnected = () => load();
    conn?.bind("connected", onConnected);

    return () => {
      channel.stopListening(".UserNotificationCreated");
      conn?.unbind("connected", onConnected);
    };
  }, [user?.id, load]);

  useEffect(() => {
    if (!selected) return undefined;
    previousFocusRef.current = document.activeElement;
    window.requestAnimationFrame(() => modalCloseBtnRef.current?.focus());

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setSelected(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (
        previousFocusRef.current &&
        typeof previousFocusRef.current.focus === "function"
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [selected]);

  const handleOpen = () => {
    setOpen(true);
    setLoading(true);
    getNotificationsRequest()
      .then((res) => {
        setNotifications(res.notifications ?? []);
        setUnreadCount(res.unread_count ?? 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const handleMarkRead = async (id) => {
    try {
      await markNotificationReadRequest(id);
      const nowIso = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id && !n.read_at ? { ...n, read_at: nowIso } : n,
        ),
      );
      setSelected((prev) =>
        prev && prev.id === id && !prev.read_at
          ? { ...prev, read_at: nowIso }
          : prev,
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {}
  };

  const handleSelectNotification = (item) => {
    setSelected(item);
    if (!item.read_at) {
      handleMarkRead(item.id);
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsReadRequest();
      const nowIso = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, read_at: n.read_at ?? nowIso })),
      );
      setUnreadCount(0);
    } catch {}
  };

  const resolveAction = (item) => {
    if (!item) return null;
    const orderCode = item.order_summary?.code ?? item.data?.order_code;
    const isPartner = user?.role === "partner";

    if (orderCode) {
      return {
        label: "Lihat pesanan",
        to: isPartner
          ? `/partner/pesanan/${orderCode}`
          : `/beranda/pesanan/${orderCode}`,
      };
    }
    if (item.type?.includes("withdrawal")) {
      return {
        label: isPartner ? "Lihat saldo" : "Tinjau penarikan",
        to: isPartner ? "/partner/saldo" : "/admin/penarikan",
      };
    }
    if (
      item.type?.includes("address") ||
      item.type?.includes("proof") ||
      item.type?.includes("profile")
    ) {
      return {
        label: "Buka profil",
        to: isPartner ? "/partner/profil" : "/beranda/profil",
      };
    }
    if (item.type?.includes("registration")) {
      return {
        label: "Lihat status pendaftaran",
        to: "/partner/status",
      };
    }
    return null;
  };

  const action = resolveAction(selected);

  const buttonStyle =
    variant === "hero"
      ? "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-all hover:bg-white/25 active:scale-95 sm:h-10 sm:w-10"
      : "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 transition-colors hover:bg-line active:scale-95";

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label={
          unreadCount > 0
            ? `Notifikasi (${unreadCount} belum dibaca)`
            : "Notifikasi"
        }
        className={`${buttonStyle} ${className}`}
      >
        <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            className={`absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${
              variant === "hero"
                ? "bg-accent text-accent-dark ring-2 ring-brand"
                : "bg-brand text-white"
            }`}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Daftar notifikasi */}
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Notifikasi"
        footer={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={handleMarkAll}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-btn bg-link-light text-sm font-semibold text-link-dark transition-colors hover:bg-link-soft active:scale-95"
            >
              <CheckCheck size={16} strokeWidth={2} aria-hidden="true" />
              Tandai semua sudah dibaca
            </button>
          ) : null
        }
      >
        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-2xl bg-surface"
              />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-semibold text-ink-700">
              Belum ada notifikasi
            </p>
            <p className="mt-1 text-xs text-ink-500">
              Pembaruan status pesanan, akun, dan bukti akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {notifications.map((item) => {
              const isUnread = !item.read_at;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNotification(item)}
                  className={`flex flex-col gap-1 rounded-2xl p-3.5 text-left transition-colors active:scale-[0.99] ${
                    isUnread
                      ? "bg-link-light hover:bg-link-soft/60"
                      : "bg-surface hover:bg-line/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-ink-900">
                      {item.title}
                    </p>
                    {isUnread && (
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand"
                        aria-label="Belum dibaca"
                      />
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm leading-relaxed text-ink-700">
                    {item.message}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <p className="text-xs text-ink-500">
                      {formatWibDateTime(item.created_at)}
                    </p>
                    <span className="text-xs font-semibold text-link">
                      Detail
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </BottomSheet>

      {/* Modal detail notifikasi (aksesibel: tombol tutup, ESC, klik backdrop) */}
      <AnimatePresence>
        {selected && (
          <motion.div
            key="notif-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notif-detail-title"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-[70] flex items-end justify-center bg-ink-900/50 p-0 sm:items-center sm:p-4"
          >
            <motion.div
              initial={
                reduceMotion ? false : { opacity: 0, y: 20, scale: 0.98 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 16, scale: 0.98 }
              }
              transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl bg-canvas p-6 shadow-float sm:rounded-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-link-light text-link-dark">
                    <Bell size={18} strokeWidth={1.85} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="notif-detail-title"
                      className="text-base font-extrabold tracking-tight text-ink-900"
                    >
                      {selected.title}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-500">
                      <Clock size={12} strokeWidth={2} aria-hidden="true" />
                      {formatWibDateTime(selected.created_at)}
                    </p>
                  </div>
                </div>
                <button
                  ref={modalCloseBtnRef}
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Tutup detail notifikasi"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 transition-colors hover:bg-line active:scale-95"
                >
                  <X size={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>

              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-700">
                {selected.message}
              </p>

              {/* Ringkasan pesanan terkait bila ada */}
              {selected.order_summary && (
                <div className="mt-4 rounded-2xl bg-surface p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-ink-700">
                      <Package
                        size={14}
                        strokeWidth={2}
                        className="text-link"
                        aria-hidden="true"
                      />
                      Pesanan #{selected.order_summary.code}
                    </span>
                    <span className="rounded-full bg-link-light px-2.5 py-0.5 text-[11px] font-bold text-link-dark">
                      {ORDER_STATUS_LABEL[selected.order_summary.status] ??
                        selected.order_summary.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-ink-900">
                    {selected.order_summary.service_title}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-ink-500">
                    Total {formatRupiah(selected.order_summary.total)}
                  </p>
                </div>
              )}

              <div className="mt-6 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 transition-colors hover:bg-line active:scale-95"
                >
                  Tutup
                </button>
                {action && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(null);
                      setOpen(false);
                      navigate(action.to);
                    }}
                    className="flex h-11 flex-[1.4] items-center justify-center gap-1.5 rounded-btn bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:scale-95"
                  >
                    <span>{action.label}</span>
                    <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
