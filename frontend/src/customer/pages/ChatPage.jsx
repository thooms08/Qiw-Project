import ChatScreen from '../../features/chat/components/ChatScreen';

/**
 * Halaman chat customer: daftar percakapan + ruang chat.
 * Layout dua panel di desktop, layar penuh di mobile (lihat ChatScreen).
 */
export default function ChatPage() {
  return <ChatScreen basePath="/beranda/chat" />;
}
