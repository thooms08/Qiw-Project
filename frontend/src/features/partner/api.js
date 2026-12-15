import api from '../../lib/axios';

/** Ringkasan beranda Mitra. */
export async function getPartnerDashboardRequest() {
  const { data } = await api.get('/partner/dashboard');
  return data;
}

/** Toggle aktif/nonaktif layanan dari beranda. */
export async function togglePartnerServiceRequest(serviceId) {
  const { data } = await api.patch(`/partner/services/${serviceId}/toggle`);
  return data;
}

// ─── CRUD Layanan ────────────────────────────────────────────────────────────

export async function getPartnerServicesRequest() {
  const { data } = await api.get('/partner/my-services');
  return data;
}

export async function getPartnerServiceTypesRequest() {
  const { data } = await api.get('/partner/my-services/types');
  return data;
}

export async function getPartnerServiceRequest(id) {
  const { data } = await api.get(`/partner/my-services/${id}`);
  return data.service;
}

export async function createPartnerServiceRequest(payload) {
  const { data } = await api.post('/partner/my-services', payload);
  return data;
}

export async function updatePartnerServiceRequest(id, payload) {
  const { data } = await api.patch(`/partner/my-services/${id}`, payload);
  return data;
}

export async function deletePartnerServiceRequest(id) {
  const { data } = await api.delete(`/partner/my-services/${id}`);
  return data;
}

export async function uploadServicePhotoRequest(id, file, onProgress) {
  const form = new FormData();
  form.append('photo', file);
  const { data } = await api.post(`/partner/my-services/${id}/photos`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => { if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100)); },
  });
  return data;
}

export async function deleteServicePhotoRequest(id, index) {
  const { data } = await api.delete(`/partner/my-services/${id}/photos`, { data: { index } });
  return data;
}
