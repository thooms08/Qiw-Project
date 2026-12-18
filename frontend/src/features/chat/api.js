import api from "../../lib/axios";

/**
 * Daftar percakapan user login (terurut terbaru) + pencarian nama.
 * @param {string} [search]
 */
export async function getConversationsRequest(search = "", signal) {
  const { data } = await api.get("/chat/conversations", {
    params: search ? { q: search } : {},
    signal,
  });
  return data;
}

/**
 * Buka / mulai percakapan dengan mitra (dipicu dari detail layanan).
 * @param {{ partner_id: number, service_id?: number }} payload
 */
export async function startConversationRequest(payload) {
  const { data } = await api.post("/chat/conversations", payload);
  return data.conversation;
}

/**
 * Detail percakapan by uuid.
 * @param {string} uuid
 */
export async function getConversationRequest(uuid) {
  const { data } = await api.get(`/chat/conversations/${uuid}`);
  return data.conversation;
}

/**
 * Daftar pesan (pagination). has_more = masih ada pesan lebih lama.
 * @param {string} uuid
 * @param {number} page
 */
export async function getMessagesRequest(uuid, page = 1, signal) {
  const { data } = await api.get(`/chat/conversations/${uuid}/messages`, {
    params: { page },
    signal,
  });
  return data;
}

/**
 * Kirim pesan teks.
 * @param {string} uuid
 * @param {string} body
 */
export async function sendTextRequest(uuid, body, onProgress) {
  const { data } = await api.post(`/chat/conversations/${uuid}/messages`, {
    body,
  });
  return data.message;
}

/**
 * Kirim pesan foto (multipart). onProgress dipakai axios onUploadProgress.
 * @param {string} uuid
 * @param {File} file
 * @param {(percent: number) => void} [onProgress]
 * @param {AbortSignal} [signal]
 */
export async function sendImageRequest(uuid, file, onProgress, signal) {
  const formData = new FormData();
  formData.append("image", file);

  const { data } = await api.post(
    `/chat/conversations/${uuid}/images`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => {
        if (onProgress && event.total) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      },
      signal,
    },
  );
  return data.message;
}

/**
 * Tandai pesan terbaca.
 * @param {string} uuid
 */
export async function markReadRequest(uuid) {
  const { data } = await api.post(`/chat/conversations/${uuid}/read`);
  return data;
}

/**
 * Total belum dibaca (badge navigasi).
 */
export async function getUnreadCountRequest() {
  const { data } = await api.get("/chat/unread-count");
  return data.unread_count;
}
