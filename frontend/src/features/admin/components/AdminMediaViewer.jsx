import { useEffect, useState } from "react";
import { ExternalLink, FileText, Maximize2, X } from "lucide-react";
import { fetchAdminBlobUrl } from "../api";

/**
 * Penampil berkas privat Admin: foto (dengan pembesaran), video, dan PDF.
 * Berkas diambil lewat endpoint terautentikasi sebagai blob agar token tetap terjaga.
 */
export default function AdminMediaViewer({
  fileUrl,
  mime = "",
  label = "Berkas",
  compact = false,
}) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const isVideo = mime.startsWith("video/");
  const isPdf = mime === "application/pdf";

  useEffect(() => {
    let active = true;
    let createdUrl = null;
    setLoading(true);
    setError(false);

    fetchAdminBlobUrl(fileUrl)
      .then((url) => {
        createdUrl = url;
        if (active) {
          setBlobUrl(url);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [fileUrl]);

  if (loading) {
    return (
      <div
        className={`w-full animate-pulse rounded-2xl bg-surface ${compact ? "h-36" : "h-48"}`}
      />
    );
  }

  if (error || !blobUrl) {
    return (
      <div className="flex h-36 flex-col items-center justify-center rounded-2xl bg-surface p-4 text-center">
        <p className="text-xs font-semibold text-danger">Berkas gagal dimuat</p>
        <p className="mt-0.5 text-xs text-ink-500">{label}</p>
      </div>
    );
  }

  if (isVideo) {
    return (
      <div className="overflow-hidden rounded-2xl bg-ink-900">
        <video
          src={blobUrl}
          controls
          preload="metadata"
          className={`w-full bg-ink-900 object-contain ${compact ? "max-h-48" : "max-h-64"}`}
        />
      </div>
    );
  }

  if (isPdf) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl bg-surface p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-link-light text-link-dark">
              <FileText size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-ink-900">
              {label} (PDF)
            </span>
          </div>
          <a
            href={blobUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-link-light px-3 text-xs font-semibold text-link-dark transition-colors hover:bg-link-soft"
          >
            <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            Buka PDF
          </a>
        </div>
        <iframe
          src={blobUrl}
          title={label}
          className="h-56 w-full rounded-xl border border-line bg-canvas"
        />
      </div>
    );
  }

  return (
    <>
      <div className="group relative overflow-hidden rounded-2xl bg-surface">
        <img
          src={blobUrl}
          alt={label}
          className={`w-full object-cover ${compact ? "h-36" : "h-48"}`}
        />
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label={`Perbesar ${label}`}
          className="absolute bottom-2.5 right-2.5 flex h-9 items-center gap-1.5 rounded-full bg-ink-900/75 px-3 text-xs font-semibold text-white transition-transform hover:bg-ink-900 active:scale-95"
        >
          <Maximize2 size={14} strokeWidth={2} aria-hidden="true" />
          Perbesar
        </button>
      </div>

      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/85 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Tutup pratinjau"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-ink-900 shadow-float hover:bg-surface"
          >
            <X size={20} strokeWidth={2} />
          </button>
          <img
            src={blobUrl}
            alt={label}
            className="max-h-[88vh] max-w-full rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
