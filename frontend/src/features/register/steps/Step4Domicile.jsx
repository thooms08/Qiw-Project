import { useRef, useState } from 'react';
import { focusFirstInvalidField, mapValidationErrors } from '../../../lib/form';
import { motion } from 'motion/react';
import { Crosshair, MapPin } from 'lucide-react';
import Input from '../../../components/ui/Input';
import Alert from '../../../components/ui/Alert';
import RegionSelect from '../components/RegionSelect';

/**
 * Langkah 4: Alamat domisili + titik koordinat Mitra.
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
  const [coords, setCoords] = useState(() => {
    if (registration?.latitude != null && registration?.longitude != null) {
      return { lat: Number(registration.latitude), lng: Number(registration.longitude) };
    }
    return null;
  });
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

  const activeAddress = same ? (registration?.ktp?.address_detail ?? '') : addressDetail;
  const activePostal = same ? (registration?.ktp?.postal_code ?? '') : postalCode;

  // Wilayah aktif untuk pratinjau (KTP saat same, pilihan manual bila beda)
  const activeRegion = same ? ktpRegion : region;

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setGeoError('Perangkat tidak mendukung geolokasi. Lewati langkah ini — koordinat bisa diisi nanti di profil.');
      return;
    }
    setGeoLoading(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoLoading(false);
      },
      () => {
        setGeoError('Izin lokasi ditolak atau tidak tersedia. Aktifkan lokasi perangkat lalu coba lagi.');
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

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
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      focusFirstInvalidField(formRef);
      return;
    }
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
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
      });
    } catch (err) {
      const mapped = mapValidationErrors(err);
      if (mapped) {
        setFieldErrors(mapped);
        focusFirstInvalidField(formRef);
      } else {
        setGeneralError(err.response?.data?.message ?? 'Gagal menyimpan. Coba lagi.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 sm:gap-6">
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

      {/* Titik koordinat Mitra */}
      <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4">
        <p className="text-sm font-bold text-ink-900">Titik koordinat kamu</p>
        <p className="text-xs text-ink-500">
          Dipakai untuk perkiraan jarak dan waktu tempuh menuju lokasi Customer.
        </p>
        <button
          type="button"
          onClick={handleGeolocate}
          disabled={geoLoading}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-btn border border-line bg-canvas text-sm font-semibold text-ink-700 transition-colors hover:bg-link-light hover:text-link-dark disabled:opacity-50 active:scale-[0.98]"
        >
          <Crosshair size={16} strokeWidth={1.75} aria-hidden="true" />
          {geoLoading ? 'Mendapatkan lokasi...' : coords ? 'Perbarui titik koordinat' : 'Sesuaikan titik koordinat'}
        </button>
        {coords && (
          <p className="flex items-center gap-1.5 rounded-btn bg-green-50 px-3 py-2 text-xs font-medium text-success">
            <MapPin size={13} strokeWidth={2} aria-hidden="true" />
            Koordinat tersimpan: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
          </p>
        )}
        {geoError && <p className="text-xs text-danger">{geoError}</p>}
      </div>

      {/* Pratinjau alamat domisili lengkap */}
      <div className="rounded-2xl bg-surface p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-500">Pratinjau alamat domisili</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-900">
          {[
            activeAddress,
            activeRegion?.village?.name,
            activeRegion?.district?.name,
            activeRegion?.regency?.name,
            activeRegion?.province?.name,
            activePostal,
          ].filter(Boolean).join(', ') || 'Belum lengkap.'}
        </p>
      </div>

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
