import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ShieldAlert } from 'lucide-react';
import ChatTopBar from './ChatTopBar';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';
import Lightbox from './Lightbox';
import {
  getConversationRequest,
  getMessagesRequest,
  markReadRequest,
  sendImageRequest,
  sendTextRequest,
} from '../api';
import { getEcho } from '../../../lib/echo';
import { useAuth } from '../../auth/AuthContext';

/**
 * Ruang chat lengkap (dipakai Customer & Mitra).
 *
 * Fitur:
 * - Pesan realtime via Echo private channel (dedup id, urut waktu)
 * - Pengiriman optimistis + status gagal dengan coba ulang
 * - Pagination pesan lama saat gulir ke atas (tanpa lompatan posisi)
 * - Auto-scroll cerdas: hanya bila pengguna dekat bawah, tombol
 *   "ke pesan terbaru" bila sedang membaca pesan lama
 * - Mark read otomatis saat terbuka + pesan baru masuk saat terbuka
 * - Reconnect: setelah Echo tersambung ulang, ambil pesat terlewat
 * - Banner pengingat keamanan (jangan transaksi di luar aplikasi)
 */
export default function ChatRoom({ uuid, backTo, onUnreadMaybeChanged }) {
  const { user } = useAuth();

  const [conversation, setConversation] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error | notfound
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [showJumpButton, setShowJumpButton] = useState(false);

  // Antrian optimistis: id sementara (temp-*) + status
  const pageRef = useRef(1);
  const scrollRef = useRef(null);
  const bottomRef = useRef(null);
  const scrollHeightBeforeRef = useRef(0);
  const statusRef = useRef('loading');

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior, block: 'end' });
  }, []);

  // Muat percakapan + halaman pesan pertama
  useEffect(() => {
    let active = true;
    setStatus('loading');
    setMessages([]);
    pageRef.current = 1;

    getConversationRequest(uuid)
      .then((data) => {
        if (!active) return;
        setConversation(data);
        setStatus('ready');
        return getMessagesRequest(uuid, 1).then((result) => {
          if (!active) return;
          setMessages(result.data);
          setHasMore(result.meta.has_more);
        });
      })
      .catch((err) => {
        if (!active) return;
        if (err.response?.status === 404) setStatus('notfound');
        else setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [uuid]);

  // Scroll ke bawah setelah halaman pertama termuat
  useLayoutEffect(() => {
    if (status === 'ready' && messages.length > 0 && pageRef.current === 1) {
      scrollToBottom('auto');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, conversation?.uuid]);

  // Mark read saat membuka percakapan
  useEffect(() => {
    if (status === 'ready' && conversation) {
      markReadRequest(uuid)
        .then(() => onUnreadMaybeChanged?.())
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, uuid]);

  // Subscribe Echo private channel percakapan
  useEffect(() => {
    if (status !== 'ready') return;

    const echo = getEcho();
    const channel = echo.private(`conversation.${uuid}`);

    const onMessage = (payload) => {
      // Dedup: jangan tambah bila id sudah ada (optimistis vs event)
      setMessages((prev) => {
        const withoutTemp = prev.filter(
          (m) => !(String(m.id).startsWith('temp-') && m.sender_id === payload.sender_id)
        );
        if (withoutTemp.some((m) => m.id === payload.id)) return withoutTemp;
        return [...withoutTemp, payload];
      });

      // Pengguna melihat ruang chat: tandai pesan lawan terbaca
      if (payload.sender_id !== user?.id) {
        markReadRequest(uuid).catch(() => {});
      }
    };

    channel.listen('.MessageSent', onMessage);

    // Saat subscribe BERHASIL: ambil pesan yang mungkin terlewat
    // (event sebelum subscribe aktif tidak di-buffer Pusher)
    const refreshMessages = () => {
      getMessagesRequest(uuid, 1)
        .then((result) => {
          setMessages((prev) => {
            const temp = prev.filter((m) => String(m.id).startsWith('temp-'));
            const ids = new Set(result.data.map((m) => m.id));
            // Pesan optimistis yang belum terkonfirmasi tetap dipertahankan
            return [...result.data, ...temp.filter((t) => !ids.has(t.server_id))];
          });
          setHasMore(result.meta.has_more);
          pageRef.current = 1;
        })
        .catch(() => {});
    };

    channel.subscribed(refreshMessages);

    // Reconnect: ambil pesan yang mungkin terlewat saat koneksi putus
    echo.connector?.pusher?.connection?.bind('connected', refreshMessages);

    return () => {
      channel.stopListening('.MessageSent', onMessage);
      echo.connector?.pusher?.connection?.unbind('connected', refreshMessages);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, uuid, user?.id]);

  // Deteksi posisi scroll: tampilkan tombol "ke terbaru" bila jauh dari bawah
  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    setShowJumpButton(!nearBottom);

    // Gulir ke atas: muat pesan lebih lama
    if (el.scrollTop < 60 && hasMore && !loadingOlder) {
      setLoadingOlder(true);
      scrollHeightBeforeRef.current = el.scrollHeight;
      const nextPage = pageRef.current + 1;

      getMessagesRequest(uuid, nextPage)
        .then((result) => {
          pageRef.current = nextPage;
          setMessages((prev) => [...result.data, ...prev]);
          setHasMore(result.meta.has_more);
        })
        .catch(() => {})
        .finally(() => setLoadingOlder(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, loadingOlder, uuid]);

  // Jaga posisi scroll setelah pesan lama dimuat
  useLayoutEffect(() => {
    if (!loadingOlder && scrollHeightBeforeRef.current > 0) {
      const el = scrollRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight - scrollHeightBeforeRef.current + el.scrollTop;
      }
      scrollHeightBeforeRef.current = 0;
    }
  }, [messages.length, loadingOlder]);

  // Auto-scroll saat pesan baru bila pengguna dekat bawah
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 260;
    if (nearBottom) scrollToBottom('smooth');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  // --- Pengiriman ---

  const sendText = useCallback(
    async (body) => {
      const tempId = `temp-${Date.now()}`;
      const optimistic = {
        id: tempId,
        sender_id: user?.id,
        sender_name: user?.name,
        sender_photo: null,
        type: 'text',
        body,
        image_url: null,
        read_at: null,
        created_at: new Date().toISOString(),
      };

      // Optimistis: langsung tampil dengan status mengirim
      setMessages((prev) => [...prev, { ...optimistic, sending: 'sending' }]);
      scrollToBottom('smooth');

      try {
        const confirmed = await sendTextRequest(uuid, body);
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...confirmed, sending: null } : m))
        );
      } catch (err) {
        const serverError = err.response?.data?.message;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId
              ? serverError
                ? { ...m, body: serverError, sending: null, failedPermanent: true }
                : { ...m, sending: 'failed' }
              : m
          )
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uuid, user?.id]
  );

  const retryMessage = useCallback(
    async (message) => {
      const tempId = message.id;
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, sending: 'sending' } : m))
      );
      try {
        const confirmed = await sendTextRequest(uuid, message.body);
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...confirmed, sending: null } : m))
        );
      } catch {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, sending: 'failed' } : m))
        );
      }
    },
    [uuid]
  );

  const sendImage = useCallback(
    async (file, onProgress) => {
      const tempId = `temp-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          sender_id: user?.id,
          sender_name: user?.name,
          sender_photo: null,
          type: 'image',
          body: null,
          image_url: URL.createObjectURL(file),
          read_at: null,
          created_at: new Date().toISOString(),
          sending: 'sending',
        },
      ]);
      scrollToBottom('smooth');

      try {
        const confirmed = await sendImageRequest(uuid, file, onProgress);
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...confirmed, sending: null } : m))
        );
      } catch (err) {
        const serverError = err.response?.data?.message;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId
              ? serverError
                ? { ...m, sending: null, body: serverError, type: 'text', image_url: null, failedPermanent: true }
                : { ...m, sending: 'failed' }
              : m
          )
        );
        throw err;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uuid, user?.id]
  );

  // --- Render states ---

  if (status === 'loading') {
    return (
      <div className="flex h-full flex-col bg-canvas" aria-busy="true">
        <div className="flex h-16 items-center gap-3 border-b border-line px-4">
          <span className="h-10 w-10 animate-pulse rounded-full bg-surface" />
          <div className="flex flex-col gap-2">
            <span className="h-4 w-32 animate-pulse rounded bg-surface" />
            <span className="h-3 w-20 animate-pulse rounded bg-surface" />
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-end gap-4 p-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className={`flex ${i % 2 ? 'justify-start' : 'justify-end'}`}>
              <span
                className={`h-12 animate-pulse rounded-2xl bg-surface ${i % 2 ? 'w-48' : 'w-36'}`}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (status === 'notfound' || status === 'error' || !conversation) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-canvas px-6 text-center">
        <p className="text-lg font-bold text-ink-900">
          {status === 'notfound' ? 'Percakapan tidak ditemukan' : 'Gagal memuat percakapan'}
        </p>
        <p className="max-w-xs text-sm text-ink-500">
          {status === 'notfound'
            ? 'Percakapan ini mungkin sudah tidak tersedia atau bukan milikmu.'
            : 'Periksa koneksi internet kamu, lalu coba lagi.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  const isMine = (message) => message.sender_id === user?.id;

  return (
    <div className="flex h-full flex-col bg-surface">
      <ChatTopBar
        other={conversation.other}
        backTo={backTo}
        serviceSlug={conversation.service?.slug}
      />

      {/* Pengingat keamanan */}
      <div className="flex items-center gap-2 border-b border-line bg-accent-light px-4 py-2">
        <ShieldAlert size={14} strokeWidth={2} className="shrink-0 text-accent-dark" aria-hidden="true" />
        <p className="text-xs font-medium text-accent-dark">
          Jangan bagikan nomor pribadi atau rekening, dan bertransaksi hanya lewat aplikasi.
        </p>
      </div>

      {/* Area pesan */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="relative flex-1 overflow-y-auto px-3 py-4"
      >
        {loadingOlder && (
          <div className="flex justify-center pb-3">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink-300 border-t-link" aria-label="Memuat pesan lama" />
          </div>
        )}

        {!hasMore && messages.length > 0 && (
          <p className="mb-4 text-center text-xs text-ink-300">
            Ini awal percakapan kamu
          </p>
        )}

        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const newDay =
            !previous ||
            new Date(previous.created_at).toDateString() !==
              new Date(message.created_at).toDateString();

          const sameSenderAsPrevious =
            previous && previous.sender_id === message.sender_id && !newDay;

          return (
            <div key={message.id}>
              {newDay && (
                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-line" aria-hidden="true" />
                  <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-ink-500">
                    {new Date(message.created_at).toLocaleDateString('id-ID', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                  </span>
                  <span className="h-px flex-1 bg-line" aria-hidden="true" />
                </div>
              )}

              <MessageBubble
                message={message}
                showAvatar={!sameSenderAsPrevious}
                senderName={message.sender_name}
                senderPhoto={message.sender_photo}
                isMine={isMine(message)}
                sending={message.sending ?? null}
                onRetry={message.sending === 'failed' ? () => retryMessage(message) : undefined}
                onOpenImage={(m) => setLightboxUrl(m.image_url)}
              />
            </div>
          );
        })}

        {messages.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <p className="max-w-xs text-center text-sm text-ink-500">
              Belum ada pesan. Sapa mitra dengan kata pertama kamu.
            </p>
          </div>
        )}

        <div ref={bottomRef} aria-hidden="true" />

        {/* Tombol ke pesan terbaru */}
        {showJumpButton && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={() => scrollToBottom('smooth')}
            aria-label="Ke pesan terbaru"
            className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-ink-900 text-white shadow-float transition-transform active:scale-90"
          >
            <ArrowDown size={18} strokeWidth={2} aria-hidden="true" />
          </motion.button>
        )}
      </div>

      <ChatInput
        onSendText={sendText}
        onSendImage={sendImage}
        disabled={status !== 'ready'}
      />

      <Lightbox imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  );
}
