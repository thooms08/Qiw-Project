import { useCallback, useEffect, useState } from 'react';
import api from '../lib/axios';
import { useAuth } from '../features/auth/AuthContext';

/**
 * Badge pesanan baru / memerlukan aksi:
 * - Customer: pesanan dalam status awaiting_dp atau traveling (menunggu tindakan)
 * - Mitra: pesanan baru (new) yang belum direspon
 *
 * Poll setiap 60 detik; tidak memakai realtime Echo agar tetap ringan.
 */
export function useOrderUnread() {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    if (!user) return;

    const endpoint =
      user.role === 'partner'
        ? '/partner/orders?tab=new&page=1'
        : '/orders?tab=pending&page=1';

    api
      .get(endpoint)
      .then(({ data }) => {
        // Gunakan total dari meta, bukan panjang array satu halaman
        const count = data?.meta?.total ?? data?.data?.length ?? 0;
        setUnread(count);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;

    refresh();
    const timer = setInterval(refresh, 60_000);
    return () => clearInterval(timer);
  }, [user?.id, refresh]);

  return { unread, refresh };
}
