import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button";

/**
 * Dialog konfirmasi untuk tindakan Admin yang mengubah data.
 * Mendukung alasan wajib (mis. penolakan atau penangguhan).
 */
export default function ConfirmActionDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Konfirmasi",
  confirmVariant = "primary",
  requireReason = false,
  reasonLabel = "Alasan",
  reasonPlaceholder = "Tuliskan alasan yang jelas dan sopan...",
  minReasonLength = 5,
  loading = false,
  serverError = "",
}) {
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (open) {
      setReason("");
      setLocalError("");
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (requireReason && reason.trim().length < minReasonLength) {
      setLocalError(
        `${reasonLabel} wajib diisi minimal ${minReasonLength} karakter.`,
      );
      return;
    }
    setLocalError("");
    onConfirm(requireReason ? reason.trim() : undefined);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/45 p-0 sm:items-center sm:p-4"
      onClick={() => !loading && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-canvas p-6 shadow-float sm:rounded-2xl"
      >
        <h2 className="text-lg font-extrabold tracking-tight text-ink-900">
          {title}
        </h2>
        {description && (
          <p className="mt-1.5 text-sm leading-relaxed text-ink-700">
            {description}
          </p>
        )}

        {requireReason && (
          <div className="mt-4 flex flex-col gap-1.5">
            <label
              htmlFor="admin-action-reason"
              className="text-sm font-semibold text-ink-700"
            >
              {reasonLabel} <span className="text-brand">*</span>
            </label>
            <textarea
              id="admin-action-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setLocalError("");
              }}
              placeholder={reasonPlaceholder}
              disabled={loading}
              className="w-full rounded-btn border border-line bg-canvas p-3 text-sm text-ink-900 placeholder:text-ink-300 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
            />
          </div>
        )}

        {(localError || serverError) && (
          <p
            role="alert"
            className="mt-3 rounded-btn bg-brand-light px-3 py-2 text-sm font-medium text-danger"
          >
            {localError || serverError}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            disabled={loading}
            onClick={onClose}
          >
            Batal
          </Button>
          <Button type="submit" variant={confirmVariant} isLoading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}
