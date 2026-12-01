import { useCallback, useEffect, useRef, useState } from 'react';

const CHOICE_KEY = 'qiw_location_choice';

/**
 * Hook izin lokasi customer.
 *
 * status:
 * - 'idle'          : belum ada koordinat & belum pernah diminta
 * - 'requesting'    : sedang meminta izin
 * - 'granted'       : koordinat tersedia
 * - 'denied'        : ditolak pengguna (bisa minta lagi)
 * - 'unavailable'   : tidak didukung / gagal / timeout
 */
export function useGeolocation() {
  const [status, setStatus] = useState('idle');
  const [coords, setCoords] = useState(null);
  const [shouldShowPrompt, setShouldShowPrompt] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setStatus('unavailable');
      return;
    }

    const choice = localStorage.getItem(CHOICE_KEY);
    if (choice === 'granted') {
      requestPosition(true);
    } else if (choice === 'denied') {
      setStatus('denied');
    } else {
      // Belum pernah ditanya: tampilkan popup sekali di beranda
      setShouldShowPrompt(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestPosition = useCallback((silent = false) => {
    if (!('geolocation' in navigator)) {
      setStatus('unavailable');
      return Promise.resolve(null);
    }

    if (!silent) asked.current = true;
    setStatus('requesting');

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setCoords(next);
          setStatus('granted');
          localStorage.setItem(CHOICE_KEY, 'granted');
          setShouldShowPrompt(false);
          resolve(next);
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) {
            localStorage.setItem(CHOICE_KEY, 'denied');
            setStatus('denied');
          } else {
            // POSITION_UNAVAILABLE / TIMEOUT
            setStatus('unavailable');
          }
          setShouldShowPrompt(false);
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
    });
  }, []);

  const decline = useCallback(() => {
    localStorage.setItem(CHOICE_KEY, 'denied');
    setShouldShowPrompt(false);
    setStatus('denied');
  }, []);

  return { status, coords, shouldShowPrompt, request: requestPosition, decline };
}
