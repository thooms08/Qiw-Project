import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ImagePlus, Send, X } from 'lucide-react';

const MAX_SIZE = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/**
 * Input pesan chat: teks (Enter kirim, Shift+Enter baris baru) +
 * lampiran foto (validasi tipe & ukuran, pratinjau, progres, batal, ulang).
 *
 * props:
 * - onSendText(body) : Promise
 * - onSendImage(file, progressCb) : Promise
 * - disabled
 */
export default function ChatInput({ onSendText, onSendImage, disabled = false }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  // Lampiran foto
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [fileError, setFileError] = useState('');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    // Auto-resize textarea
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }
  }, [text]);

  // Pratinjau saat file dipilih
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const validateFile = (candidate) => {
    if (!candidate) return 'Pilih foto dulu ya.';
    if (!ALLOWED_TYPES.includes(candidate.type)) {
      return 'File harus berupa gambar (JPG, PNG, WebP, atau GIF).';
    }
    if (candidate.size > MAX_SIZE) {
      return 'Ukuran gambar maksimal 2 MB. Kompres dulu atau pilih yang lebih kecil.';
    }
    return null;
  };

  const pickFile = () => {
    setFileError('');
    fileInputRef.current?.click();
  };

  const onFileChange = (e) => {
    const candidate = e.target.files?.[0];
    if (!candidate) return;

    const error = validateFile(candidate);
    if (error) {
      setFileError(error);
      e.target.value = '';
      return;
    }

    setFile(candidate);
    e.target.value = '';
  };

  const cancelFile = () => {
    setFile(null);
    setUploadPercent(0);
    setFileError('');
  };

  const submitText = async () => {
    const body = text.trim();
    if (!body || sending || disabled) return;

    setSending(true);
    setText('');
    try {
      await onSendText(body);
    } finally {
      setSending(false);
    }
  };

  const submitImage = async () => {
    if (!file || uploading || disabled) return;
    setUploading(true);
    setUploadPercent(0);
    try {
      await onSendImage(file, setUploadPercent);
      cancelFile();
    } catch (err) {
      setFileError('Gagal mengirim gambar. Coba ulang.');
    } finally {
      setUploading(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitText();
    }
  };

  return (
    <div className="border-t border-line bg-canvas px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      {/* Baris pratinjau foto terpilih */}
      {file && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-3 flex items-center gap-3 rounded-2xl bg-surface p-2.5"
        >
          {preview ? (
            <img
              src={preview}
              alt="Pratinjau foto"
              className="h-16 w-16 rounded-xl object-cover"
            />
          ) : (
            <span className="h-16 w-16 animate-pulse rounded-xl bg-line" aria-hidden="true" />
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink-900">{file.name}</p>
            <p className="text-xs text-ink-500">
              {(file.size / 1024).toFixed(0)} KB
            </p>
            {uploading && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                <motion.div
                  className="h-full rounded-full bg-link"
                  animate={{ width: `${uploadPercent}%` }}
                  transition={{ duration: 0.2 }}
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={cancelFile}
            disabled={uploading}
            aria-label="Batal kirim foto"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-ink-500 transition-colors hover:bg-brand-light hover:text-danger disabled:opacity-40"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </motion.div>
      )}

      {fileError && (
        <p role="alert" className="mb-2 text-sm font-medium text-danger">
          {fileError}
        </p>
      )}

      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={file ? submitImage : pickFile}
          disabled={disabled || uploading}
          aria-label={file ? 'Kirim foto' : 'Lampirkan foto'}
          className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 transition-all hover:bg-line active:scale-95 disabled:opacity-40"
        >
          <ImagePlus size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <div className="flex min-h-11 min-w-0 flex-1 items-end overflow-hidden rounded-2xl bg-surface px-4 py-2.5 focus-within:ring-2 focus-within:ring-link">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Tulis pesan..."
            aria-label="Isi pesan"
            disabled={disabled}
            className="max-h-[120px] w-full resize-none break-words bg-transparent text-base leading-6 text-ink-900 placeholder:text-ink-300 focus:outline-none"
            style={{ overflowWrap: 'break-word', wordBreak: 'break-word', minWidth: 0 }}
          />
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={file ? submitImage : submitText}
          disabled={disabled || sending || uploading || (!text.trim() && !file)}
          aria-label="Kirim"
          className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white transition-colors hover:bg-brand-hover disabled:opacity-40"
        >
          <Send size={18} strokeWidth={2} aria-hidden="true" />
        </motion.button>
      </div>

      {/* Input file tersembunyi: accept membatasi pilihan, validasi tetap di JS */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={onFileChange}
      />
    </div>
  );
}
