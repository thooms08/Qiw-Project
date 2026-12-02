import ChatScreen from '../../features/chat/components/ChatScreen';

/**
 * Halaman chat mitra: komponen global sama dengan customer,
 * hanya basePath berbeda.
 */
export default function ChatPage() {
  return <ChatScreen basePath="/partner/chat" />;
}
