import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getMeRequest, logoutRequest } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('auth_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(true);

  // Verifikasi token saat app pertama kali dimuat
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      setIsLoading(false);
      return;
    }

    // Cek apakah token sudah kedaluwarsa secara lokal sebelum hit server
    const expiresAt = localStorage.getItem('auth_token_expires_at');
    if (expiresAt && Date.now() > new Date(expiresAt).getTime()) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_token_expires_at');
      localStorage.removeItem('auth_user');
      setUser(null);
      setIsLoading(false);
      return;
    }

    getMeRequest()
      .then((userData) => setUser(userData))
      .catch(() => {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_token_expires_at');
        localStorage.removeItem('auth_user');
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback((userData, token, expiresAt) => {
    localStorage.setItem('auth_token', token);
    if (expiresAt) {
      localStorage.setItem('auth_token_expires_at', expiresAt);
    } else {
      localStorage.removeItem('auth_token_expires_at');
    }
    localStorage.setItem('auth_user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Tetap bersihkan sisi client meski request gagal
    } finally {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_token_expires_at');
      localStorage.removeItem('auth_user');
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/** @returns {{ user: object|null, isLoading: boolean, login: Function, logout: Function }} */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
