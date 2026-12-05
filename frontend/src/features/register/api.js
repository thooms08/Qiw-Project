import api from '../../lib/axios';

/** Daftar kategori + jenis pekerjaan (langkah 1). */
export async function getServiceTypesRequest() {
  const { data } = await api.get('/partner/service-types');
  return data;
}

/** Daftar pertanyaan data fisik untuk jenis pekerjaan tertentu. */
export async function getPhysicalQuestionsRequest(serviceTypeId) {
  const { data } = await api.get('/partner/registration/questions', {
    params: { service_type_id: serviceTypeId },
  });
  return data.questions;
}

/** Buat akun Mitra + draft pendaftaran (langkah 2). */
export async function registerPartnerRequest(payload) {
  const { data } = await api.post('/partner/register', payload);
  return data; // { user, token, registration }
}

/** Ambil draft pendaftaran aktif. */
export async function getRegistrationRequest() {
  const { data } = await api.get('/partner/registration');
  return data.registration;
}

/** Simpan langkah 1 (jenis pekerjaan). */
export async function saveStep1Request(payload) {
  const { data } = await api.post('/partner/registration/step1', payload);
  return data.registration;
}

/** Simpan langkah 3 (NIK + alamat KTP). */
export async function saveStep3Request(payload) {
  const { data } = await api.post('/partner/registration/step3', payload);
  return data.registration;
}

/** Simpan langkah 4 (domisili). */
export async function saveStep4Request(payload) {
  const { data } = await api.post('/partner/registration/step4', payload);
  return data.registration;
}

/** Simpan langkah 5 (data fisik). */
export async function saveStep5Request(payload) {
  const { data } = await api.post('/partner/registration/step5', payload);
  return data.registration;
}

/**
 * Unggah satu berkas (langkah 6).
 * @param {'ktp'|'selfie'|'proof_photo'|'proof_video'|'certificate'} kind
 * @param {File} file
 * @param {(pct: number) => void} [onProgress]
 * @param {AbortSignal} [signal]
 */
export async function uploadFileRequest(kind, file, onProgress, signal) {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  const { data } = await api.post('/partner/registration/files', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
    },
    signal,
  });
  return data.file;
}

/** Hapus berkas yang sudah diunggah. */
export async function deleteFileRequest(fileId) {
  await api.delete(`/partner/registration/files/${fileId}`);
}

/** Kirim pendaftaran (langkah 7). */
export async function submitRegistrationRequest() {
  const { data } = await api.post('/partner/registration/submit', { consent: '1' });
  return data.registration;
}

/** Cek NIK (via backend). */
export async function checkNikRequest(nik, signal) {
  const { data } = await api.get('/nik/check', { params: { nik }, signal });
  return data;
}

/** Ambil daftar provinsi. */
export async function getProvincesRequest() {
  const { data } = await api.get('/regions/provinces');
  return data.data ?? [];
}

/** Ambil daftar kabupaten/kota berdasarkan kode provinsi. */
export async function getRegenciesRequest(provinceCode) {
  const { data } = await api.get(`/regions/regencies/${provinceCode}`);
  return data.data ?? [];
}

/** Ambil daftar kecamatan berdasarkan kode kabupaten/kota. */
export async function getDistrictsRequest(regencyCode) {
  const { data } = await api.get(`/regions/districts/${regencyCode}`);
  return data.data ?? [];
}

/** Ambil daftar kelurahan/desa berdasarkan kode kecamatan. */
export async function getVillagesRequest(districtCode) {
  const { data } = await api.get(`/regions/villages/${districtCode}`);
  return data.data ?? [];
}
