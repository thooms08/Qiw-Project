import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Clock, FileEdit, XCircle } from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { getRegistrationRequest } from '../../features/register/api';
import Button from '../../components/ui/Button';
import NotificationBell from '../../components/ui/NotificationBell';

const STATUS_CONFIG = {
  draft: {
    icon: FileEdit,
    color: 'text-ink-500',
    bgColor: 'bg-surface',
    title: 'Pendaftaran belum selesai',
    message: 'Kamu belum menyelesaikan pendaftaran. Lanjutkan dari langkah terakhir untuk mengajukan pendaftaran Mitra.',
  },
  pending: {
    icon: Clock,
    color: 'text-accent-dark',
    bgColor: 'bg-accent-light',
    title: 'Pendaftaran dalam peninjauan',
    message: 'Pendaftaranmu berhasil dikirim dan sedang menunggu verifikasi. Proses ini memerlukan beberapa hari kerja. Kamu baru dapat memasang katalog layanan setelah akun disetujui.',
  },
  approved: {
    icon: CheckCircle,
    color: 'text-success',
    bgColor: 'bg-success/10',
    title: 'Akun disetujui',
    message: 'Selamat! Akun Mitra kamu sudah disetujui. Kamu sekarang dapat mulai memasang layanan dan menerima pesanan.',
  },
  rejected: {
    icon: XCircle,
    color: 'text-danger',
    bgColor: 'bg-brand-light',
    title: 'Pendaftaran ditolak',
    message: 'Maaf, pendaftaranmu belum disetujui. Periksa alasan di bawah ini dan ajukan ulang bila diperlukan.',
  },
};

/**
 * Halaman status pendaftaran Mitra (draft/pending/approved/rejected).
 */
export default function RegistrationStatusPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [registration, setRegistration] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRegistrationRequest()
      .then(setRegistration)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const status = registration?.status ?? 'draft';
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  const Icon = cfg.icon;

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" aria-label="Memuat..." />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      {/* Header */}
      <header className="border-b border-line px-4 py-4">
        <div className="mx-auto flex max-w-lg items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-btn bg-brand text-base font-extrabold text-white">Q</span>
            <span className="text-sm font-semibold text-ink-500">Mitra QIW</span>
          </div>
          <NotificationBell />
        </div>
      </header>

      <main className="flex-1 px-4 py-8">
        <div className="mx-auto max-w-lg">
          {/* Status card */}
          <div className={`flex flex-col items-center gap-4 rounded-2xl p-6 text-center ${cfg.bgColor}`}>
            <Icon size={48} strokeWidth={1.5} className={cfg.color} aria-hidden="true" />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-ink-900">{cfg.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-700">{cfg.message}</p>
            </div>
          </div>

          {/* Alasan penolakan */}
          {status === 'rejected' && registration?.rejection_reason && (
            <div className="mt-4 rounded-2xl bg-brand-light p-4">
              <p className="text-sm font-bold text-danger">Alasan:</p>
              <p className="mt-1 text-sm text-ink-700">{registration.rejection_reason}</p>
            </div>
          )}

          {/* Ringkasan pendaftaran */}
          {registration && registration.status !== 'draft' && (
            <div className="mt-6 rounded-2xl bg-surface p-4">
              <p className="mb-3 text-sm font-bold text-ink-900">Ringkasan pendaftaran</p>
              <dl className="flex flex-col gap-2">
                <div className="flex justify-between text-sm">
                  <dt className="text-ink-500">Nama</dt>
                  <dd className="font-semibold text-ink-900">{registration.full_name}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-ink-500">NIK</dt>
                  <dd className="font-semibold text-ink-900">{registration.nik_masked ?? '****'}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-ink-500">Jenis pekerjaan</dt>
                  <dd className="font-semibold text-ink-900">{registration.service_type?.name ?? '-'}</dd>
                </div>
                {registration.submitted_at && (
                  <div className="flex justify-between text-sm">
                    <dt className="text-ink-500">Tanggal kirim</dt>
                    <dd className="font-semibold text-ink-900">
                      {new Date(registration.submitted_at).toLocaleDateString('id-ID', {
                        day: 'numeric', month: 'long', year: 'numeric',
                      })}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Aksi */}
          <div className="mt-6 flex flex-col gap-3">
            {status === 'draft' && (
              <button
                type="button"
                onClick={() => navigate('/daftar-mitra')}
                className="h-12 w-full rounded-btn bg-brand text-base font-semibold text-white hover:bg-brand-hover active:scale-[0.98]"
              >
                Lanjutkan pendaftaran
              </button>
            )}
            {status === 'approved' && (
              <button
                type="button"
                onClick={() => navigate('/partner')}
                className="h-12 w-full rounded-btn bg-brand text-base font-semibold text-white hover:bg-brand-hover active:scale-[0.98]"
              >
                Buka dasbor Mitra
              </button>
            )}
            <Button variant="ghost" fullWidth onClick={logout}>
              Keluar dari akun
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
