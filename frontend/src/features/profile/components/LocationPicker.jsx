import { MapPin } from 'lucide-react';
import RegionSelect from './RegionSelect';
import Input from '../../../components/ui/Input';
import MapPicker from '../../../components/ui/MapPicker';

/**
 * Komponen pengisian lokasi Customer:
 * - RegionSelect bertingkat (provinsi → kab/kota → kecamatan → kelurahan)
 * - Input alamat detail dan patokan
 * - MapPicker interaktif: ketuk peta / seret pin / tombol "Lokasi saya" → isi koordinat
 */
export default function LocationPicker({
  value,
  onChange,
  errors = {},
}) {
  const set = (patch) => onChange({ ...value, ...patch });

  const hasCoords = value?.location_latitude != null && value?.location_longitude != null;

  return (
    <div className="flex flex-col gap-4">
      {/* Wilayah bertingkat */}
      <RegionSelect
        value={{
          province: value?.location_province_code
            ? { code: value.location_province_code, name: value.location_province_name }
            : null,
          regency: value?.location_regency_code
            ? { code: value.location_regency_code, name: value.location_regency_name }
            : null,
          district: value?.location_district_code
            ? { code: value.location_district_code, name: value.location_district_name }
            : null,
          village: value?.location_village_code
            ? { code: value.location_village_code, name: value.location_village_name }
            : null,
        }}
        onChange={(region) => {
          set({
            location_province_code: region.province?.code ?? null,
            location_province_name: region.province?.name ?? null,
            location_regency_code: region.regency?.code ?? null,
            location_regency_name: region.regency?.name ?? null,
            location_district_code: region.district?.code ?? null,
            location_district_name: region.district?.name ?? null,
            location_village_code: region.village?.code ?? null,
            location_village_name: region.village?.name ?? null,
          });
        }}
        errors={{
          province: errors.location_province_code,
          regency: errors.location_regency_code,
        }}
      />

      <Input
        id="location_address_detail"
        label="Alamat detail"
        placeholder="Nama jalan, nomor rumah, RT/RW, nama gedung..."
        value={value?.location_address_detail ?? ''}
        onChange={(e) => set({ location_address_detail: e.target.value })}
        error={errors.location_address_detail}
        required
      />

      <Input
        id="location_landmark"
        label="Patokan (opsional)"
        placeholder="Dekat masjid, minimarket, atau gedung terkenal..."
        value={value?.location_landmark ?? ''}
        onChange={(e) => set({ location_landmark: e.target.value })}
        error={errors.location_landmark}
      />

      {/* Peta interaktif — pin lokasi */}
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink-700">
          Titik lokasi <span className="text-brand">*</span>
        </p>
        <p className="mb-2 text-xs text-ink-500">
          Ketuk peta, seret pin, atau gunakan tombol lokasi di sudut kanan bawah peta untuk menentukan titik tepat rumah/tempat kamu.
        </p>

        <MapPicker
          lat={value?.location_latitude ?? null}
          lng={value?.location_longitude ?? null}
          onChange={(lat, lng) => set({ location_latitude: lat, location_longitude: lng })}
          height="300px"
        />

        {hasCoords && (
          <div className="mt-2 flex items-center gap-2 rounded-btn bg-green-50 px-3 py-2 text-xs text-success">
            <MapPin size={13} strokeWidth={2} aria-hidden="true" />
            Pin tersimpan: {value.location_latitude?.toFixed(6)}, {value.location_longitude?.toFixed(6)}
          </div>
        )}

        {errors.location_latitude && (
          <p className="mt-1 text-xs text-danger">{errors.location_latitude}</p>
        )}
      </div>
    </div>
  );
}
