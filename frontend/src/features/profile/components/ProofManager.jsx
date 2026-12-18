import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  BadgeCheck,
  Clock,
  FileText,
  Image,
  Loader2,
  Plus,
  Trash2,
  Video,
  X,
  XCircle,
} from "lucide-react";
import {
  deleteProofRequest,
  getProofsRequest,
  uploadProofRequest,
} from "../api";
import Alert from "../../../components/ui/Alert";

const KIND_META = {
  proof_photo: {
    label: "Foto bukti",
    icon: Image,
    accept: "image/jpeg,image/png,image/webp",
    hint: "JPG, PNG, WebP - maks. 5 MB",
  },
  proof_video: {
    label: "Video bukti",
    icon: Video,
    accept: "video/mp4,video/webm,video/quicktime,video/x-msvideo",
    hint: "MP4, WebM, MOV - maks. 60 MB, min. 15 detik",
  },
  certificate: {
    label: "Sertifikasi",
    icon: FileText,
    accept: "image/jpeg,image/png,image/webp,application/pdf",
    hint: "JPG, PNG, WebP, PDF - maks. 5 MB",
  },
};

const STATUS_CFG = {
  pending: {
    label: "Menunggu peninjauan",
    color: "bg-accent-light text-accent-dark",
    icon: Clock,
  },
  approved: {
    label: "Disetujui",
    color: "bg-success/10 text-success",
    icon: BadgeCheck,
  },
  rejected: {
    label: "Ditolak",
    color: "bg-brand-light text-danger",
    icon: XCircle,
  },
};

function formatBytes(b) {
  if (b >= 1e6) return (b / 1e6).toFixed(1) + " MB";
  return Math.round(b / 1024) + " KB";
}

function ProofCard({ proof, onDelete }) {
  const cfg = STATUS_CFG[proof.review_status] ?? STATUS_CFG.pending;
  const StatusIcon = cfg.icon;
  const KindIcon = KIND_META[proof.kind]?.icon ?? Image;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-start gap-3 rounded-2xl bg-surface p-4"
    >
      <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-canvas">
        <KindIcon
          size={20}
          strokeWidth={1.75}
          className="text-ink-500"
          aria-hidden="true"
        />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink-900">
          {proof.title || KIND_META[proof.kind]?.label}
        </p>
        <p className="text-xs text-ink-500">
          {formatBytes(proof.size)}
          {proof.duration_seconds ? ` - ${proof.duration_seconds} detik` : ""}
        </p>
        <span
          className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${cfg.color}`}
        >
          <StatusIcon size={12} strokeWidth={2} aria-hidden="true" />
          {cfg.label}
        </span>
        {proof.rejection_reason && (
          <p className="mt-1 text-xs text-danger">{proof.rejection_reason}</p>
        )}
      </div>
      {proof.is_deletable && (
        <button
          type="button"
          onClick={() => onDelete(proof.id)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-ink-500 transition-colors hover:bg-brand-light hover:text-danger active:scale-90"
          aria-label="Hapus bukti"
        >
          <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
}

function UploadSlot({ kind, onUploaded }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const meta = KIND_META[kind];

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setFile(f);
    setError("");
  };

  const submit = async () => {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    setError("");
    try {
      const { proof } = await uploadProofRequest(
        kind,
        file,
        title || undefined,
        setProgress,
      );
      setFile(null);
      setTitle("");
      onUploaded?.(proof);
    } catch (err) {
      setError(err.response?.data?.message ?? "Gagal mengunggah. Coba lagi.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-line p-4">
      <input
        ref={inputRef}
        type="file"
        accept={meta.accept}
        className="hidden"
        onChange={pickFile}
        aria-label={`Pilih ${meta.label}`}
      />
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-ink-900">{meta.label}</p>
          <p className="text-xs text-ink-500">{meta.hint}</p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex h-9 items-center gap-1.5 rounded-full bg-link-light px-3 text-sm font-semibold text-link-dark transition-colors hover:bg-link-soft active:scale-95 disabled:opacity-50"
        >
          <Plus size={15} strokeWidth={2} aria-hidden="true" />
          Pilih file
        </button>
      </div>

      {file && (
        <div className="flex flex-col gap-2 rounded-xl bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-ink-900">
              {file.name}
            </p>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="text-ink-500 hover:text-danger"
            >
              <X size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul / keterangan (opsional)"
            className="h-10 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-link"
          />
          {uploading ? (
            <div className="flex items-center gap-2">
              <Loader2
                size={16}
                className="animate-spin text-link"
                aria-hidden="true"
              />
              <div className="flex-1">
                <div className="h-1.5 overflow-hidden rounded-full bg-line">
                  <motion.div
                    className="h-full rounded-full bg-link"
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.2 }}
                  />
                </div>
              </div>
              <span className="text-xs text-ink-500">{progress}%</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={submit}
              className="h-9 rounded-btn bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover active:scale-95"
            >
              Unggah
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Komponen pengelola bukti & sertifikasi tambahan Mitra.
 * canAdd: false untuk Mitra pending (read-only).
 */
export default function ProofManager({ canAdd = false }) {
  const [proofs, setProofs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    setLoading(true);
    getProofsRequest()
      .then(({ proofs: data }) => setProofs(data))
      .catch(() => setError("Gagal memuat bukti."))
      .finally(() => setLoading(false));
  }, []);

  const handleUploaded = (proof) => {
    setProofs((prev) => [proof, ...prev]);
  };

  const handleDelete = async (id) => {
    setDeleteError("");
    try {
      await deleteProofRequest(id);
      setProofs((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setDeleteError(err.response?.data?.message ?? "Gagal menghapus bukti.");
    }
  };

  const grouped = {
    certificate: proofs.filter((p) => p.kind === "certificate"),
    proof_photo: proofs.filter((p) => p.kind === "proof_photo"),
    proof_video: proofs.filter((p) => p.kind === "proof_video"),
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        {[1, 2].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {error && <Alert variant="error">{error}</Alert>}
      {deleteError && <Alert variant="error">{deleteError}</Alert>}

      {!canAdd && (
        <div className="rounded-2xl bg-accent-light p-4 text-sm font-semibold text-accent-dark">
          Pendaftaran kamu masih dalam peninjauan. Pengelolaan bukti tersedia
          setelah akun disetujui.
        </div>
      )}

      {Object.entries(grouped).map(([kind, items]) => (
        <div key={kind} className="flex flex-col gap-3">
          <p className="text-sm font-bold text-ink-900">
            {KIND_META[kind]?.label}
          </p>
          {items.length === 0 && (
            <p className="text-sm text-ink-500">
              Belum ada {KIND_META[kind]?.label?.toLowerCase()}.
            </p>
          )}
          {items.map((proof) => (
            <ProofCard key={proof.id} proof={proof} onDelete={handleDelete} />
          ))}
          {canAdd && <UploadSlot kind={kind} onUploaded={handleUploaded} />}
        </div>
      ))}
    </div>
  );
}
