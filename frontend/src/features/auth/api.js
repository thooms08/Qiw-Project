import api from '../../lib/axios';

/**
 * @param {{ email: string, password: string }} credentials
 */
export async function loginRequest(credentials) {
  const response = await api.post('/auth/login', credentials);
  return response.data;
}

export async function registerCustomerRequest(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data;
}

/** Tukar kode sekali pakai dari callback Google dengan token Sanctum. */
export async function googleExchangeRequest(code) {
  const response = await api.post('/auth/google/exchange', { code });
  return response.data;
}

export async function logoutRequest() {
  const response = await api.post('/auth/logout');
  return response.data;
}

export async function getMeRequest() {
  const response = await api.get('/auth/me');
  return response.data;
}
