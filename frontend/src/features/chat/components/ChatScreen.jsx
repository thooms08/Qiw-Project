import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { MessagesSquare } from 'lucide-react';
import ConversationList from './ConversationList';
import ChatRoom from './ChatRoom';
import { getConversationsRequest } from '../api';
import { getEcho } from '../../../lib/echo';
import { useAuth } from '../../auth/AuthContext';

/**
 * Layar chat lengkap: daftar percakapan + ruang chat.
 * Dipakai area Customer (route /chat) dan Mitra (route /partner/chat).
 *
 * Layout: mobile = satu layar penuh (list, lalu room);
 * desktop = dua panel (list kiri, room kanan).
 *
 * props: basePath = path daftar percakapan ('/chat' atau '/partner/chat')
 */
export default function ChatScreen({ basePath }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const inRoom = location.pathname.replace(/\/+$/, '') !== basePath.replace(/\/+$/, '');

  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const searchTimer = useRef(null);
  const abortRef = useRef(null);

  const loadConversations = useCallback((q = '') => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(false);

    getConversationsRequest(q, controller.signal)
      .then((data) => setConversations(data.data))
      .catch((err) => {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          setError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => loadConversations(''), 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounce pencarian
  useEffect(() => {
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      loadConversations(search.trim());
    }, 350);
    return () => window.clearTimeout(searchTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Update daftar realtime saat ada percakapan berubah
  useEffect(() => {
    if (!user) return;

    const echo = getEcho();
    const channel = echo.private(`user.${user.id}`);
    const onUpdated = () => {
      loadConversations(search.trim());
    };
    channel.listen('.ConversationUpdated', onUpdated);

    return () => {
      channel.stopListening('.ConversationUpdated', onUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, search]);

  const containerHeight = basePath.startsWith('/partner')
    ? 'h-[calc(100dvh-7rem)] lg:h-[calc(100dvh-4rem)]'
    : 'h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-4rem)]';

  return (
    <div className={`flex ${containerHeight}`}>
      {/* Panel daftar percakapan */}
      <div
        className={`${
          inRoom ? 'hidden lg:block' : 'flex w-full'
        } h-full min-w-0 flex-col border-r border-line lg:w-80 lg:shrink-0 xl:w-96`}
      >
        <ConversationList
          conversations={conversations}
          loading={loading}
          error={error}
          search={search}
          onSearchChange={setSearch}
          onOpen={(uuid) => navigate(`${basePath}/${uuid}`)}
          onRetry={() => loadConversations(search.trim())}
        />
      </div>

      {/* Panel ruang chat / placeholder desktop */}
      <div className={`${
        inRoom ? 'flex flex-1' : 'hidden lg:flex'
      } h-full min-w-0 flex-col`}>
        {inRoom ? (
          <Outlet />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-surface px-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-link-light">
              <MessagesSquare size={30} className="text-link" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="text-lg font-bold text-ink-900">Pilih percakapan</p>
            <p className="max-w-xs text-sm text-ink-500">
              Buka percakapan dari daftar di samping untuk mulai mengirim pesan.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Panel ruang chat (nested route element).
 * Perlu basePath agar tombol kembali mengarah ke daftar percakapan.
 */
export function ChatRoomPanel({ basePath }) {
  const { uuid } = useParams();
  return <ChatRoom uuid={uuid} backTo={basePath} />;
}
