import { useState } from 'react';
import { CheckCircle, Shield } from 'lucide-react';
import Alert from '../../../components/ui/Alert';
import { submitRegistrationRequest } from '../api';

const GENDER_LABEL = { L: 'Laki-laki', P: 'Perempuan' };
const RISK_LABEL = { low: 'Kategori Umum', medium: 'Kategori Menengah', high: 'Kategori Khusus' };
const FILE_KIND_LABEL = {
  ktp: 'Foto KTP',
  selfie: 'Foto wajah (selfie)',
  proof_photo: 'Foto bukti pekerjaan',
  proof_video: 'Video bukti pekerjaan',
  certificate: 'Bukti sertifikasi',
};

function ReviewRow({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex flex-col gap-0.5 border-b border-line py-2.5 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <span className="shrink-0 text-xs font-medium text-ink-500 sm:w-36 sm:text-sm">{label}</span>
      <span className="text-sm font-semibold text-ink-900 sm:text-right">{value}</span>
    </div>
  );
}

/**
 * Langkah 7: Tinjau & kirim.
 */
export default function Step7Review({ registration, onBack, onSubmitSuccess }) {
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!consent || submitting || submitted) return;
    setSubmitting(true);
    setError('');
    try {
      const reg = await submitRegistrationRequest();
      setSubmitted(true);
      onSubmitSuccess?.(reg);
    } catch (err) {
      const reqErrors = err.response?.data?.requirement_errors;
      if (reqErrors?.length) {
        setError('Berkas belum lengkap:\n' + reqErrors.join('\n'));
      } else {
        setError(err.response?.data?.message ?? 'Gagal mengirim pendaftaran. Coba lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const ktp = registration?.ktp ?? {};
  const domicile = registration?.domicile_same_as_ktp ? ktp : (registration?.domicile ?? {});
  const domicileLabel = registration?.domicile_same_as_ktp ? '(sama dengan alamat KTP)' : '';

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 sm:gap-6">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          Tinjau & kirim pendaftaran
        </h2>
        <p className="mt-1 text-sm text-ink-500">Periksa kembali data kamu sebelum dikirim untuk verifikasi admin.</p>
      </div>

      {error && (
        <Alert variant="error">
          {error.split('\n').map((line, i) => <p key={i}>{line}</p>)}
        </Alert>
      )}

      {/* Jenis pekerjaan */}
      <section className="rounded-2xl bg-surface p-4">
        <p className="mb-3 text-sm font-bold text-ink-900">Jenis pekerjaan</p>
        <ReviewRow label="Jenis" value={registration?.service_type?.name} />
        <ReviewRow label="Kategori" value={RISK_LABEL[registration?.service_type?.category?.risk_level] ?? '-'} />
      </section>

      {/* Identitas */}
      <section className="rounded-2xl bg-surface p-4">
        <p className="mb-3 text-sm font-bold text-ink-900">Identitas</p>
        <ReviewRow label="NIK" value={registration?.nik_masked ?? '****'} />
        <ReviewRow label="Nama" value={registration?.full_name} />
        <ReviewRow label="Tempat lahir" value={registration?.birth_place} />
        <ReviewRow label="Tanggal lahir" value={registration?.birth_date} />
        <ReviewRow label="Jenis kelamin" value={GENDER_LABEL[registration?.gender]} />
      </section>

      {/* Alamat KTP */}
      <section className="rounded-2xl bg-surface p-4">
        <p className="mb-3 text-sm font-bold text-ink-900">Alamat KTP</p>
        <ReviewRow label="Provinsi" value={ktp.province_name} />
        <ReviewRow label="Kab/Kota" value={ktp.regency_name} />
        <ReviewRow label="Kecamatan" value={ktp.district_name} />
        <ReviewRow label="Kel/Desa" value={ktp.village_name} />
        <ReviewRow label="Alamat" value={ktp.address_detail} />
      </section>

      {/* Domisili */}
      <section className="rounded-2xl bg-surface p-4">
        <p className="mb-3 text-sm font-bold text-ink-900">
          Alamat domisili {domicileLabel}
        </p>
        {registration?.domicile_same_as_ktp ? (
          <p className="text-sm text-ink-500">Sama dengan alamat KTP.</p>
        ) : (
          <>
            <ReviewRow label="Provinsi" value={domicile.province_name} />
            <ReviewRow label="Kab/Kota" value={domicile.regency_name} />
            <ReviewRow label="Kecamatan" value={domicile.district_name} />
            <ReviewRow label="Kel/Desa" value={domicile.village_name} />
            <ReviewRow label="Alamat" value={domicile.address_detail} />
          </>
        )}
      </section>

      {/* Berkas */}
      <section className="rounded-2xl bg-surface p-4">
        <p className="mb-3 text-sm font-bold text-ink-900">Berkas yang diunggah</p>
        {registration?.files?.length ? (
          <ul className="flex flex-col gap-1">
            {Object.entries(registration.file_counts ?? {}).filter(([, v]) => v > 0).map(([kind, count]) => (
              <li key={kind} className="flex items-center gap-2 text-sm text-ink-700">
                <CheckCircle size={14} strokeWidth={2} className="shrink-0 text-success" aria-hidden="true" />
                <span>{FILE_KIND_LABEL[kind] ?? kind}: {count} berkas</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">Belum ada berkas.</p>
        )}
      </section>

      {/* Persetujuan */}
      <div className="rounded-2xl border border-line p-4">
        <div className="flex items-start gap-3 mb-3">
          <Shield size={20} strokeWidth={1.75} className="shrink-0 text-link mt-0.5" aria-hidden="true" />
          <p className="text-sm font-bold text-ink-900">Persetujuan penggunaan data pribadi</p>
        </div>
        <p className="text-sm text-ink-700 mb-4">
          Data yang kamu berikan (termasuk NIK, foto KTP, selfie, dan data kesehatan) digunakan semata-mata untuk proses verifikasi identitas dan keahlian Mitra oleh tim QIW. Data tidak akan dijual atau dibagikan ke pihak ketiga tanpa persetujuanmu.
        </p>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
            required
          />
          <span className="text-sm font-semibold text-ink-900">
            Saya menyetujui penggunaan data pribadi di atas, dan menyatakan bahwa seluruh informasi yang saya isi adalah benar.
          </span>
        </label>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={onBack} disabled={submitting}
          className="h-12 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line active:scale-95 disabled:opacity-50">
          Kembali
        </button>
        <button
          type="submit"
          disabled={!consent || submitting || submitted}
          className="h-12 flex-[2] rounded-btn bg-brand text-base font-semibold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
        >
          {submitting ? 'Mengirim...' : submitted ? 'Terkirim' : 'Kirim pendaftaran'}
        </button>
      </div>
    </form>
  );
}
