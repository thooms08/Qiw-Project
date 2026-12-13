import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import BottomSheet from './BottomSheet';
import {
  getNotificationsRequest,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
} from '../../features/notifications/api';
import { formatWibDateTime } from '../../lib/format';
import { getEcho } from '../../lib/echo';
import { useAuth } from '../../features/auth/AuthContext';

export default function NotificationBell({ className = '' }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    getNotificationsRequest()
      .then((res) => {
        setNotifications(res.notifications ?? []);
        setUnreadCount(res.unread_count ?? 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 60000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const echo = getEcho();
    if (!echo) return undefined;

    const channel = echo.private(`user.${user.id}`);
    channel.listen('.UserNotificationCreated', (payload) => {
      setNotifications((prev) => [payload, ...prev.slice(0, 24)]);
      setUnreadCount((c) => c + 1);
    });

    return () => {
      channel.stopListening('.UserNotificationCreated');
    };
  }, [user?.id]);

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
      setNotifications((prev) =>
        prev.map((n) => (n.id === id && !n.read_at ? { ...n, read_at: new Date().toISOString() } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Abaikan kegagalan ringan
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsReadRequest();
      setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
      setUnreadCount(0);
    } catch {
      // Abaikan kegagalan ringan
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Notifikasi"
        className={`relative flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 transition-colors hover:bg-line active:scale-95 ${className}`}
      >
        <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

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
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-surface" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-semibold text-ink-700">Belum ada notifikasi</p>
            <p className="mt-1 text-xs text-ink-500">Pembaruan status akun dan bukti akan muncul di sini.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {notifications.map((item) => {
              const isUnread = !item.read_at;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => isUnread && handleMarkRead(item.id)}
                  className={`flex flex-col gap-1 rounded-2xl p-3.5 text-left transition-colors ${
                    isUnread ? 'bg-link-light' : 'bg-surface'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-ink-900">{item.title}</p>
                    {isUnread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />}
                  </div>
                  <p className="text-sm leading-relaxed text-ink-700">{item.message}</p>
                  <p className="text-xs text-ink-500">{formatWibDateTime(item.created_at)}</p>
                </button>
              );
            })}
          </div>
        )}
      </BottomSheet>
    </>
  );
}
