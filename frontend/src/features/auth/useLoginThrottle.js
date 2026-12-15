import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'qiw_login_throttle';
const MAX_ATTEMPTS = 5;      // gagal berturut-turut sebelum dikunci
const LOCKOUT_SECONDS = 60;  // lama kunci dalam detik

/**
 * Hook untuk membatasi percobaan login gagal di sisi frontend.
 * State disimpan di localStorage agar tetap berlaku walau halaman di-refresh.
 *
 * Returns:
 *   attempts        — jumlah percobaan gagal saat ini
 *   lockedUntil     — timestamp (ms) sampai kapan dikunci, atau null
 *   secondsLeft     — detik tersisa saat dikunci (0 jika tidak terkunci)
 *   isLocked        — boolean apakah sedang dikunci
 *   recordFailure() — panggil saat login gagal
 *   resetAttempts() — panggil saat login berhasil
 */
export function useLoginThrottle() {
  const readStorage = () => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') ?? { attempts: 0, lockedUntil: null };
    } catch {
      return { attempts: 0, lockedUntil: null };
    }
  };

  const writeStorage = (data) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // localStorage tidak tersedia — abaikan, fitur throttle tidak aktif
    }
  };

  const init = readStorage();
  // Jika kunci sudah kedaluwarsa saat init, bersihkan
  const cleanInit =
    init.lockedUntil && Date.now() >= init.lockedUntil
      ? { attempts: 0, lockedUntil: null }
      : init;

  const [attempts, setAttempts] = useState(cleanInit.attempts);
  const [lockedUntil, setLockedUntil] = useState(cleanInit.lockedUntil);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const timerRef = useRef(null);

  // Hitung countdown setiap detik saat dikunci
  useEffect(() => {
    const tick = () => {
      if (!lockedUntil) { setSecondsLeft(0); return; }
      const left = Math.ceil((lockedUntil - Date.now()) / 1000);
      if (left <= 0) {
        setSecondsLeft(0);
        setLockedUntil(null);
        setAttempts(0);
        writeStorage({ attempts: 0, lockedUntil: null });
        clearInterval(timerRef.current);
      } else {
        setSecondsLeft(left);
      }
    };
    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => clearInterval(timerRef.current);
  }, [lockedUntil]);

  const recordFailure = useCallback(() => {
    const next = attempts + 1;
    if (next >= MAX_ATTEMPTS) {
      const until = Date.now() + LOCKOUT_SECONDS * 1000;
      setAttempts(next);
      setLockedUntil(until);
      writeStorage({ attempts: next, lockedUntil: until });
    } else {
      setAttempts(next);
      setLockedUntil(null);
      writeStorage({ attempts: next, lockedUntil: null });
    }
  }, [attempts]);

  const resetAttempts = useCallback(() => {
    setAttempts(0);
    setLockedUntil(null);
    writeStorage({ attempts: 0, lockedUntil: null });
  }, []);

  return {
    attempts,
    lockedUntil,
    secondsLeft,
    isLocked: Boolean(lockedUntil && Date.now() < lockedUntil),
    attemptsLeft: Math.max(0, MAX_ATTEMPTS - attempts),
    recordFailure,
    resetAttempts,
  };
}
