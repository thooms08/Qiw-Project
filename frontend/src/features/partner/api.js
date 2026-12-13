import api from '../../lib/axios';

/** Ambil ringkasan beranda Mitra (profil, statistik, layanan, chat terbaru). */
export async function getPartnerDashboardRequest() {
  const { data } = await api.get('/partner/dashboard');
  return data;
}

/** Aktifkan atau nonaktifkan status tayang layanan milik Mitra. */
export async function togglePartnerServiceRequest(serviceId) {
  const { data } = await api.patch(`/partner/services/${serviceId}/toggle`);
  return data;
}
