import api from '../../lib/axios';

function emitOrderChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('qiw:order-changed'));
  }
}

/** Hitung ringkasan biaya order dari backend (sumber kebenaran tunggal). */
export async function getOrderQuoteRequest(params, signal) {
  const { data } = await api.get('/orders/quote', { params, signal });
  return data;
}

/** Buat order baru. */
export async function createOrderRequest(payload) {
  const { data } = await api.post('/orders', payload);
  emitOrderChanged();
  return data;
}

/** Daftar order Customer. tab: pending|traveling|processing|completed|history */
export async function getCustomerOrdersRequest(tab = 'pending', page = 1) {
  const { data } = await api.get('/orders', { params: { tab, page } });
  return data;
}

/** Detail order (Customer & Mitra). */
export async function getOrderRequest(code, partnerCoords = null) {
  const params = partnerCoords
    ? { partner_lat: partnerCoords.lat, partner_lng: partnerCoords.lng }
    : {};
  const { data } = await api.get(`/orders/${code}`, { params });
  return data.order;
}

/** Batalkan order (Customer). */
export async function cancelOrderRequest(code, payload) {
  const { data } = await api.post(`/orders/${code}/cancel`, payload);
  emitOrderChanged();
  return data;
}

/** Lanjutkan pembayaran DP. */
export async function continuePaymentRequest(code) {
  const { data } = await api.post(`/orders/${code}/continue-payment`);
  return data;
}

/** Verifikasi status pembayaran langsung ke Xendit (dipanggil saat kembali dari halaman bayar). */
export async function verifyPaymentRequest(code) {
  const { data } = await api.post(`/orders/${code}/verify-payment`);
  emitOrderChanged();
  return data;
}

/** Upload foto bukti Customer. */
export async function uploadCustomerProofRequest(code, file, coords, onProgress) {
  const form = new FormData();
  form.append('photo', file);
  if (coords) {
    form.append('latitude', coords.lat);
    form.append('longitude', coords.lng);
  }
  const { data } = await api.post(`/orders/${code}/proofs/customer`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
    },
  });
  return data;
}

// ---- Mitra ----

/** Daftar pesanan Mitra. tab: new|traveling|processing|completed|history */
export async function getPartnerOrdersRequest(tab = 'new', page = 1) {
  const { data } = await api.get('/partner/orders', { params: { tab, page } });
  return data;
}

/** Detail pesanan Mitra. */
export async function getPartnerOrderRequest(code, partnerCoords = null) {
  const params = partnerCoords
    ? { partner_lat: partnerCoords.lat, partner_lng: partnerCoords.lng }
    : {};
  const { data } = await api.get(`/partner/orders/${code}`, { params });
  return data.order;
}

export async function acceptOrderRequest(code) {
  const { data } = await api.post(`/partner/orders/${code}/accept`);
  emitOrderChanged();
  return data;
}

export async function rejectOrderRequest(code, payload) {
  const { data } = await api.post(`/partner/orders/${code}/reject`, payload);
  emitOrderChanged();
  return data;
}

export async function startWorkRequest(code, coords = null) {
  const payload = coords ? { latitude: coords.lat, longitude: coords.lng } : {};
  const { data } = await api.post(`/partner/orders/${code}/start-work`, payload);
  return data;
}

export async function confirmCompleteRequest(code) {
  const { data } = await api.post(`/partner/orders/${code}/confirm-complete`);
  return data;
}

export async function cancelByPartnerRequest(code, reasonText) {
  const { data } = await api.post(`/partner/orders/${code}/cancel`, { reason_text: reasonText });
  emitOrderChanged();
  return data;
}

/** Mitra tiba di lokasi — cek radius + mulai hitung mundur. */
export async function partnerArriveRequest(code, coords) {
  const { data } = await api.post(`/partner/orders/${code}/arrive`, {
    latitude: coords.lat,
    longitude: coords.lng,
  });
  return data;
}

/** Mitra klaim Customer tidak ada di lokasi (setelah hitung mundur habis). */
export async function claimAbsentRequest(code, coords) {
  const { data } = await api.post(`/partner/orders/${code}/claim-absent`, {
    latitude: coords.lat,
    longitude: coords.lng,
  });
  return data;
}

/** Customer menekan "Saya sudah di lokasi" saat Mitra sudah tiba. */
export async function customerAtLocationRequest(code) {
  const { data } = await api.post(`/orders/${code}/customer-at-location`);
  return data;
}

export async function respondToDurationChangeRequest(code, decision) {
  const { data } = await api.post(`/orders/${code}/duration-change/respond`, { decision });
  emitOrderChanged();
  return data;
}

/** Mitra meminta persetujuan Customer untuk tambahan durasi. */
export async function requestDurationChangeRequest(code, extraDuration) {
  const { data } = await api.post(`/partner/orders/${code}/duration-change`, {
    extra_duration: extraDuration,
  });
  emitOrderChanged();
  return data;
}

/** Mitra membuka / membuat percakapan dengan Customer dari order. */
export async function openChatWithCustomerRequest(code) {
  const { data } = await api.post(`/partner/orders/${code}/open-chat`);
  return data;
}

/** Ubah metode pembayaran dari tunai ke DP (Customer). */
export async function switchToDpRequest(code) {
  const { data } = await api.post(`/orders/${code}/switch-to-dp`);
  return data;
}

export async function uploadPartnerProofRequest(code, file, coords, onProgress) {
  const form = new FormData();
  form.append('photo', file);
  if (coords) {
    form.append('latitude', coords.lat);
    form.append('longitude', coords.lng);
  }
  const { data } = await api.post(`/partner/orders/${code}/proofs/partner`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
    },
  });
  return data;
}

// ---- Saldo Mitra ----

export async function getLedgerSummaryRequest(params = {}) {
  const { data } = await api.get('/partner/ledger/summary', { params });
  return data;
}

export async function getLedgerTransactionsRequest(params = {}) {
  const { data } = await api.get('/partner/ledger/transactions', { params });
  return data;
}

export async function getLedgerInRequest(params = {}) {
  const { data } = await api.get('/partner/ledger/in', { params });
  return data;
}

export async function getLedgerOutRequest(params = {}) {
  const { data } = await api.get('/partner/ledger/out', { params });
  return data;
}

export async function getLedgerEntryRequest(id) {
  const { data } = await api.get(`/partner/ledger/transactions/${id}`);
  return data.entry;
}

// ---- Syarat & Ketentuan ----
export async function getTermsRequest() {
  const { data } = await api.get('/terms');
  return data;
}

// ---- Ulasan ----

/** Ambil ulasan untuk order tertentu. */
export async function getOrderReviewRequest(code) {
  const { data } = await api.get(`/orders/${code}/review`);
  return data; // { review, can_review }
}

/** Customer menulis ulasan. */
export async function submitReviewRequest(code, payload) {
  const { data } = await api.post(`/orders/${code}/review`, payload);
  return data;
}

/** Customer mengedit ulasannya. */
export async function updateReviewRequest(id, payload) {
  const { data } = await api.patch(`/reviews/${id}`, payload);
  return data;
}

/** Customer menghapus ulasannya (soft delete). */
export async function deleteReviewRequest(id) {
  const { data } = await api.delete(`/reviews/${id}`);
  return data;
}

/** Daftar pesanan selesai yang belum diulas (tab Customer). */
export async function getPendingReviewsRequest(page = 1) {
  const { data } = await api.get('/customer/reviews/pending', { params: { page } });
  return data;
}

/** Riwayat ulasan Customer. */
export async function getMyReviewsRequest(params = {}) {
  const { data } = await api.get('/customer/reviews', { params });
  return data;
}

/** Ringkasan rating Mitra. */
export async function getPartnerReviewSummaryRequest() {
  const { data } = await api.get('/partner/reviews/summary');
  return data;
}

/** Daftar ulasan Mitra dengan filter. */
export async function getPartnerReviewsRequest(params = {}) {
  const { data } = await api.get('/partner/reviews', { params });
  return data;
}

/** Mitra membalas ulasan. */
export async function replyReviewRequest(reviewId, reply) {
  const { data } = await api.post(`/partner/reviews/${reviewId}/reply`, { reply });
  return data;
}

/** Mitra mengedit balasannya. */
export async function updateReplyRequest(replyId, reply) {
  const { data } = await api.patch(`/partner/review-replies/${replyId}`, { reply });
  return data;
}

/** Mitra menghapus balasannya. */
export async function deleteReplyRequest(replyId) {
  const { data } = await api.delete(`/partner/review-replies/${replyId}`);
  return data;
}
