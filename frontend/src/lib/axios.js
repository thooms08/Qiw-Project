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

  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Tangani 401 secara global — bersihkan sesi
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
