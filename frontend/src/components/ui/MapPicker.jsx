import { useEffect, useRef, useState } from 'react';
import { Crosshair, MapPin } from 'lucide-react';

/**
 * MapPicker — peta interaktif berbasis Leaflet + OpenStreetMap (tanpa API key).
 *
 * Props:
 *   lat          {number|null}  — latitude awal pin
 *   lng          {number|null}  — longitude awal pin
 *   onChange     {(lat, lng) => void} — dipanggil setiap kali pin dipindah
 *   height       {string}       — tinggi kontainer peta, default "280px"
 *   disabled     {boolean}      — nonaktifkan interaksi
 *
 * Cara pakai:
 *   <MapPicker lat={-6.2} lng={106.8} onChange={(lat, lng) => set({ lat, lng })} />
 */
export default function MapPicker({ lat, lng, onChange, height = '280px', disabled = false }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState('');

  // Koordinat default: tengah Indonesia jika belum ada titik
  const defaultLat = lat ?? -2.5;
  const defaultLng = lng ?? 118.0;
  const defaultZoom = lat != null ? 16 : 5;

  // Inisialisasi Leaflet sekali saat mount
  useEffect(() => {
    if (mapRef.current) return; // sudah diinisialisasi

    let L;
    import('leaflet').then((mod) => {
      L = mod.default;

      // Fix path ikon Leaflet default (Vite mengganti path assets)
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      if (!containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: defaultZoom,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      // Buat ikon merah custom (warna brand)
      const redIcon = L.divIcon({
        className: '',
        html: `<div style="
          width:28px;height:36px;
          background:#E5322D;
          border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          border:3px solid #fff;
          box-shadow:0 2px 8px rgba(0,0,0,0.35);
        "></div>`,
        iconSize: [28, 36],
        iconAnchor: [14, 36],
        popupAnchor: [0, -36],
      });

      // Tambah marker jika koordinat sudah ada
      if (lat != null && lng != null) {
        const marker = L.marker([lat, lng], {
          draggable: !disabled,
          icon: redIcon,
        }).addTo(map);

        marker.on('dragend', (e) => {
          const { lat: newLat, lng: newLng } = e.target.getLatLng();
          onChange?.(newLat, newLng);
        });

        markerRef.current = marker;
      }

      // Klik di peta → pindahkan pin
      map.on('click', (e) => {
        if (disabled) return;
        const { lat: newLat, lng: newLng } = e.latlng;

        if (markerRef.current) {
          markerRef.current.setLatLng([newLat, newLng]);
        } else {
          const marker = L.marker([newLat, newLng], {
            draggable: true,
            icon: redIcon,
          }).addTo(map);

          marker.on('dragend', (ev) => {
            const { lat: dLat, lng: dLng } = ev.target.getLatLng();
            onChange?.(dLat, dLng);
          });

          markerRef.current = marker;
        }

        onChange?.(newLat, newLng);
      });

      mapRef.current = { map, L, redIcon };
      setReady(true);
    });

    return () => {
      if (mapRef.current?.map) {
        mapRef.current.map.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkronkan posisi marker jika lat/lng berubah dari luar
  useEffect(() => {
    if (!mapRef.current || lat == null || lng == null) return;
    const { map, L, redIcon } = mapRef.current;

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const marker = L.marker([lat, lng], {
        draggable: !disabled,
        icon: redIcon,
      }).addTo(map);

      marker.on('dragend', (e) => {
        const { lat: dLat, lng: dLng } = e.target.getLatLng();
        onChange?.(dLat, dLng);
      });

      markerRef.current = marker;
    }

    map.setView([lat, lng], Math.max(map.getZoom(), 15));
  }, [lat, lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tombol "Lokasi saya" — geolocation → pindahkan pin
  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setLocateError('Perangkat tidak mendukung geolokasi.');
      return;
    }
    setLocating(true);
    setLocateError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newLat = pos.coords.latitude;
        const newLng = pos.coords.longitude;
        onChange?.(newLat, newLng);
        setLocating(false);
      },
      () => {
        setLocateError('Izin lokasi ditolak. Aktifkan akses lokasi perangkat.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Kontainer peta */}
      <div className="relative overflow-hidden rounded-2xl border border-line shadow-sm">
        {/* Leaflet CSS — inject sekali */}
        <LeafletCSS />

        <div
          ref={containerRef}
          style={{ height, width: '100%' }}
          aria-label="Peta pilih lokasi"
        />

        {/* Tombol "Lokasi saya" di sudut kanan bawah peta */}
        {!disabled && (
          <button
            type="button"
            onClick={handleGeolocate}
            disabled={locating}
            title="Gunakan lokasi saat ini"
            className="absolute bottom-3 right-3 z-[1000] flex h-10 w-10 items-center justify-center rounded-full bg-canvas shadow-float transition-colors hover:bg-link-light active:scale-95 disabled:opacity-60"
            aria-label="Gunakan lokasi saat ini"
          >
            {locating ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-link border-t-transparent" />
            ) : (
              <Crosshair size={18} strokeWidth={2} className="text-link" aria-hidden="true" />
            )}
          </button>
        )}

        {/* Overlay loading saat Leaflet belum siap */}
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-surface">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-link border-t-transparent" />
          </div>
        )}
      </div>

      {/* Instruksi */}
      {!disabled && (
        <p className="flex items-center gap-1.5 text-xs text-ink-500">
          <MapPin size={12} strokeWidth={2} aria-hidden="true" />
          Ketuk peta atau seret pin merah untuk menentukan titik lokasi tepat.
        </p>
      )}

      {/* Error geolokasi */}
      {locateError && (
        <p className="text-xs text-danger">{locateError}</p>
      )}
    </div>
  );
}

/**
 * Inject Leaflet CSS ke <head> satu kali.
 * Leaflet memerlukan CSS-nya agar ikon dan kontrol tampil benar.
 */
function LeafletCSS() {
  useEffect(() => {
    const id = 'leaflet-css';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);
  }, []);
  return null;
}
