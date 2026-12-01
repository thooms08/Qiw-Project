import { Loader2, MapPin } from 'lucide-react';
import Button from '../../../components/ui/Button';
import BottomSheet from '../../../components/ui/BottomSheet';

/**
 * Popup izin lokasi: minta izin sekali dengan penjelasan manfaat.
 * Semua kondisi (diizinkan, ditolak, tidak didukung, timeout) ditangani
 * oleh useGeolocation; sheet ini hanya meminta persetujuan awal.
 */
export default function LocationPermissionSheet({ open, onAllow, onDecline, isRequesting }) {
  return (
    <BottomSheet
      open={open}
      onClose={onDecline}
      title="Cari mitra terdekat"
      footer={
        <div className="flex flex-col gap-3 sm:flex-row-reverse">
          <Button
            variant="primary"
            fullWidth
            onClick={onAllow}
            isLoading={isRequesting}
          >
            Izinkan lokasi
          </Button>
          <Button variant="ghost" fullWidth onClick={onDecline}>
            Nanti saja
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-link-light">
            <MapPin size={30} className="text-link" strokeWidth={1.75} aria-hidden="true" />
          </span>
        </div>
        <p className="text-center text-sm text-ink-700">
          Dengan mengizinkan akses lokasi, QIW bisa menampilkan mitra paling
          dekat dengan posisimu dan menghitung jarak ke lokasi pekerjaan.
          Kamu tetap bisa memakai QIW tanpa berbagi lokasi.
        </p>
        <p className="text-center text-xs text-ink-500">
          {isRequesting ? 'Meminta izin perangkat...' : 'Izin hanya diminta sekali, bisa diubah kapan saja.'}
          {isRequesting && (
            <Loader2 size={14} className="ml-1 inline animate-spin" aria-hidden="true" />
          )}
        </p>
      </div>
    </BottomSheet>
  );
}
