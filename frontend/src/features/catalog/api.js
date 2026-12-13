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
 * Ulasan layanan berurutan (berfoto lebih dulu), dimuat bertahap.
 * @param {string} slug
 * @param {{ skip?: number, limit?: number }} [options]
 */
export async function getReviewsRequest(slug, options = {}, signal) {
  const { data } = await api.get(`/services/${slug}/reviews`, {
    params: { skip: options.skip, limit: options.limit },
    signal,
  });
  return data;
}
