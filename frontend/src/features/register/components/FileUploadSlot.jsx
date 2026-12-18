import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  CheckCircle,
  FileText,
  Image,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { deleteFileRequest, uploadFileRequest } from "../api";

const LIMITS = { photo: 5 * 1024 * 1024, publicPhoto: 2 * 1024 * 1024 };
const ALLOWED_IMAGES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_CERTS = [...ALLOWED_IMAGES, "application/pdf"];

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

export default function FileUploadSlot({
  kind,
  label,
  hint,
  initialFile = null,
  onUpload,
  onDelete,
}) {
  const [file, setFile] = useState(initialFile);
  const [imgError, setImgError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    setFile(initialFile);
    setImgError(false);
  }, [initialFile?.id, initialFile?.url]);

  const accept =
    kind === "certificate" ? ALLOWED_CERTS.join(",") : ALLOWED_IMAGES.join(",");

  const validate = (candidate) => {
    const allowedMimes =
      kind === "certificate" ? ALLOWED_CERTS : ALLOWED_IMAGES;
    if (!allowedMimes.includes(candidate.type)) {
      return kind === "certificate"
        ? "File harus berupa gambar (JPG, PNG, WebP) atau PDF."
        : "File harus berupa gambar (JPG, PNG, atau WebP).";
    }
    const limit = kind === "proof_photo" ? LIMITS.publicPhoto : LIMITS.photo;
    if (candidate.size > limit) {
      const limitLabel = kind === "proof_photo" ? "2 MB" : "5 MB";
      return `Ukuran maksimal ${limitLabel}. File ini ${formatBytes(candidate.size)}.`;
    }
    return null;
  };

  const handlePick = (e) => {
    const candidate = e.target.files?.[0];
    if (!candidate) return;
    e.target.value = "";
    const err = validate(candidate);
    if (err) {
      setError(err);
      return;
    }
    upload(candidate);
  };

  const upload = async (candidate) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setUploading(true);
    setProgress(0);
    setError("");

    try {
      const uploaded = await uploadFileRequest(
        kind,
        candidate,
        setProgress,
        controller.signal,
      );
      setFile(uploaded);
      onUpload?.(uploaded);
    } catch (err) {
      if (err.name !== "CanceledError" && err.code !== "ERR_CANCELED") {
        const msg =
          err.response?.data?.message ?? "Gagal mengunggah. Coba lagi.";
        setError(msg);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!file) return;
    try {
      await deleteFileRequest(file.id);
      setFile(null);
      onDelete?.(file.id);
    } catch {
      setError("Gagal menghapus berkas. Coba lagi.");
    }
  };

  const cancelUpload = () => {
    abortRef.current?.abort();
    setUploading(false);
    setProgress(0);
  };

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-semibold text-ink-700">{label}</p>
      {hint && <p className="text-xs text-ink-500">{hint}</p>}

      {file ? (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 rounded-2xl bg-link-light p-3"
        >
          {file.mime === "application/pdf" ? (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-canvas text-link">
              <FileText size={22} strokeWidth={1.75} aria-hidden="true" />
            </div>
          ) : file.url && !imgError ? (
            <img
              src={file.url}
              alt={label}
              onError={() => setImgError(true)}
              className="h-12 w-12 shrink-0 rounded-xl bg-canvas object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-canvas text-link">
              <Image size={22} strokeWidth={1.75} aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <CheckCircle
                size={14}
                className="shrink-0 text-success"
                strokeWidth={2}
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-ink-900">
                Berkas terunggah
              </p>
            </div>
            <p className="text-xs text-ink-500">
              {formatBytes(file.size)}
              {file.duration_seconds ? ` - ${file.duration_seconds} detik` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDelete}
            aria-label="Hapus berkas"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas text-ink-500 transition-colors hover:bg-brand-light hover:text-danger active:scale-95"
          >
            <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </motion.div>
      ) : uploading ? (
        <div className="flex items-center gap-3 rounded-2xl bg-surface p-3">
          <Loader2
            size={22}
            className="shrink-0 animate-spin text-link"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-900">
              Mengunggah... {progress}%
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
              <motion.div
                className="h-full rounded-full bg-link"
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.2 }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={cancelUpload}
            aria-label="Batal unggah"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas text-ink-500 hover:bg-brand-light hover:text-danger active:scale-95"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex min-h-[84px] items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-line bg-surface px-4 py-3 transition-colors hover:border-link hover:bg-link-light active:scale-[0.98]"
        >
          <UploadCloud
            size={22}
            strokeWidth={1.75}
            className="text-ink-500"
            aria-hidden="true"
          />
          <span className="text-sm font-semibold text-ink-500">
            {kind === "certificate"
              ? "Pilih gambar atau PDF..."
              : "Pilih gambar..."}
          </span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handlePick}
        aria-label={label}
      />
    </div>
  );
}
