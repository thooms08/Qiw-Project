import { memo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, CheckCheck, CloudOff } from 'lucide-react';
import ChatAvatar from './ChatAvatar';

/**
 * Bubble pesan.
 * Posisi: Mitra selalu kiri, Customer selalu kanan (ditentukan peran,
 * konsisten dilihat dari kedua sisi). Warna: customer = biru (link),
 * mitra = permukaan netral gelap, sesuai sistem warna STYLE.md.
 *
 * props:
 * - message : data pesan (id, sender_role, type, body, image_url, read_at, status)
 * - showAvatar : tampilkan avatar (false bila pesan beruntun dari pengirim sama)
 * - senderName : nama pengirim (untuk avatar fallback)
 * - isMine : pesan milik user login (menentukan kanan/kiri)
 * - sending : status optimistis ('sending' | 'failed' | null)
 * - onRetry : coba ulang kirim (bila failed)
 * - onOpenImage : buka lightbox
 */
function MessageBubble({
  message,
  showAvatar = true,
  senderName,
  senderPhoto,
  isMine,
  sending = null,
  onRetry,
  onOpenImage,
}) {
  const [imageLoaded, setImageLoaded] = useState(false);

  const isImage = message.type === 'image';
  const time = new Date(message.created_at).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const wrapperAlign = isMine ? 'items-end' : 'items-start';
  const bubbleColor = isMine
    ? 'bg-link text-white'
    : 'bg-canvas border border-line text-ink-900';
  const bubbleRadius = isMine
    ? 'rounded-2xl rounded-br-md'
    : 'rounded-2xl rounded-bl-md';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className={`flex w-full flex-col ${wrapperAlign} ${showAvatar ? 'mt-3' : 'mt-1'}`}
    >
      <div className={`flex max-w-[85%] items-end gap-2 ${isMine ? 'flex-row-reverse' : ''}`}>
        {/* Avatar: hanya untuk pesan pertama dari grup */}
        {showAvatar ? (
          <ChatAvatar name={senderName} photo={senderPhoto} size={28} />
        ) : (
          <span className="w-7 shrink-0" aria-hidden="true" />
        )}

        <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
          {showAvatar && (
            <p className={`mb-1 text-xs font-semibold ${isMine ? 'text-ink-500' : 'text-ink-700'}`}>
              {senderName}
            </p>
          )}

          <div className={`px-4 py-2.5 text-base ${bubbleColor} ${bubbleRadius} ${isImage ? 'p-1.5' : ''}`}>
            {isImage ? (
              <button
                type="button"
                onClick={() => onOpenImage?.(message)}
                className="block relative overflow-hidden rounded-xl"
                aria-label="Buka gambar"
              >
                {!imageLoaded && (
                  <span className="flex h-40 w-40 items-center justify-center rounded-xl bg-surface animate-pulse" aria-hidden="true" />
                )}
                <img
                  src={message.image_url}
                  alt="Foto dari chat"
                  onLoad={() => setImageLoaded(true)}
                  onError={() => setImageLoaded(true)}
                  className={`max-h-56 max-w-[240px] rounded-xl object-cover ${imageLoaded ? '' : 'hidden'}`}
                />
              </button>
            ) : (
              <p className="whitespace-pre-wrap break-words">{message.body}</p>
            )}
          </div>

          <div className={`mt-1 flex items-center gap-1 text-xs text-ink-500 ${isMine ? 'flex-row' : ''}`}>
            <span>{time}</span>
            {isMine && (
              <>
                {sending === 'sending' && (
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-ink-300 border-t-ink-500" aria-label="Mengirim" />
                )}
                {sending === 'failed' && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="flex items-center gap-1 rounded-full bg-brand-light px-2 py-0.5 font-semibold text-danger transition-colors hover:bg-brand-soft"
                  >
                    <CloudOff size={11} strokeWidth={2} aria-hidden="true" />
                    Gagal. Ketuk untuk ulang
                  </button>
                )}
                {sending === null && message.read_at && (
                  <CheckCheck size={13} strokeWidth={2} className="text-link" aria-label="Dibaca" />
                )}
                {sending === null && !message.read_at && (
                  <Check size={13} strokeWidth={2} className="text-ink-300" aria-label="Terkirim" />
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default memo(MessageBubble);
