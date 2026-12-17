const STATUS_CONFIG = {
  waiting_payment:    { label: 'Menunggu Pembayaran', color: 'bg-accent-light text-accent-dark' },
  waiting_confirmation:{ label: 'Menunggu Konfirmasi',  color: 'bg-link-light text-link-dark' },
  on_the_way:         { label: 'Dalam Perjalanan',     color: 'bg-link-light text-link-dark' },
  partner_arrived:    { label: 'Mitra Sudah Tiba',     color: 'bg-accent-light text-accent-dark' },
  waiting_duration_approval: { label: 'Menunggu Persetujuan Durasi', color: 'bg-accent-light text-accent-dark' },
  in_progress:        { label: 'Sedang Dikerjakan',    color: 'bg-link text-white' },
  pending_customer_confirm: { label: 'Menunggu Konfirmasi Customer', color: 'bg-link-light text-link-dark' },
  completed:          { label: 'Selesai',              color: 'bg-success/10 text-success' },
  cancelled:          { label: 'Dibatalkan',           color: 'bg-surface text-ink-500' },
  rejected:           { label: 'Ditolak',              color: 'bg-brand-light text-danger' },
  expired:            { label: 'Kedaluwarsa',          color: 'bg-surface text-ink-500' },
  refunded:           { label: 'Direfund',             color: 'bg-surface text-ink-500' },
};

export default function OrderStatusBadge({ status, className = '' }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: 'bg-surface text-ink-500' };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${cfg.color} ${className}`}>
      {cfg.label}
    </span>
  );
}
