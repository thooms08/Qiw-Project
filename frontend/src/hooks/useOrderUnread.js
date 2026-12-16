import { useCallback, useEffect, useState } from 'react';
import api from '../lib/axios';
import { getEcho } from '../lib/echo';
import { useAuth } from '../features/auth/AuthContext';

/**
 * Badge angka pesanan realtime untuk navigasi Mitra & Customer (Butir 7 & 9).
 *
 * Definisi angka:
 * - Mitra    : jumlah pesanan baru yang menunggu konfirmasi (`waiting_confirmation`, tab `new`).
 * - Customer : jumlah pesanan pada tab `pending` (`waiting_payment` dan `waiting_confirmation`).
 *
 * Mekanisme realtime:
 * - Mengambil nilai awal saat aplikasi dibuka.
 * - Mendengarkan event `.NewOrderReceived` dan `.OrderStatusChanged` di private channel `user.{id}` via Echo.
 * - Sinkronisasi ulang otomatis saat koneksi Pusher pulih (`connected`), browser online, tab aktif kembali,
 *   serta event lokal `qiw:order-changed` (plus fallback interval 60 detik).
 */
export function useOrderUnread() {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    if (!user || (user.role !== 'partner' && user.role !== 'customer')) return;

    const isPartner = user.role === 'partner';
    const endpoint = isPartner
      ? '/partner/orders?tab=new&page=1'
      : '/orders?tab=pending&page=1';

    api
      .get(endpoint)
      .then(({ data }) => {
        const count = isPartner
          ? (data?.counts?.new ?? data?.meta?.total ?? data?.data?.length ?? 0)
          : (data?.counts?.pending ?? data?.meta?.total ?? data?.data?.length ?? 0);
        setUnread(Number(count) || 0);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user?.id || (user.role !== 'partner' && user.role !== 'customer')) {
      setUnread(0);
      return undefined;
    }

    refresh();

    // Realtime via Echo private channel user.{id}
    let channel = null;
    let pusherConn = null;
    const onOrderEvent = () => refresh();

    try {
      const echo = getEcho();
      if (echo) {
        channel = echo.private(`user.${user.id}`);
        channel.listen('.NewOrderReceived', onOrderEvent);
        channel.listen('.OrderStatusChanged', onOrderEvent);

        pusherConn = echo.connector?.pusher?.connection;
        pusherConn?.bind('connected', onOrderEvent);
      }
    } catch {
      // Tetap berjalan dengan fallback polling jika Echo belum siap
    }

    // Sinkronisasi saat jaringan pulih, tab kembali aktif, atau perubahan dari tab yang sama
    const onOnline = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const onLocalOrderChange = () => refresh();

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('qiw:order-changed', onLocalOrderChange);

    const timer = window.setInterval(refresh, 60_000);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('qiw:order-changed', onLocalOrderChange);
      channel?.stopListening('.NewOrderReceived', onOrderEvent);
      channel?.stopListening('.OrderStatusChanged', onOrderEvent);
      pusherConn?.unbind('connected', onOrderEvent);
    };
  }, [user?.id, user?.role, refresh]);

  return { unread, refresh };
}
