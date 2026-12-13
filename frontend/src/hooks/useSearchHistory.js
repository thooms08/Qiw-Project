import { useCallback, useState } from 'react';

const STORAGE_KEY_PREFIX = 'qiw_search_history';
const MAX_ITEMS = 8;

function getStorageKey(userId) {
  return userId ? `${STORAGE_KEY_PREFIX}_${userId}` : STORAGE_KEY_PREFIX;
}

function readHistory(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === 'string' && item.trim().length > 0).slice(0, MAX_ITEMS)
      : [];
  } catch {
    return [];
  }
}

function writeHistory(storageKey, items) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // Abaikan jika storage penuh atau diblokir
  }
}

/**
 * Hook riwayat pencarian lokal per pengguna.
 * Menyimpan hingga 8 kata kunci terbaru (deduplikasi case-insensitive).
 */
export function useSearchHistory(userId) {
  const storageKey = getStorageKey(userId);
  const [history, setHistory] = useState(() => readHistory(storageKey));

  const addHistory = useCallback(
    (rawTerm) => {
      const term = (rawTerm ?? '').trim();
      if (term.length < 2) return;
      setHistory((prev) => {
        const lower = term.toLowerCase();
        const filtered = prev.filter((item) => item.toLowerCase() !== lower);
        const next = [term, ...filtered].slice(0, MAX_ITEMS);
        writeHistory(storageKey, next);
        return next;
      });
    },
    [storageKey]
  );

  const removeHistory = useCallback(
    (term) => {
      setHistory((prev) => {
        const lower = term.toLowerCase();
        const next = prev.filter((item) => item.toLowerCase() !== lower);
        writeHistory(storageKey, next);
        return next;
      });
    },
    [storageKey]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Abaikan
    }
  }, [storageKey]);

  return { history, addHistory, removeHistory, clearHistory };
}
