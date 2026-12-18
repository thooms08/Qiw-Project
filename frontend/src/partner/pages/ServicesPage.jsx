import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  ImagePlus,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  createPartnerServiceRequest,
  deletePartnerServiceRequest,
  deleteServicePhotoRequest,
  getPartnerServicesRequest,
  togglePartnerServiceRequest,
  updatePartnerServiceRequest,
  uploadServicePhotosRequest,
} from "../../features/partner/api";
import { formatRupiah } from "../../lib/format";

const PREVIEW_LIMIT = 10;
const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME = /^image\/(jpeg|png|webp)$/;

const UNIT_OPTS = [
  { value: "minute", label: "Per menit" },
  { value: "hour", label: "Per jam" },
  { value: "day", label: "Per hari" },
];

function validatePhotoFiles(fileList, existingCount) {
  const valid = [];
  const errors = [];
  let remaining = Math.max(0, MAX_PHOTOS - existingCount);

  for (const file of Array.from(fileList)) {
    if (remaining <= 0) {
      errors.push(`Maksimal ${MAX_PHOTOS} foto per layanan.`);
      break;
    }
    if (!ALLOWED_MIME.test(file.type)) {
      errors.push(`"${file.name}" bukan gambar JPG, PNG, atau WebP.`);
      continue;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      errors.push(`"${file.name}" melebihi 2 MB.`);
      continue;
    }
    valid.push(file);
    remaining -= 1;
  }

  return { valid, error: errors[0] ?? "" };
}

function SafePhoto({ src, alt, className = "" }) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  if (!src || broken) {
    return (
      <div
        className={`flex items-center justify-center bg-surface text-ink-400 ${className}`}
      >
        <ImageIcon size={20} strokeWidth={1.75} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setBroken(true)}
      className={`object-cover ${className}`}
    />
  );
}

function PhotoManager({ service, onChanged }) {
  const inputRef = useRef(null);
  const [photos, setPhotos] = useState(service.photos ?? []);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [inputKey, setInputKey] = useState(0);

  useEffect(() => {
    setPhotos(service.photos ?? []);
  }, [service.id, service.photos]);

  const handleFiles = async (e) => {
    const picked = e.target.files;
    if (!picked?.length) return;

    const fileArr = Array.from(picked);
    setInputKey((k) => k + 1);

    const { valid, error: validationErr } = validatePhotoFiles(
      fileArr,
      photos.length,
    );
    setError(validationErr);
    if (!valid.length) return;

    setBusy(true);
    setProgress(0);
    try {
      const res = await uploadServicePhotosRequest(
        service.id,
        valid,
        setProgress,
      );
      setPhotos(res.photos ?? []);
      onChanged?.();
    } catch (err) {
      setError(
        err.response?.data?.message ?? "Gagal mengunggah foto. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (index) => {
    setError("");
    setBusy(true);
    try {
      const res = await deleteServicePhotoRequest(service.id, index);
      setPhotos(res.photos ?? []);
      onChanged?.();
    } catch (err) {
      setError(err.response?.data?.message ?? "Gagal menghapus foto.");
    } finally {
      setBusy(false);
    }
  };

  const handleMakeCover = async (index) => {
    if (index <= 0 || busy) return;
    const reordered = [photos[index], ...photos.filter((_, i) => i !== index)];
    setBusy(true);
    setError("");
    try {
      const res = await updatePartnerServiceRequest(service.id, {
        photos_order: reordered,
      });
      setPhotos(res.service?.photos ?? reordered);
      onChanged?.();
    } catch {
      setError("Gagal mengubah foto sampul.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-t border-line py-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-ink-700">Foto layanan</p>
        <span className="text-xs font-semibold tabular-nums text-ink-500">
          {photos.length}/{MAX_PHOTOS}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((url, index) => (
          <div
            key={`${url}-${index}`}
            className="relative aspect-square overflow-hidden rounded-xl bg-surface ring-1 ring-line"
          >
            <SafePhoto
              src={url}
              alt={`Foto layanan ${index + 1}`}
              className="h-full w-full"
            />
            {index === 0 ? (
              <span className="absolute left-1 top-1 rounded-full bg-ink-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                Sampul
              </span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleMakeCover(index)}
                title="Jadikan foto sampul"
                aria-label={`Jadikan foto ${index + 1} sebagai sampul`}
                className="absolute bottom-1 left-1 flex h-6 items-center gap-0.5 rounded-full bg-ink-900/75 px-2 text-[10px] font-semibold text-white hover:bg-ink-900 active:scale-95 disabled:opacity-50"
              >
                <Star size={10} strokeWidth={2} aria-hidden="true" />
                Sampul
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDelete(index)}
              aria-label={`Hapus foto ${index + 1}`}
              className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink-900/75 text-white hover:bg-danger active:scale-95 disabled:opacity-50"
            >
              <X size={14} strokeWidth={2.25} />
            </button>
          </div>
        ))}

        {photos.length < MAX_PHOTOS && (
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-link/40 bg-link-light text-xs font-semibold text-link-dark transition-colors hover:bg-link-soft active:scale-95 disabled:opacity-50"
          >
            <ImagePlus size={20} strokeWidth={1.75} aria-hidden="true" />
            {busy ? `${progress}%` : "Tambah"}
          </button>
        )}
      </div>

      <input
        key={inputKey}
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFiles}
      />
      <p className="mt-2 text-xs text-ink-500">
        Pilih satu atau beberapa foto sekaligus (JPG, PNG, WebP, maks. 2
        MB/foto). Foto pertama tampil sebagai sampul.
      </p>
      {error && (
        <p
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 rounded-btn bg-brand-light px-3 py-2 text-xs font-medium text-danger"
        >
          <AlertCircle
            size={14}
            strokeWidth={2}
            className="shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

function ServiceForm({ initial, registeredServiceType, onSave, onCancel }) {
  const isEdit = Boolean(initial);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    price_amount: initial?.price_amount ? String(initial.price_amount) : "",
    price_unit: initial?.price_unit ?? "hour",
    min_duration: initial?.min_duration ? String(initial.min_duration) : "1",
    area: initial?.area ?? "",
  });
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [photoInputKey, setPhotoInputKey] = useState(0);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [generalErr, setGeneralErr] = useState("");

  const photoInputRef = useRef(null);
  const fieldRefs = {
    title: useRef(null),
    description: useRef(null),
    price_amount: useRef(null),
    min_duration: useRef(null),
    area: useRef(null),
  };

  const pendingRef = useRef(pendingPhotos);
  pendingRef.current = pendingPhotos;
  useEffect(
    () => () => {
      pendingRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
    },
    [],
  );

  const set = (k) => (e) => {
    setForm((p) => ({ ...p, [k]: e.target.value }));
    setErrors((p) => ({ ...p, [k]: undefined }));
    setGeneralErr("");
  };

  const handlePickPendingPhotos = (e) => {
    const picked = e.target.files;
    if (!picked?.length) return;
    const fileArr = Array.from(picked);

    setPhotoInputKey((k) => k + 1);

    const { valid, error: photoErr } = validatePhotoFiles(
      fileArr,
      pendingPhotos.length,
    );
    setErrors((p) => ({ ...p, photos: photoErr || undefined }));
    if (!valid.length) return;

    const added = valid.map((file) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
    }));
    setPendingPhotos((prev) => [...prev, ...added]);
  };

  const removePendingPhoto = (index) => {
    setPendingPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== index);
    });
    setErrors((p) => ({ ...p, photos: undefined }));
  };

  const movePendingPhotoLeft = (index) => {
    if (index <= 0) return;
    setPendingPhotos((prev) => {
      const next = [...prev];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  };

  const makePendingCover = (index) => {
    if (index <= 0) return;
    setPendingPhotos((prev) => [
      prev[index],
      ...prev.filter((_, i) => i !== index),
    ]);
  };

  const focusFirstError = (errMap) => {
    const order = [
      "title",
      "description",
      "price_amount",
      "min_duration",
      "area",
    ];
    for (const key of order) {
      if (errMap[key] && fieldRefs[key]?.current) {
        fieldRefs[key].current.focus();
        break;
      }
    }
  };

  const validate = () => {
    const e = {};
    if (!form.title.trim()) e.title = "Nama layanan wajib diisi.";
    else if (form.title.trim().length > 120)
      e.title = "Nama layanan maksimal 120 karakter.";
    if (!form.description.trim())
      e.description = "Deskripsi layanan wajib diisi.";
    const price = parseInt(form.price_amount, 10);
    if (!form.price_amount || Number.isNaN(price))
      e.price_amount = "Tarif wajib diisi.";
    else if (price < 1000) e.price_amount = "Tarif minimal Rp 1.000.";
    const dur = parseInt(form.min_duration, 10);
    if (!form.min_duration || Number.isNaN(dur) || dur < 1)
      e.min_duration = "Durasi awal pengerjaan minimal 1.";
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      focusFirstError(errs);
      return;
    }

    setSaving(true);
    setGeneralErr("");
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        price_amount: parseInt(form.price_amount, 10),
        price_unit: form.price_unit,
        min_duration: parseInt(form.min_duration, 10),
        area: form.area.trim() || undefined,
      };
      await onSave(
        payload,
        pendingPhotos.map((p) => p.file),
      );
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) {
        const m = {};
        for (const [k, v] of Object.entries(se)) {
          const baseKey = k.startsWith("photos") ? "photos" : k;
          m[baseKey] = Array.isArray(v) ? v[0] : v;
        }
        setErrors(m);
        focusFirstError(m);
      } else {
        setGeneralErr(
          err.response?.data?.message ?? "Gagal menyimpan. Coba lagi.",
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const serviceTypeLabel =
    initial?.service_type?.name ?? registeredServiceType?.name ?? "-";
  const categoryLabel = registeredServiceType?.category;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 py-4"
    >
      {generalErr && (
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
          <span>{generalErr}</span>
        </p>
      )}

      {/* Keterangan jenis layanan (hanya-baca, otomatis dari pendaftaran Mitra — Butir 4) */}
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-ink-700">
          Jenis layanan (sesuai pendaftaran)
        </span>
        <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-btn bg-surface px-3 py-2">
          <span className="text-sm font-bold text-ink-900">
            {serviceTypeLabel}
          </span>
          {categoryLabel && (
            <span className="rounded-full bg-link-light px-2.5 py-0.5 text-xs font-semibold text-link-dark">
              {categoryLabel}
            </span>
          )}
        </div>
      </div>

      <Field id="svc-title" label="Nama layanan *" error={errors.title}>
        <input
          id="svc-title"
          ref={fieldRefs.title}
          value={form.title}
          onChange={set("title")}
          aria-invalid={errors.title ? "true" : undefined}
          placeholder="Contoh: Servis AC rumah"
          className={inputCls(errors.title)}
        />
      </Field>

      <Field id="svc-desc" label="Deskripsi *" error={errors.description}>
        <textarea
          id="svc-desc"
          ref={fieldRefs.description}
          value={form.description}
          onChange={set("description")}
          aria-invalid={errors.description ? "true" : undefined}
          rows={3}
          placeholder="Jelaskan ruang lingkup dan keunggulan layanan kamu..."
          className={inputCls(errors.description) + " h-auto py-2.5"}
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field id="svc-price" label="Tarif *" error={errors.price_amount}>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-500">
              Rp
            </span>
            <input
              id="svc-price"
              ref={fieldRefs.price_amount}
              type="number"
              min="1000"
              step="500"
              value={form.price_amount}
              onChange={set("price_amount")}
              aria-invalid={errors.price_amount ? "true" : undefined}
              placeholder="50000"
              className={inputCls(errors.price_amount) + " pl-9"}
            />
          </div>
        </Field>

        <Field label="Satuan *">
          <div className="flex h-11 gap-1 rounded-btn bg-surface p-1">
            {UNIT_OPTS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setForm((p) => ({ ...p, price_unit: o.value }))}
                className={[
                  "flex-1 rounded-lg text-xs font-semibold transition-colors",
                  form.price_unit === o.value
                    ? "bg-canvas text-ink-900 shadow-sm"
                    : "text-ink-500",
                ].join(" ")}
              >
                {o.label.replace("Per ", "")}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field
          id="svc-min-dur"
          label="Durasi awal pengerjaan *"
          error={errors.min_duration}
        >
          <input
            id="svc-min-dur"
            ref={fieldRefs.min_duration}
            type="number"
            min="1"
            value={form.min_duration}
            onChange={set("min_duration")}
            aria-invalid={errors.min_duration ? "true" : undefined}
            className={inputCls(errors.min_duration)}
          />
          <p className="mt-1 text-xs text-ink-500">
            Durasi awal dan tarif ini menjadi dasar biaya pesanan Customer.
          </p>
        </Field>
        <Field id="svc-area" label="Area layanan" error={errors.area}>
          <input
            id="svc-area"
            ref={fieldRefs.area}
            value={form.area}
            onChange={set("area")}
            placeholder="Yogyakarta, Sleman..."
            className={inputCls(errors.area)}
          />
        </Field>
      </div>

      {/* Unggah banyak foto sekaligus sebelum submit (mode buat layanan baru — Butir 5) */}
      {!isEdit && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-ink-700">
              Foto layanan
            </span>
            <span className="text-xs font-semibold tabular-nums text-ink-500">
              {pendingPhotos.length}/{MAX_PHOTOS}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {pendingPhotos.map((item, idx) => (
              <div
                key={item.id}
                className="relative aspect-square overflow-hidden rounded-xl bg-surface ring-1 ring-line"
              >
                <img
                  src={item.preview}
                  alt={`Pratinjau foto ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                {idx === 0 ? (
                  <span className="absolute left-1 top-1 rounded-full bg-ink-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                    Sampul
                  </span>
                ) : (
                  <div className="absolute bottom-1 left-1 flex gap-1">
                    <button
                      type="button"
                      onClick={() => movePendingPhotoLeft(idx)}
                      aria-label={`Geser foto ${idx + 1} ke kiri`}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-900/75 text-white hover:bg-ink-900"
                    >
                      <ArrowLeft size={11} strokeWidth={2.25} />
                    </button>
                    <button
                      type="button"
                      onClick={() => makePendingCover(idx)}
                      aria-label={`Jadikan foto ${idx + 1} sebagai sampul`}
                      className="flex h-6 items-center gap-0.5 rounded-full bg-ink-900/75 px-1.5 text-[10px] font-semibold text-white hover:bg-ink-900"
                    >
                      <Star size={10} strokeWidth={2} />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removePendingPhoto(idx)}
                  aria-label={`Hapus foto ${idx + 1}`}
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink-900/75 text-white hover:bg-danger active:scale-95"
                >
                  <X size={14} strokeWidth={2.25} />
                </button>
              </div>
            ))}

            {pendingPhotos.length < MAX_PHOTOS && (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-link/40 bg-link-light text-xs font-semibold text-link-dark transition-colors hover:bg-link-soft active:scale-95"
              >
                <ImagePlus size={20} strokeWidth={1.75} aria-hidden="true" />
                Pilih foto
              </button>
            )}
          </div>

          <input
            key={photoInputKey}
            ref={photoInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handlePickPendingPhotos}
          />
          <p className="text-xs text-ink-500">
            Bisa pilih banyak foto sekaligus (JPG, PNG, WebP, maks. 2 MB/foto).
            Foto pertama jadi sampul. Layanan baru langsung tayang di katalog.
          </p>
          {errors.photos && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs font-medium text-danger"
            >
              <AlertCircle
                size={14}
                strokeWidth={2}
                className="shrink-0"
                aria-hidden="true"
              />
              <span>{errors.photos}</span>
            </p>
          )}
        </div>
      )}

      <div className="flex gap-2.5 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-11 flex-[2] rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
        >
          {saving
            ? "Menyimpan..."
            : isEdit
              ? "Simpan perubahan"
              : "Simpan & tayangkan"}
        </button>
      </div>
    </form>
  );
}

function Field({ id, label, error, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-ink-700">
        {label}
      </label>
      {children}
      {error && (
        <p
          role="alert"
          className="flex items-start gap-1 text-xs font-medium text-danger"
        >
          <AlertCircle
            size={14}
            strokeWidth={2}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

function inputCls(hasError) {
  return [
    "h-11 w-full rounded-btn border px-3 text-sm text-ink-900 bg-canvas focus:outline-none focus:ring-2 focus:ring-link transition-colors",
    hasError ? "border-danger bg-brand-light/40" : "border-line",
  ].join(" ");
}

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [total, setTotal] = useState(0);
  const [registeredType, setRegisteredType] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [toast, setToast] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [deleteMsg, setDeleteMsg] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  const load = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    getPartnerServicesRequest()
      .then((res) => {
        setServices(res.data ?? []);
        setTotal(res.total ?? 0);
        if (res.registered_service_type) {
          setRegisteredType(res.registered_service_type);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const displayed = showAll ? services : services.slice(0, PREVIEW_LIMIT);
  const hiddenCount = total - PREVIEW_LIMIT;

  const handleCreate = async (payload, photoFiles) => {
    await createPartnerServiceRequest(payload, photoFiles);
    setCreating(false);
    showToast("Layanan berhasil dibuat dan langsung tayang di katalog.");
    load();
  };

  const handleUpdate = async (id, payload) => {
    await updatePartnerServiceRequest(id, payload);
    setEditingId(null);
    showToast("Layanan berhasil diperbarui.");
    load();
  };

  const handleDelete = async (id) => {
    try {
      await deletePartnerServiceRequest(id);
      setDeleteConfirmId(null);
      setDeleteMsg("");
      showToast("Layanan berhasil dihapus.");
      load();
    } catch (err) {
      setDeleteMsg(err.response?.data?.message ?? "Gagal menghapus.");
    }
  };

  const handleToggle = async (svc) => {
    if (togglingId === svc.id) return;
    setTogglingId(svc.id);
    try {
      await togglePartnerServiceRequest(svc.id);
      showToast(
        svc.is_published
          ? "Layanan dinonaktifkan."
          : "Layanan sekarang tayang.",
      );
      load(true);
    } catch {
      showToast("Gagal mengubah status layanan.");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl pb-28 pt-2">
      <div className="flex items-center justify-between gap-3 px-4 py-4">
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900">
          Layanan Saya
        </h1>
        <button
          type="button"
          onClick={() => {
            setCreating(true);
            setEditingId(null);
          }}
          className="flex h-10 items-center gap-1.5 rounded-btn bg-brand px-3.5 text-sm font-semibold text-white hover:bg-brand-hover active:scale-95"
        >
          <Plus size={16} strokeWidth={2} />
          Tambah
        </button>
      </div>

      {/* Form tambah baru */}
      {creating && (
        <div className="mx-4 mb-4 rounded-2xl border border-line bg-canvas p-4 shadow-sm">
          <p className="text-base font-bold text-ink-900">Layanan baru</p>
          <ServiceForm
            registeredServiceType={registeredType}
            onSave={handleCreate}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-3 px-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl bg-surface"
            />
          ))}
        </div>
      ) : services.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
          <p className="text-sm font-semibold text-ink-700">
            Belum ada layanan
          </p>
          <p className="text-xs text-ink-500">
            Tambah layanan pertamamu agar langsung tampil di katalog.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-4">
          {displayed.map((svc) => (
            <div
              key={svc.id}
              className="overflow-hidden rounded-2xl bg-canvas shadow-sm"
            >
              {/* Kartu layanan */}
              <div className="flex items-start gap-3 p-4">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface ring-1 ring-line">
                  <SafePhoto
                    src={svc.photos?.[0]}
                    alt={svc.title}
                    className="h-full w-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${svc.is_published ? "bg-success/10 text-success" : "bg-surface text-ink-500"}`}
                    >
                      {svc.is_published ? "Tayang" : "Nonaktif"}
                    </span>
                    <span className="text-xs text-ink-500">
                      {svc.reviews_count} ulasan
                    </span>
                    {svc.photos?.length > 0 && (
                      <span className="text-xs text-ink-500">
                        {svc.photos.length} foto
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-sm font-bold text-ink-900">
                    {svc.title}
                  </p>
                  <p className="text-sm font-semibold tabular-nums text-brand">
                    {formatRupiah(svc.price_amount)}
                    <span className="text-xs font-normal text-ink-500">
                      {" "}
                      /{" "}
                      {svc.price_unit === "minute"
                        ? "menit"
                        : svc.price_unit === "day"
                          ? "hari"
                          : "jam"}
                    </span>
                  </p>
                </div>

                {/* Aksi */}
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleToggle(svc)}
                    disabled={togglingId === svc.id}
                    className="flex h-9 w-9 items-center justify-center rounded-btn border border-line bg-canvas text-ink-500 hover:bg-surface disabled:opacity-50"
                    aria-label={svc.is_published ? "Nonaktifkan" : "Tayangkan"}
                  >
                    {svc.is_published ? (
                      <EyeOff size={15} strokeWidth={1.75} />
                    ) : (
                      <Eye size={15} strokeWidth={1.75} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(editingId === svc.id ? null : svc.id);
                      setCreating(false);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-btn border border-line bg-canvas text-ink-500 hover:bg-link-light hover:text-link-dark"
                    aria-label="Edit"
                  >
                    <Pencil size={14} strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmId(svc.id);
                      setDeleteMsg("");
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-btn border border-line bg-canvas text-ink-500 hover:bg-brand-light hover:text-danger"
                    aria-label="Hapus"
                  >
                    <Trash2 size={14} strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              {/* Form edit inline */}
              {editingId === svc.id && (
                <div className="border-t border-line px-4">
                  <ServiceForm
                    initial={svc}
                    registeredServiceType={registeredType}
                    onSave={(payload) => handleUpdate(svc.id, payload)}
                    onCancel={() => setEditingId(null)}
                  />
                  <PhotoManager service={svc} onChanged={() => load(true)} />
                </div>
              )}
            </div>
          ))}

          {/* Tombol lihat semua / tutup */}
          {total > PREVIEW_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-btn border border-line bg-canvas text-sm font-semibold text-ink-700 hover:bg-surface"
            >
              {showAll ? (
                <>
                  <ChevronUp size={15} /> Tampilkan lebih sedikit
                </>
              ) : (
                <>
                  <ChevronDown size={15} /> Lihat semua ({hiddenCount} lainnya)
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Dialog konfirmasi hapus */}
      {deleteConfirmId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center"
          onClick={() => {
            setDeleteConfirmId(null);
            setDeleteMsg("");
          }}
        >
          <div
            className="w-full rounded-t-3xl bg-canvas p-6 shadow-float md:mx-auto md:max-w-sm md:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-2 text-lg font-bold text-ink-900">
              Hapus layanan?
            </p>
            {deleteMsg ? (
              <p className="mb-4 rounded-btn bg-brand-light px-3 py-2 text-sm text-danger">
                {deleteMsg}
              </p>
            ) : (
              <p className="mb-4 text-sm text-ink-500">
                Layanan yang dihapus tidak dapat dipulihkan. Pesanan dan ulasan
                lama tetap tercatat.
              </p>
            )}
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmId(null);
                  setDeleteMsg("");
                }}
                className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
              >
                Batal
              </button>
              {!deleteMsg && (
                <button
                  type="button"
                  onClick={() => handleDelete(deleteConfirmId)}
                  className="h-11 flex-1 rounded-btn bg-danger text-sm font-semibold text-white hover:bg-danger/90"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink-900 px-5 py-3 text-sm font-medium text-white shadow-float">
          {toast}
        </div>
      )}
    </div>
  );
}
