import api from '../../lib/axios';

// ─── Dashboard ───────────────────────────────────────────────────────────────

export async function getAdminDashboardRequest() {
  const { data } = await api.get('/admin/dashboard');
  return data.summary;
}

// ─── Verifikasi Pendaftaran Mitra ────────────────────────────────────────────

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

// ─── Bukti Tambahan Mitra ────────────────────────────────────────────────────

export async function getAdminProofsRequest(params = {}) {
  const { data } = await api.get('/admin/proofs', { params });
  return data;
}

export async function getAdminProofDetailRequest(id) {
  const { data } = await api.get(`/admin/proofs/${id}`);
  return data.proof;
}

export async function approveProofRequest(id) {
  const { data } = await api.post(`/admin/proofs/${id}/approve`);
  return data;
}

export async function rejectProofRequest(id, reason) {
  const { data } = await api.post(`/admin/proofs/${id}/reject`, { reason });
  return data;
}

// ─── Kelola Pengguna ─────────────────────────────────────────────────────────

export async function getAdminUsersRequest(params = {}) {
  const { data } = await api.get('/admin/users', { params });
  return data;
}

export async function getAdminUserDetailRequest(id) {
  const { data } = await api.get(`/admin/users/${id}`);
  return data.user;
}

export async function suspendUserRequest(id, reason) {
  const { data } = await api.post(`/admin/users/${id}/suspend`, { reason });
  return data;
}

export async function unsuspendUserRequest(id) {
  const { data } = await api.post(`/admin/users/${id}/unsuspend`);
  return data;
}

// ─── Pemantauan Order ────────────────────────────────────────────────────────

export async function getAdminOrdersRequest(params = {}) {
  const { data } = await api.get('/admin/orders', { params });
  return data;
}

export async function getAdminOrderDetailRequest(id) {
  const { data } = await api.get(`/admin/orders/${id}`);
  return data.order;
}

// ─── Refund Manual ───────────────────────────────────────────────────────────

export async function getAdminRefundsRequest(params = {}) {
  const { data } = await api.get('/admin/refunds', { params });
  return data;
}

export async function getAdminRefundDetailRequest(id) {
  const { data } = await api.get(`/admin/refunds/${id}`);
  return data.refund;
}

export async function markRefundDoneRequest(id, adminReference, adminNote) {
  const { data } = await api.post(`/admin/refunds/${id}/mark-done`, {
    admin_reference: adminReference,
    admin_note: adminNote || undefined,
  });
  return data;
}

export async function rejectAdminRefundRequest(id, reason) {
  const { data } = await api.post(`/admin/refunds/${id}/reject`, { reason });
  return data;
}

// ─── Pengaturan Sistem ───────────────────────────────────────────────────────

export async function getAdminSettingsRequest() {
  const { data } = await api.get('/admin/settings');
  return data.groups;
}

export async function updateAdminSettingRequest(key, value) {
  const { data } = await api.patch(`/admin/settings/${key}`, { value });
  return data;
}

// ─── Jejak Audit ─────────────────────────────────────────────────────────────

export async function getAdminAuditLogsRequest(params = {}) {
  const { data } = await api.get('/admin/audit-logs', { params });
  return data;
}

export async function getAdminAuditLogDetailRequest(id) {
  const { data } = await api.get(`/admin/audit-logs/${id}`);
  return data.log;
}

// ─── Pantau Penarikan ────────────────────────────────────────────────────────

export async function getAdminWithdrawalsRequest(params = {}) {
  const { data } = await api.get('/admin/withdrawals', { params });
  return data;
}

export async function approveAdminWithdrawalRequest(id) {
  const { data } = await api.post(`/admin/withdrawals/${id}/approve`);
  return data;
}

export async function completeAdminWithdrawalRequest(id, transactionReference) {
  const { data } = await api.post(`/admin/withdrawals/${id}/complete`, {
    transaction_reference: transactionReference,
  });
  return data;
}

export async function rejectAdminWithdrawalRequest(id, reason) {
  const { data } = await api.post(`/admin/withdrawals/${id}/reject`, { reason });
  return data;
}

// ─── Pengajuan Ubah Alamat Mitra (Butir 8) ──────────────────────────────────

export async function getAdminAddressChangesRequest(params = {}) {
  const { data } = await api.get('/admin/address-changes', { params });
  return data;
}

export async function getAdminAddressChangeDetailRequest(id) {
  const { data } = await api.get(`/admin/address-changes/${id}`);
  return data.request;
}

export async function approveAdminAddressChangeRequest(id) {
  const { data } = await api.post(`/admin/address-changes/${id}/approve`);
  return data;
}

export async function rejectAdminAddressChangeRequest(id, rejectionReason) {
  const { data } = await api.post(`/admin/address-changes/${id}/reject`, {
    rejection_reason: rejectionReason,
  });
  return data;
}

// ─── Berkas Privat (blob) ────────────────────────────────────────────────────

export async function fetchAdminBlobUrl(fileUrl) {
  const normalized = fileUrl.startsWith('/api/') ? fileUrl.slice(4) : fileUrl;
  const response = await api.get(normalized, { responseType: 'blob' });
  return URL.createObjectURL(response.data);
}
