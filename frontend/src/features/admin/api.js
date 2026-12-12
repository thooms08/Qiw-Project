import api from '../../lib/axios';

export async function getAdminDashboardRequest() {
  const { data } = await api.get('/admin/dashboard');
  return data.summary;
}

export async function getAdminRegistrationsRequest(params = {}) {
  const { data } = await api.get('/admin/registrations', { params });
  return data;
}

export async function getAdminRegistrationDetailRequest(id) {
  const { data } = await api.get(`/admin/registrations/${id}`);
  return data.registration;
}

export async function approveRegistrationRequest(id) {
  const { data } = await api.post(`/admin/registrations/${id}/approve`);
  return data;
}

export async function rejectRegistrationRequest(id, reason) {
  const { data } = await api.post(`/admin/registrations/${id}/reject`, { reason });
  return data;
}

export async function fetchAdminBlobUrl(fileUrl) {
  const normalized = fileUrl.startsWith('/api/') ? fileUrl.slice(4) : fileUrl;
  const response = await api.get(normalized, { responseType: 'blob' });
  return URL.createObjectURL(response.data);
}
