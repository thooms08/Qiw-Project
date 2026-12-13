import { useState } from 'react';
import { motion } from 'motion/react';
import Input from '../../../components/ui/Input';
import Alert from '../../../components/ui/Alert';
import RegionSelect from '../components/RegionSelect';

/**
 * Langkah 4: Alamat domisili.
 * Checkbox "sama dengan alamat KTP" mengunci kolom dan menyalin data KTP.
 */
export default function Step4Domicile({ registration, onNext, onBack }) {
  const ktpRegion = {
    province: registration?.ktp?.province_code
      ? { code: registration.ktp.province_code, name: registration.ktp.province_name }
      : null,
    regency: registration?.ktp?.regency_code
      ? { code: registration.ktp.regency_code, name: registration.ktp.regency_name }
      : null,
    district: registration?.ktp?.district_code
      ? { code: registration.ktp.district_code, name: registration.ktp.district_name }
      : null,
    village: registration?.ktp?.village_code
      ? { code: registration.ktp.village_code, name: registration.ktp.village_name }
      : null,
  };

  const [same, setSame] = useState(registration?.domicile_same_as_ktp ?? true);
  const [region, setRegion] = useState(() => {
    if (registration?.domicile?.province_code) {
      return {
        province: { code: registration.domicile.province_code, name: registration.domicile.province_name },
        regency: registration.domicile.regency_code
          ? { code: registration.domicile.regency_code, name: registration.domicile.regency_name }
          : null,
        district: registration.domicile.district_code
          ? { code: registration.domicile.district_code, name: registration.domicile.district_name }
          : null,
        village: registration.domicile.village_code
          ? { code: registration.domicile.village_code, name: registration.domicile.village_name }
          : null,
      };
    }
    return { province: null, regency: null, district: null, village: null };
  });
  const [addressDetail, setAddressDetail] = useState(registration?.domicile?.address_detail ?? '');
  const [postalCode, setPostalCode] = useState(registration?.domicile?.postal_code ?? '');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [saving, setSaving] = useState(false);

  const activeAddress = same ? (registration?.ktp?.address_detail ?? '') : addressDetail;
  const activePostal = same ? (registration?.ktp?.postal_code ?? '') : postalCode;

  const validate = () => {
    if (same) return {};
    const errs = {};
    if (!region.province?.code) errs.domicile_province_code = 'Provinsi wajib dipilih.';
    if (!region.regency?.code) errs.domicile_regency_code = 'Kabupaten/Kota wajib dipilih.';
    if (!addressDetail.trim()) errs.domicile_address_detail = 'Alamat detail wajib diisi.';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setFieldErrors(errs); return; }
    setSaving(true);
    setGeneralError('');
    try {
      await onNext({
        domicile_same_as_ktp: same,
        domicile_province_code: same ? ktpRegion.province?.code : region.province?.code,
        domicile_province_name: same ? ktpRegion.province?.name : region.province?.name,
        domicile_regency_code: same ? ktpRegion.regency?.code : region.regency?.code,
        domicile_regency_name: same ? ktpRegion.regency?.name : region.regency?.name,
        domicile_district_code: same ? ktpRegion.district?.code : region.district?.code,
        domicile_district_name: same ? ktpRegion.district?.name : region.district?.name,
        domicile_village_code: same ? ktpRegion.village?.code : region.village?.code,
        domicile_village_name: same ? ktpRegion.village?.name : region.village?.name,
        domicile_address_detail: activeAddress,
        domicile_postal_code: activePostal,
      });
    } catch (err) {
      setGeneralError(err.response?.data?.message ?? 'Gagal menyimpan. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 sm:gap-6">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          Alamat domisili
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Alamat tempat kamu tinggal dan menerima pesanan saat ini.
        </p>
      </div>

      {generalError && <Alert variant="error">{generalError}</Alert>}

      {/* Checkbox sama dengan KTP */}
      <label
        className={[
          'flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl border p-4 transition-colors',
          same ? 'border-link bg-link-light/60' : 'border-line bg-surface',
        ].join(' ')}
      >
        <input
          type="checkbox"
          checked={same}
          onChange={(e) => { setSame(e.target.checked); setFieldErrors({}); }}
          className="h-5 w-5 shrink-0 accent-brand"
        />
        <span className="text-sm font-semibold text-ink-900">
          Sama dengan alamat KTP
          {ktpRegion.regency && (
            <span className="ml-1 font-normal text-ink-500">
              ({ktpRegion.regency.name})
            </span>
          )}
        </span>
      </label>

      {/* Form domisili (hanya tampil bila berbeda) */}
      {!same && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-4 rounded-2xl bg-surface p-4 sm:p-5"
        >
          <RegionSelect
            value={region}
            onChange={(v) => { setRegion(v); setFieldErrors({}); }}
            errors={fieldErrors}
            prefix="domicile"
          />
          <Input
            id="domicile_address_detail"
            label="Alamat detail domisili"
            required
            value={addressDetail}
            onChange={(e) => { setAddressDetail(e.target.value); setFieldErrors((p) => ({ ...p, domicile_address_detail: undefined })); }}
            error={fieldErrors.domicile_address_detail}
            placeholder="Jl. Contoh No. 2 RT 001/004"
          />
          <Input
            id="domicile_postal_code"
            label="Kode pos (opsional)"
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            placeholder="12345"
          />
        </motion.div>
      )}

      <div className="flex gap-3">
        <button type="button" onClick={onBack}
          className="h-12 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line active:scale-95">
          Kembali
        </button>
        <button type="submit" disabled={saving}
          className="h-12 flex-[2] rounded-btn bg-brand text-base font-semibold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50">
          {saving ? 'Menyimpan...' : 'Lanjut'}
        </button>
      </div>
    </form>
  );
}
