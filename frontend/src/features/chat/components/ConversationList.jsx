import { motion } from "motion/react";
import { Search } from "lucide-react";
import ChatAvatar from "./ChatAvatar";

export default function ConversationList({
  conversations,
  loading,
  error,
  search,
  onSearchChange,
  onOpen,
  onRetry,
}) {
  return (
    <div className="flex h-full flex-col bg-canvas">
      {/* Pencarian daftar percakapan */}
      <div className="border-b border-line px-4 py-3">
        <div className="flex h-11 items-center gap-3 rounded-full bg-surface px-4 focus-within:ring-2 focus-within:ring-link">
          <Search
            size={18}
            strokeWidth={1.75}
            className="shrink-0 text-ink-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari percakapan..."
            aria-label="Cari percakapan"
            className="h-full w-full bg-transparent text-base text-ink-900 placeholder:text-ink-300 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-24 lg:pb-6">
        {loading ? (
          <div
            className="flex flex-col gap-2 pt-4"
            aria-busy="true"
            aria-label="Memuat percakapan"
          >
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 py-3">
                <span className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-surface" />
                <div className="flex w-full flex-col gap-2">
                  <span className="h-4 w-1/3 animate-pulse rounded bg-surface" />
                  <span className="h-3 w-2/3 animate-pulse rounded bg-surface" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-base font-bold text-ink-900">
              Gagal memuat percakapan
            </p>
            <p className="max-w-xs text-sm text-ink-500">
              Periksa koneksi internet kamu, lalu coba lagi.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
            >
              Coba lagi
            </button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <svg
              width="96"
              height="72"
              viewBox="0 0 96 72"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="8"
                y="14"
                width="80"
                height="48"
                rx="12"
                fill="#EFF5FF"
              />
              <circle cx="48" cy="34" r="9" fill="#FFC629" />
              <path
                d="M20 56c6-8 14-12 20-8s12 2 16-4 12-6 20 2"
                stroke="#E5322D"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
              <rect
                x="34"
                y="8"
                width="28"
                height="6"
                rx="3"
                fill="#1F5FD6"
                opacity="0.4"
              />
            </svg>
            <p className="text-base font-bold text-ink-900">
              Belum ada percakapan
            </p>
            <p className="max-w-xs text-sm text-ink-500">
              Mulai chat dari halaman detail layanan yang kamu minati.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {conversations.map((conversation, index) => (
              <motion.li
                key={conversation.uuid}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: Math.min(index * 0.03, 0.15),
                  duration: 0.18,
                }}
              >
                <button
                  type="button"
                  onClick={() => onOpen(conversation.uuid)}
                  className="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-surface active:scale-[0.99]"
                >
                  <ChatAvatar
                    name={conversation.other?.name}
                    photo={conversation.other?.photo}
                    size={48}
                  />

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-base font-bold text-ink-900">
                        {conversation.other?.name}
                      </span>
                      <span className="shrink-0 text-xs text-ink-500">
                        {formatRelative(conversation.last_message?.at)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-sm text-ink-500">
                        {conversation.last_message?.type === "image"
                          ? "Foto"
                          : (conversation.last_message?.preview ??
                            "Belum ada pesan")}
                      </span>
                      {conversation.unread_count > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">
                          {conversation.unread_count}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Label waktu relatif sederhana (Hari ini / Kemarin / tanggal). */
function formatRelative(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();

  if (sameDay) {
    return date.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return "Kemarin";
  }

  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}
