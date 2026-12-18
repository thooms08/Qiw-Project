const STATUS_MAP = {
  pending: { label: "Menunggu", cls: "bg-accent-light text-accent-dark" },
  approved: { label: "Disetujui", cls: "bg-green-50 text-success" },
  verified: { label: "Disetujui", cls: "bg-green-50 text-success" },
  rejected: { label: "Ditolak", cls: "bg-brand-light text-danger" },
  suspended: { label: "Ditangguhkan", cls: "bg-brand-light text-danger" },
  active: { label: "Aktif", cls: "bg-green-50 text-success" },
  manual: {
    label: "Perlu proses manual",
    cls: "bg-accent-light text-accent-dark",
  },
  succeeded: { label: "Selesai", cls: "bg-green-50 text-success" },
  failed: { label: "Gagal", cls: "bg-brand-light text-danger" },
  processing: { label: "Diproses", cls: "bg-link-light text-link-dark" },
  submitted: { label: "Diajukan", cls: "bg-link-light text-link-dark" },
};

export default function AdminStatusBadge({ status, labelOverride }) {
  const cfg = STATUS_MAP[status] ?? {
    label: status || "-",
    cls: "bg-surface text-ink-700",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${cfg.cls}`}
    >
      {labelOverride ?? cfg.label}
    </span>
  );
}
