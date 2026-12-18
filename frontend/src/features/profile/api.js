import api from "../../lib/axios";

/** Ambil profil pengguna yang sedang login. */
export async function getProfileRequest() {
  const { data } = await api.get("/profile");
  return data.profile;
}

/** Perbarui info pribadi (display_name, email, phone_whatsapp). */
export async function updateInfoRequest(payload) {
  const { data } = await api.patch("/profile/info", payload);
  return data;
}

/** Perbarui alamat domisili Mitra. */
export async function updateDomicileRequest(payload) {
  const { data } = await api.patch("/profile/domicile", payload);
  return data;
}

/** Perbarui data fisik Mitra. */
export async function updatePhysicalRequest(payload) {
  const { data } = await api.patch("/profile/physical", payload);
  return data;
}

/** Cek ketersediaan username (debounced AJAX). */
export async function checkUsernameRequest(username, signal) {
  const { data } = await api.get("/profile/username/check", {
    params: { username },
    signal,
  });
  return data;
}

/** Ubah username. */
export async function updateUsernameRequest(username) {
  const { data } = await api.patch("/profile/username", { username });
  return data;
}

/** Ubah password. */
export async function updatePasswordRequest(payload) {
  const { data } = await api.patch("/profile/password", payload);
  return data;
}

export async function verifyCurrentPasswordRequest(currentPassword, signal) {
  const { data } = await api.post(
    "/profile/password/verify-current",
    { current_password: currentPassword },
    { signal },
  );
  return data;
}

/** Buat password pertama untuk akun Google (tanpa password lama). */
export async function setPasswordRequest(payload) {
  const { data } = await api.patch("/profile/set-password", payload);
  return data;
}

/**
 * Unggah/ganti foto profil.
 * @param {File} file
 * @param {(pct: number) => void} [onProgress]
 */
export async function uploadPhotoRequest(file, onProgress) {
  const form = new FormData();
  form.append("photo", file);
  const { data } = await api.post("/profile/photo", form, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => {
      if (onProgress && e.total)
        onProgress(Math.round((e.loaded / e.total) * 100));
    },
  });
  return data;
}

/** Hapus foto profil (Customer saja). */
export async function deletePhotoRequest() {
  const { data } = await api.delete("/profile/photo");
  return data;
}

/** Daftar bukti Mitra. */
export async function getProofsRequest() {
  const { data } = await api.get("/profile/proofs");
  return data;
}

/**
 * Unggah bukti baru.
 * @param {'proof_photo'|'proof_video'|'certificate'} kind
 * @param {File} file
 * @param {string} [title]
 * @param {(pct: number) => void} [onProgress]
 */
export async function uploadProofRequest(kind, file, title, onProgress) {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file);
  if (title) form.append("title", title);
  const { data } = await api.post("/profile/proofs", form, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => {
      if (onProgress && e.total)
        onProgress(Math.round((e.loaded / e.total) * 100));
    },
  });
  return data;
}

/** Hapus bukti. */
export async function deleteProofRequest(proofId) {
  await api.delete(`/profile/proofs/${proofId}`);
}

/** Perbarui lokasi Customer (koordinat + alamat). */
export async function updateLocationRequest(payload) {
  const { data } = await api.patch("/profile/location", payload);
  return data;
}

/** Provinsi. */
export async function getProvincesRequest() {
  const { data } = await api.get("/regions/provinces");
  return data.data ?? [];
}

/** Kabupaten/kota. */
export async function getRegenciesRequest(code) {
  const { data } = await api.get(`/regions/regencies/${code}`);
  return data.data ?? [];
}

/** Kecamatan. */
export async function getDistrictsRequest(code) {
  const { data } = await api.get(`/regions/districts/${code}`);
  return data.data ?? [];
}

/** Kelurahan/desa. */
export async function getVillagesRequest(code) {
  const { data } = await api.get(`/regions/villages/${code}`);
  return data.data ?? [];
}
