import { useState } from 'react';
import { CheckCircle, Circle } from 'lucide-react';
import FileUploadSlot from '../components/FileUploadSlot';
import Alert from '../../../components/ui/Alert';

const KIND_META = {
  ktp: { label: 'Foto KTP', hint: 'Pastikan terbaca jelas, tidak terpotong.' },
  selfie: { label: 'Foto wajah (selfie)', hint: 'Foto ini akan menjadi foto profil Mitra kamu setelah disetujui.' },
  proof_photo: { label: 'Foto bukti pekerjaan', hint: 'Foto kegiatan atau hasil kerja.' },
  proof_video: { label: 'Video bukti pekerjaan', hint: 'Minimal 15 detik, tampilkan aktivitas kerja.' },
  certificate: { label: 'Bukti sertifikasi', hint: 'SIM, sertifikat, portofolio, atau surat pengakuan.' },
};

/**
 * Langkah 6: Validasi berkas.
 * Semua file sudah diunggah per AJAX; komponen ini hanya menampilkan
 * slot per jenis, penghitung progres, dan tombol lanjut.
 */
export default function Step6Files({ registration, onNext, onBack }) {
  const requirements = registration?.requirements ?? { ktp: 1, selfie: 1, proof_photo: 3, proof_video: 1, certificate: 0 };
  const [fileCounts, setFileCounts] = useState(registration?.file_counts ?? { ktp: 0, selfie: 0, proof_photo: 0, proof_video: 0, certificate: 0 });
  const [files, setFiles] = useState(registration?.files ?? []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = (kind, uploadedFile) => {
    setFiles((prev) => [...prev, { ...uploadedFile, kind }]);
    setFileCounts((prev) => ({ ...prev, [kind]: (prev[kind] ?? 0) + 1 }));
  };

  const handleDelete = (kind, fileId) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
    setFileCounts((prev) => ({ ...prev, [kind]: Math.max(0, (prev[kind] ?? 1) - 1) }));
  };

  const isMet = (kind) => (fileCounts[kind] ?? 0) >= (requirements[kind] ?? 0);
  const allMet = Object.entries(requirements).every(([k, min]) => min === 0 || isMet(k));

  const handleNext = async () => {
    setSubmitting(true);
    setError('');
    try {
      await onNext();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal melanjutkan. Pastikan semua berkas sudah diunggah.');
    } finally {
      setSubmitting(false);
    }
  };

  const kinds = Object.entries(requirements).filter(([, min]) => min > 0).map(([k]) => k);
  // Pastikan ktp dan selfie selalu tampil
  const allKinds = ['ktp', 'selfie', ...kinds.filter((k) => k !== 'ktp' && k !== 'selfie')];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900">Validasi berkas</h2>
        <p className="mt-1 text-sm text-ink-500">
          Unggah semua berkas yang diperlukan untuk jenis pekerjaan: <strong>{registration?.service_type?.name}</strong>.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Checklist progres */}
      <div className="rounded-2xl bg-surface p-4">
        <p className="mb-3 text-sm font-bold text-ink-900">Progres berkas</p>
        <ul className="flex flex-col gap-2">
          {allKinds.map((kind) => {
            const min = requirements[kind] ?? 1;
            const count = fileCounts[kind] ?? 0;
            const met = count >= min;
            return (
              <li key={kind} className="flex items-center gap-2 text-sm">
                {met
                  ? <CheckCircle size={16} strokeWidth={2} className="shrink-0 text-success" aria-hidden="true" />
                  : <Circle size={16} strokeWidth={2} className="shrink-0 text-ink-300" aria-hidden="true" />}
                <span className={met ? 'text-ink-900' : 'text-ink-500'}>
                  {KIND_META[kind]?.label ?? kind}: {count}/{min}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Slot unggah per jenis */}
      {allKinds.map((kind) => {
        const min = requirements[kind] ?? 1;
        const existing = files.filter((f) => f.kind === kind);
        const slots = Array.from({ length: Math.max(min, existing.length + (existing.length < min ? 1 : 0)) }, (_, i) => ({
          index: i,
          file: existing[i] ?? null,
        }));

        return (
          <div key={kind} className="flex flex-col gap-3">
            <p className="text-base font-bold text-ink-900">
              {KIND_META[kind]?.label}
              <span className="ml-1 text-sm font-normal text-ink-500">
                (min. {min})
              </span>
            </p>
            {slots.map(({ index, file }) => (
              <FileUploadSlot
                key={file?.id ?? `empty-${index}`}
                kind={kind}
                label={`${KIND_META[kind]?.label} ${slots.length > 1 ? index + 1 : ''}`}
                hint={KIND_META[kind]?.hint}
                initialFile={file}
                onUpload={(uploaded) => handleUpload(kind, uploaded)}
                onDelete={(fileId) => handleDelete(kind, fileId)}
              />
            ))}
          </div>
        );
      })}

      <div className="flex gap-3">
        <button type="button" onClick={onBack}
          className="h-12 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line active:scale-95">
          Kembali
        </button>
        <button
          type="button"
          onClick={handleNext}
          disabled={!allMet || submitting}
          className="h-12 flex-[2] rounded-btn bg-brand text-base font-semibold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
        >
          {submitting ? 'Menyimpan...' : allMet ? 'Lanjut' : 'Lengkapi berkas dulu'}
        </button>
      </div>
    </div>
  );
}
