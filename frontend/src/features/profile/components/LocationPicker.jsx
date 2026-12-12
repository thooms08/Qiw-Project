import { useEffect, useState } from 'react';
import { Crosshair, MapPin } from 'lucide-react';
import RegionSelect from './RegionSelect';
import Input from '../../../components/ui/Input';

/**
 * Komponen pengisian lokasi Customer:
 * - RegionSelect bertingkat (provinsi → kab/kota → kecamatan → kelurahan)
 * - Input alamat detail dan patokan
 * - Tombol "Gunakan lokasi saat ini" untuk mengisi koordinat via Geolocation API
 * - Koordinat lat/lng tersimpan sebagai angka
 */
export default function LocationPicker({
  value,
  onChange,
  errors = {},
}) {
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');

  const set = (patch) => onChange({ ...value, ...patch });

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setGeoError('Perangkat tidak mendukung geolokasi.');
      return;
    }
    setGeoLoading(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        set({
          location_latitude: pos.coords.latitude,
          location_longitude: pos.coords.longitude,
        });
        setGeoLoading(false);
      },
      () => {
        setGeoError('Izin lokasi ditolak atau tidak tersedia. Aktifkan lokasi perangkat.');
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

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

      {/* Koordinat — tombol geolokasi */}
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink-700">
          Titik lokasi <span className="text-brand">*</span>
        </p>
        <button
          type="button"
          onClick={handleGeolocate}
          disabled={geoLoading}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-btn border border-line bg-canvas text-sm font-semibold text-ink-700 transition-colors hover:bg-link-light hover:text-link-dark disabled:opacity-50"
        >
          <Crosshair size={16} strokeWidth={1.75} aria-hidden="true" />
          {geoLoading ? 'Mendapatkan lokasi...' : 'Gunakan lokasi saat ini'}
        </button>

        {hasCoords && (
          <div className="mt-2 flex items-center gap-2 rounded-btn bg-green-50 px-3 py-2 text-xs text-success">
            <MapPin size={13} strokeWidth={2} aria-hidden="true" />
            Koordinat tersimpan: {value.location_latitude?.toFixed(5)}, {value.location_longitude?.toFixed(5)}
          </div>
        )}

        {geoError && (
          <p className="mt-1 text-xs text-danger">{geoError}</p>
        )}
        {errors.location_latitude && (
          <p className="mt-1 text-xs text-danger">{errors.location_latitude}</p>
        )}
      </div>
    </div>
  );
}
