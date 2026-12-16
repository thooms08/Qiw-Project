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

/**
 * Buat layanan baru (mendukung lampiran banyak foto sekaligus via multipart/form-data).
 * @param {object} payload
 * @param {File[]} [photoFiles]
 */
export async function createPartnerServiceRequest(payload, photoFiles = []) {
  if (photoFiles && photoFiles.length > 0) {
    const form = new FormData();
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        form.append(key, String(val));
      }
    });
    photoFiles.forEach((file) => {
      form.append('photos[]', file);
    });
    const { data } = await api.post('/partner/my-services', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  }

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

export async function uploadServicePhotosRequest(id, files, onProgress) {
  const form = new FormData();
  const list = Array.isArray(files) ? files : [files];
  list.forEach((file) => form.append('photos[]', file));
  const { data } = await api.post(`/partner/my-services/${id}/photos`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => { if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100)); },
  });
  return data;
}

export async function uploadServicePhotoRequest(id, file, onProgress) {
  return uploadServicePhotosRequest(id, [file], onProgress);
}

export async function deleteServicePhotoRequest(id, index) {
  const { data } = await api.delete(`/partner/my-services/${id}/photos`, { data: { index } });
  return data;
}

// ─── Pengajuan Ubah Alamat Domisili (Butir 8) ───────────────────────────────

export async function getPartnerAddressChangesRequest() {
  const { data } = await api.get('/partner/address-changes');
  return data;
}

export async function submitPartnerAddressChangeRequest(payload) {
  const { data } = await api.post('/partner/address-changes', payload);
  return data;
}

export async function cancelPartnerAddressChangeRequest(id) {
  const { data } = await api.post(`/partner/address-changes/${id}/cancel`);
  return data;
}
