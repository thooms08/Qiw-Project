import api from '../../lib/axios';

/**
 * Ambil data beranda: kategori, jenis, unggulan, populer, terdekat.
 * @param {{ lat?: number, lng?: number }} [coords]
 */
export async function getHomeRequest(coords) {
  const params = coords ? { lat: coords.lat, lng: coords.lng } : {};
  const { data } = await api.get('/home', { params });
  return data;
}

/**
 * Daftar katalog dengan filter/urutan/pagination.
 * @param {Record<string, string|number>} [params]
 * @param {AbortSignal} [signal]
 */
export async function getCatalogRequest(params = {}, signal) {
  const { data } = await api.get('/catalog', { params, signal });
  return data;
}

/**
 * Detail layanan berdasarkan slug.
 * @param {string} slug
 * @param {{ lat?: number, lng?: number }} [coords]
 */
export async function getServiceRequest(slug, coords) {
  const params = coords ? { lat: coords.lat, lng: coords.lng } : {};
  const { data } = await api.get(`/services/${slug}`, { params });
  return data;
}

/**
 * Ulasan layanan (pagination).
 * @param {string} slug
 * @param {number} page
 */
export async function getReviewsRequest(slug, page = 1, signal) {
  const { data } = await api.get(`/services/${slug}/reviews`, {
    params: { page },
    signal,
  });
  return data;
}
