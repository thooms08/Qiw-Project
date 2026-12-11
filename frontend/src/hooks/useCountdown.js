import { useEffect, useState } from 'react';

/**
 * Hitung mundur ke waktu target ISO string atau Date.
 * Mengembalikan { totalSeconds, minutes, seconds, isExpired, label }.
 * Update setiap detik selama komponen terpasang.
 */
export function useCountdown(targetIso) {
  const getRemaining = () => {
    if (!targetIso) return 0;
    return Math.max(0, Math.floor((new Date(targetIso).getTime() - Date.now()) / 1000));
  };

  const [totalSeconds, setTotalSeconds] = useState(getRemaining);

  useEffect(() => {
    if (!targetIso) return;
    setTotalSeconds(getRemaining());
    const id = setInterval(() => {
      const remaining = getRemaining();
      setTotalSeconds(remaining);
      if (remaining === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  const isExpired = totalSeconds === 0;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const label = isExpired
    ? 'Waktu habis'
    : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return { totalSeconds, minutes, seconds, isExpired, label };
}
