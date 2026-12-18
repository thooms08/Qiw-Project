import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  XCircle,
} from "lucide-react";
import RegionSelect from "./RegionSelect";
import Input from "../../../components/ui/Input";
import MapPicker from "../../../components/ui/MapPicker";
import BottomSheet from "../../../components/ui/BottomSheet";
import {
  cancelPartnerAddressChangeRequest,
  getPartnerAddressChangesRequest,
  submitPartnerAddressChangeRequest,
} from "../../partner/api";
import { formatWibDateTime } from "../../../lib/format";
import { focusFirstInvalidField, mapValidationErrors } from "../../../lib/form";

const STATUS_META = {
  pending: {
    label: "Menunggu persetujuan Admin",
    badgeClass: "bg-accent-light text-accent-dark",
    icon: Clock,
  },
  approved: {
    label: "Disetujui",
    badgeClass: "bg-success/10 text-success",
    icon: CheckCircle,
  },
  rejected: {
    label: "Ditolak",
    badgeClass: "bg-brand-light text-danger",
    icon: XCircle,
  },
  cancelled: {
    label: "Dibatalkan",
    badgeClass: "bg-surface text-ink-500",
    icon: XCircle,
  },
};

function formatAddressLine(addr) {
  if (!addr) return "-";
  const parts = [
    addr.address_detail,
    addr.village_name,
    addr.district_name,
    addr.regency_name,
    addr.province_name,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "-";
}

export default function PartnerAddressChangeSection({
  canSubmit = false,
  onToast,
  onApprovedRefresh,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  const [region, setRegion] = useState({
    province: null,
    regency: null,
    district: null,
    village: null,
  });
  const [addressDetail, setAddressDetail] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [coords, setCoords] = useState({ lat: -7.7956, lng: 110.3695 });
  const [hasPickedCoords, setHasPickedCoords] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);

  const [errors, setErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const formRef = useRef(null);

  const load = useCallback(() => {
    setLoading(true);
    getPartnerAddressChangesRequest()
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeAddress = data?.active_address;
  const pendingRequest = data?.pending_request;
  const latestRequest = data?.latest_request;

  const openForm = () => {
    const base = activeAddress ?? {};
    setRegion({
      province: base.province_code
        ? { code: base.province_code, name: base.province_name }
        : null,
      regency: base.regency_code
        ? { code: base.regency_code, name: base.regency_name }
        : null,
      district: base.district_code
        ? { code: base.district_code, name: base.district_name }
        : null,
      village: base.village_code
        ? { code: base.village_code, name: base.village_name }
        : null,
    });
    setAddressDetail(base.address_detail ?? "");
    setPostalCode(base.postal_code ?? "");
    if (base.latitude != null && base.longitude != null) {
      setCoords({ lat: Number(base.latitude), lng: Number(base.longitude) });
      setHasPickedCoords(true);
    } else {
      setHasPickedCoords(false);
    }
    setErrors({});
    setGeneralError("");
    setFormOpen(true);
  };

  const detectCurrentLocation = () => {
    if (!navigator.geolocation) {
      setErrors((p) => ({
        ...p,
        latitude: "Browser tidak mendukung geolokasi.",
      }));
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setHasPickedCoords(true);
        setErrors((p) => ({ ...p, latitude: undefined, longitude: undefined }));
        setGeoLoading(false);
      },
      () => {
        setErrors((p) => ({
          ...p,
          latitude:
            "Gagal mengambil lokasi saat ini. Geser pin di peta secara manual.",
        }));
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError("");
    const errs = {};
    if (!region.province?.code) errs.province_code = "Provinsi wajib dipilih.";
    if (!region.regency?.code)
      errs.regency_code = "Kabupaten/kota wajib dipilih.";
    if (!addressDetail.trim() || addressDetail.trim().length < 5) {
      errs.address_detail = "Alamat detail wajib diisi minimal 5 karakter.";
    }
    if (postalCode.trim() && !/^\d{5}$/.test(postalCode.trim())) {
      errs.postal_code = "Kode pos harus 5 digit angka.";
    }
    if (!hasPickedCoords || coords.lat == null || coords.lng == null) {
      errs.latitude = "Tentukan titik lokasi di peta terlebih dahulu.";
    }

    if (Object.keys(errs).length) {
      setErrors(errs);
      focusFirstInvalidField(formRef);
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPartnerAddressChangeRequest({
        province_code: region.province.code,
        province_name: region.province.name,
        regency_code: region.regency.code,
        regency_name: region.regency.name,
        district_code: region.district?.code ?? null,
        district_name: region.district?.name ?? null,
        village_code: region.village?.code ?? null,
        village_name: region.village?.name ?? null,
        address_detail: addressDetail.trim(),
        postal_code: postalCode.trim() || null,
        latitude: coords.lat,
        longitude: coords.lng,
      });
      setFormOpen(false);
      onToast?.(res.message ?? "Pengajuan ubah alamat dikirim.");
      load();
    } catch (err) {
      const mapped = mapValidationErrors(err);
      if (mapped) {
        setErrors(mapped);
        focusFirstInvalidField(formRef);
      } else {
        setGeneralError(
          err.response?.data?.message ??
            "Gagal mengirim pengajuan ubah alamat.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!pendingRequest) return;
    setCancelling(true);
    try {
      const res = await cancelPartnerAddressChangeRequest(pendingRequest.id);
      setCancelOpen(false);
      onToast?.(res.message ?? "Pengajuan dibatalkan.");
      load();
      onApprovedRefresh?.();
    } catch (err) {
      onToast?.(err.response?.data?.message ?? "Gagal membatalkan pengajuan.");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return <div className="h-28 animate-pulse rounded-2xl bg-surface" />;
  }

  const statusCard =
    pendingRequest ??
    (latestRequest && latestRequest.status !== "cancelled"
      ? latestRequest
      : null);
  const statusCfg = statusCard
    ? (STATUS_META[statusCard.status] ?? STATUS_META.pending)
    : null;
  const StatusIcon = statusCfg?.icon;

  return (
    <div className="flex flex-col gap-4">
      {/* Alamat domisili aktif saat ini */}
      <div className="rounded-2xl bg-surface p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <MapPin
              size={17}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-link"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-500">
                Alamat domisili aktif
              </p>
              <p className="mt-1 text-sm font-semibold text-ink-900">
                {formatAddressLine(activeAddress)}
              </p>
              {activeAddress?.postal_code && (
                <p className="mt-0.5 text-xs text-ink-500">
                  Kode pos: {activeAddress.postal_code}
                </p>
              )}
              {activeAddress?.latitude != null &&
                activeAddress?.longitude != null && (
                  <p className="mt-0.5 text-xs tabular-nums text-ink-500">
                    Koordinat: {Number(activeAddress.latitude).toFixed(5)},{" "}
                    {Number(activeAddress.longitude).toFixed(5)}
                  </p>
                )}
            </div>
          </div>

          {canSubmit && !pendingRequest && !formOpen && (
            <button
              type="button"
              onClick={openForm}
              className="h-9 shrink-0 rounded-btn bg-link-light px-3 text-xs font-bold text-link-dark transition-colors hover:bg-link-soft active:scale-95"
            >
              Ubah Alamat
            </button>
          )}
        </div>

        <p className="mt-2.5 text-xs text-ink-500">
          Perubahan alamat domisili memerlukan persetujuan Admin. Alamat lama
          tetap aktif untuk katalog dan ETA hingga disetujui. Alamat KTP tetap
          terkunci.
        </p>
      </div>

      {/* Kartu status pengajuan */}
      {statusCard && statusCfg && (
        <div className="rounded-2xl border border-line bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${statusCfg.badgeClass}`}
            >
              {StatusIcon && (
                <StatusIcon size={13} strokeWidth={2} aria-hidden="true" />
              )}
              {statusCfg.label}
            </span>
            <span className="text-xs text-ink-500">
              {formatWibDateTime(statusCard.created_at)}
            </span>
          </div>

          <div className="mt-3 text-sm">
            <p className="text-xs font-semibold text-ink-500">
              Alamat baru yang diajukan:
            </p>
            <p className="mt-0.5 font-semibold text-ink-900">
              {formatAddressLine(statusCard.new_address)}
            </p>
            {statusCard.new_address?.latitude != null && (
              <p className="mt-0.5 text-xs tabular-nums text-ink-500">
                Koordinat: {Number(statusCard.new_address.latitude).toFixed(5)},{" "}
                {Number(statusCard.new_address.longitude).toFixed(5)}
              </p>
            )}
          </div>

          {statusCard.status === "rejected" && statusCard.rejection_reason && (
            <div className="mt-3 rounded-xl bg-brand-light p-3 text-xs text-danger">
              <p className="font-bold">Alasan penolakan Admin:</p>
              <p className="mt-0.5 text-ink-900">
                {statusCard.rejection_reason}
              </p>
            </div>
          )}

          {statusCard.status === "pending" && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="h-9 rounded-btn bg-brand-light px-3.5 text-xs font-semibold text-danger transition-colors hover:bg-brand-soft active:scale-95"
              >
                Batalkan pengajuan
              </button>
            </div>
          )}
        </div>
      )}

      {/* Form pengajuan ubah alamat domisili */}
      {formOpen && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4 rounded-2xl border border-line bg-canvas p-4"
        >
          <p className="text-sm font-bold text-ink-900">
            Ajukan perubahan alamat domisili
          </p>

          {generalError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-btn bg-brand-light px-3 py-2 text-sm font-medium text-danger"
            >
              <AlertCircle
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{generalError}</span>
            </p>
          )}

          <div>
            <RegionSelect
              value={region}
              onChange={(v) => {
                setRegion(v);
                setErrors((p) => ({
                  ...p,
                  province_code: undefined,
                  regency_code: undefined,
                }));
              }}
            />
            {(errors.province_code || errors.regency_code) && (
              <p role="alert" className="mt-1 text-xs font-medium text-danger">
                {errors.province_code || errors.regency_code}
              </p>
            )}
          </div>

          <Input
            id="addr-change-detail"
            label="Alamat detail"
            required
            value={addressDetail}
            onChange={(e) => {
              setAddressDetail(e.target.value);
              setErrors((p) => ({ ...p, address_detail: undefined }));
            }}
            error={errors.address_detail}
            placeholder="Jl. Contoh No. 12 RT 003/002"
          />

          <Input
            id="addr-change-postal"
            label="Kode pos (opsional)"
            value={postalCode}
            maxLength={5}
            inputMode="numeric"
            onChange={(e) => {
              setPostalCode(e.target.value.replace(/\D/g, "").slice(0, 5));
              setErrors((p) => ({ ...p, postal_code: undefined }));
            }}
            error={errors.postal_code}
            placeholder="55281"
          />

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink-700">
                Titik koordinat lokasi <span className="text-brand">*</span>
              </span>
              <button
                type="button"
                onClick={detectCurrentLocation}
                disabled={geoLoading}
                className="inline-flex h-8 items-center gap-1.5 rounded-btn bg-link-light px-3 text-xs font-semibold text-link-dark hover:bg-link-soft active:scale-95 disabled:opacity-50"
              >
                {geoLoading ? (
                  <Loader2
                    size={13}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Crosshair size={13} strokeWidth={2} aria-hidden="true" />
                )}
                Sesuaikan titik saat ini
              </button>
            </div>

            <MapPicker
              lat={coords.lat}
              lng={coords.lng}
              onChange={(lat, lng) => {
                setCoords({ lat, lng });
                setHasPickedCoords(true);
                setErrors((p) => ({
                  ...p,
                  latitude: undefined,
                  longitude: undefined,
                }));
              }}
              height="220px"
            />
            <p className="text-xs tabular-nums text-ink-500">
              {hasPickedCoords
                ? `Titik dipilih: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (geser pin atau klik peta untuk menyesuaikan)`
                : "Klik peta atau tekan tombol di atas untuk menentukan titik domisili baru."}
            </p>
            {(errors.latitude || errors.longitude) && (
              <p role="alert" className="text-xs font-medium text-danger">
                {errors.latitude || errors.longitude}
              </p>
            )}
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setFormOpen(false)}
              className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line active:scale-95 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 flex-[1.6] rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover active:scale-95 disabled:opacity-50"
            >
              {submitting ? "Mengirim..." : "Ajukan perubahan alamat"}
            </button>
          </div>
        </form>
      )}

      {/* Konfirmasi batal pengajuan */}
      <BottomSheet
        open={cancelOpen}
        onClose={() => !cancelling && setCancelOpen(false)}
        title="Batalkan pengajuan ubah alamat?"
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setCancelOpen(false)}
              className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
            >
              Kembali
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancel}
              className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              {cancelling ? "Membatalkan..." : "Ya, batalkan"}
            </button>
          </div>
        }
      >
        <p className="text-sm text-ink-700">
          Pengajuan yang dibatalkan tidak akan ditinjau Admin. Kamu bisa
          mengajukan perubahan alamat lagi kapan saja.
        </p>
      </BottomSheet>
    </div>
  );
}
