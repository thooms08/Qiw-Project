import api from '../../lib/axios';

export async function getNotificationsRequest() {
  const { data } = await api.get('/notifications');
  return data;
}

export async function markNotificationReadRequest(id) {
  const { data } = await api.post(`/notifications/${id}/read`);
  return data;
}

export async function markAllNotificationsReadRequest() {
  const { data } = await api.post('/notifications/read-all');
  return data;
}
