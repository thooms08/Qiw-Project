import { useCallback, useState } from 'react';
import { getProfileRequest } from '../api';

/**
 * Hook untuk mengambil dan meng-cache profil pengguna.
 * Komponen profil dapat memanggil refresh() setelah simpan berhasil.
 */
export function useProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getProfileRequest();
      setProfile(data);
      return data;
    } catch (err) {
      setError(err?.response?.data?.message ?? 'Gagal memuat profil.');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(() => load(), [load]);

  return { profile, setProfile, loading, error, load, refresh };
}
