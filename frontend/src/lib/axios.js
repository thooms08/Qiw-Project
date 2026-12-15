import axios from 'axios';

const api = axios.create({
  // Di dev, request lewat proxy Vite (lihat vite.config.js).
  // Di produksi, VITE_API_URL di-set ke domain backend.
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true,
});

// Sertakan token dari localStorage + header umum di setiap request
api.interceptors.request.use((config) => {
  config.headers.Accept = 'application/json';
  config.headers['X-Requested-With'] = 'XMLHttpRequest';
  // Lewati halaman interstitial ngrok (hanya aktif di dev via ngrok, diabaikan di produksi)
  config.headers['ngrok-skip-browser-warning'] = '1';

  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Tangani 401 secara global — bersihkan sesi.
// Kecuali request login (kredensial salah), biarkan halaman login menampilkan errornya.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_token_expires_at');
      localStorage.removeItem('auth_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
