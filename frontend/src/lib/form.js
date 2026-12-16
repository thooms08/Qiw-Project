/**
 * Helper validasi form (Butir 12):
 * - Memetakan respons 422 Laravel ke objek { field: message }.
 * - Memindahkan fokus ke kolom bermasalah pertama saat submit.
 */
export function mapValidationErrors(err) {
  const serverErrors = err?.response?.data?.errors;
  if (!serverErrors || typeof serverErrors !== 'object') return null;

  const mapped = {};
  for (const [key, value] of Object.entries(serverErrors)) {
    mapped[key] = Array.isArray(value) ? value[0] : String(value);
  }
  return mapped;
}

export function focusFirstInvalidField(container = document) {
  const root = container?.current ?? container ?? document;
  window.requestAnimationFrame(() => {
    const target = root?.querySelector?.(
      '[aria-invalid="true"], input.border-danger, textarea.border-danger, select.border-danger',
    );
    if (target && typeof target.focus === 'function') {
      target.focus();
      target.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }
  });
}
