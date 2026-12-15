import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown, ChevronUp, ImagePlus, Eye, EyeOff, Pencil, Plus, Trash2, X,
} from 'lucide-react';
import {
  createPartnerServiceRequest,
  deletePartnerServiceRequest,
  deleteServicePhotoRequest,
  getPartnerServicesRequest,
  getPartnerServiceTypesRequest,
  togglePartnerServiceRequest,
  updatePartnerServiceRequest,
  uploadServicePhotoRequest,
} from '../../features/partner/api';
import { formatRupiah } from '../../lib/format';

const PREVIEW_LIMIT = 10;

const UNIT_OPTS = [
  { value: 'minute', label: 'Per menit' },
  { value: 'hour',   label: 'Per jam' },
  { value: 'day',    label: 'Per hari' },
];

const MAX_PHOTOS = 5;

/**
 * Kelola foto layanan: unggah (maks 5, 2 MB, dikonversi WebP di server) dan hapus.
 */
function PhotoManager({ service, onChanged }) {
  const inputRef = useRef(null);
  const [photos, setPhotos] = useState(service.photos ?? []);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setError('File harus berupa gambar JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran foto maksimal 2 MB.');
      return;
    }
    setBusy(true);
    setProgress(0);
    try {
      const res = await uploadServicePhotoRequest(service.id, file, setProgress);
      setPhotos(res.photos ?? []);
      onChanged?.();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal mengunggah foto. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (index) => {
    setError('');
    setBusy(true);
    try {
      const res = await deleteServicePhotoRequest(service.id, index);
      setPhotos(res.photos ?? []);
      onChanged?.();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal menghapus foto.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-t border-line py-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-ink-700">Foto layanan</p>
        <span className="text-xs text-ink-500 tabular-nums">{photos.length}/{MAX_PHOTOS}</span>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((url, index) => (
          <div key={url} className="relative aspect-square overflow-hidden rounded-xl bg-surface">
            <img src={url} alt={`Foto layanan ${index + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDelete(index)}
              aria-label={`Hapus foto ${index + 1}`}
              className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink-900/75 text-white active:scale-95 disabled:opacity-50"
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
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl bg-link-light text-xs font-semibold text-link-dark transition-colors hover:bg-link-soft active:scale-95 disabled:opacity-50"
          >
            <ImagePlus size={20} strokeWidth={1.75} aria-hidden="true" />
            {busy ? `${progress}%` : 'Tambah'}
          </button>
        )}
      </div>

      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFile} />
      <p className="mt-2 text-xs text-ink-500">JPG, PNG, atau WebP. Maksimal 2 MB per foto.</p>
      {error && <p className="mt-1.5 rounded-btn bg-brand-light px-3 py-2 text-xs text-danger">{error}</p>}
    </div>
  );
}

function ServiceForm({ initial, types = [], defaultTypeName, onSave, onCancel }) {
  const presetType = types.find((t) => t.name === defaultTypeName) ?? (types.length === 1 ? types[0] : null);
  const [form, setForm] = useState({
    service_type_id: initial?.service_type?.id ?? presetType?.id ?? '',
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    price_amount: initial?.price_amount ? String(initial.price_amount) : '',
    price_unit: initial?.price_unit ?? 'hour',
    min_duration: initial?.min_duration ? String(initial.min_duration) : '1',
    area: initial?.area ?? '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [generalErr, setGeneralErr] = useState('');

  const set = (k) => (e) => { setForm((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };

  const validate = () => {
    const e = {};
    if (!initial && !form.service_type_id) e.service_type_id = 'Pilih jenis layanan.';
    if (!form.title.trim()) e.title = 'Nama layanan wajib diisi.';
    if (!form.description.trim()) e.description = 'Deskripsi wajib diisi.';
    const price = parseInt(form.price_amount, 10);
    if (!price || price < 1000) e.price_amount = 'Tarif minimal Rp 1.000.';
    const dur = parseInt(form.min_duration, 10);
    if (!dur || dur < 1) e.min_duration = 'Durasi minimum harus positif.';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSaving(true);
    setGeneralErr('');
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        price_amount: parseInt(form.price_amount, 10),
        price_unit: form.price_unit,
        min_duration: parseInt(form.min_duration, 10),
        area: form.area.trim() || undefined,
        ...(!initial ? { service_type_id: Number(form.service_type_id) } : {}),
      };
      await onSave(payload);
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) {
        const m = {};
        for (const [k, v] of Object.entries(se)) m[k] = Array.isArray(v) ? v[0] : v;
        setErrors(m);
      } else {
        setGeneralErr(err.response?.data?.message ?? 'Gagal menyimpan. Coba lagi.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-4">
      {generalErr && <p className="rounded-btn bg-brand-light px-3 py-2 text-sm text-danger">{generalErr}</p>}

      {initial ? (
        <Field label="Jenis layanan">
          <p className="flex h-11 items-center rounded-btn bg-surface px-3 text-sm font-semibold text-ink-700">
            {initial.service_type?.name ?? '-'}
          </p>
        </Field>
      ) : (
        <Field label="Jenis layanan *" error={errors.service_type_id}>
          <div className="flex flex-wrap gap-2">
            {types.map((t) => {
              const active = Number(form.service_type_id) === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { setForm((p) => ({ ...p, service_type_id: t.id })); setErrors((p) => ({ ...p, service_type_id: undefined })); }}
                  className={[
                    'h-9 rounded-full px-3.5 text-sm font-semibold transition-colors active:scale-95',
                    active ? 'bg-link text-white' : 'bg-surface text-ink-700 hover:bg-line',
                  ].join(' ')}
                >
                  {t.name}
                </button>
              );
            })}
            {types.length === 0 && <p className="text-sm text-ink-500">Memuat jenis layanan...</p>}
          </div>
        </Field>
      )}

      <Field label="Nama layanan *" error={errors.title}>
        <input value={form.title} onChange={set('title')} placeholder="Contoh: Servis AC rumah" className={inputCls(errors.title)} />
      </Field>

      <Field label="Deskripsi *" error={errors.description}>
        <textarea value={form.description} onChange={set('description')} rows={3} placeholder="Jelaskan layanan kamu..." className={inputCls(errors.description) + ' py-2'} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Tarif *" error={errors.price_amount}>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-500">Rp</span>
            <input type="number" min="1000" step="500" value={form.price_amount} onChange={set('price_amount')} placeholder="50000" className={inputCls(errors.price_amount) + ' pl-9'} />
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
                  'flex-1 rounded-lg text-xs font-semibold transition-colors',
                  form.price_unit === o.value ? 'bg-canvas text-ink-900 shadow-sm' : 'text-ink-500',
                ].join(' ')}
              >
                {o.label.replace('Per ', '')}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Durasi minimum *" error={errors.min_duration}>
          <input type="number" min="1" value={form.min_duration} onChange={set('min_duration')} className={inputCls(errors.min_duration)} />
        </Field>
        <Field label="Area layanan">
          <input value={form.area} onChange={set('area')} placeholder="Yogyakarta, Sleman..." className={inputCls(false)} />
        </Field>
      </div>

      <div className="flex gap-2.5 pt-1">
        <button type="button" onClick={onCancel} disabled={saving} className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line disabled:opacity-50">
          Batal
        </button>
        <button type="submit" disabled={saving} className="h-11 flex-[2] rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50 active:scale-[0.98]">
          {saving ? 'Menyimpan...' : initial ? 'Simpan perubahan' : 'Tambah layanan'}
        </button>
      </div>
    </form>
  );
}

function Field({ label, error, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-semibold text-ink-700">{label}</label>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

function inputCls(hasError) {
  return [
    'h-11 w-full rounded-btn border px-3 text-sm text-ink-900 bg-canvas focus:outline-none focus:ring-2 focus:ring-link transition-colors',
    hasError ? 'border-danger' : 'border-line',
  ].join(' ');
}

// ─── Halaman Utama ────────────────────────────────────────────────────────────

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [toast, setToast] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [deleteMsg, setDeleteMsg] = useState('');
  const [types, setTypes] = useState([]);
  const [defaultTypeName, setDefaultTypeName] = useState('');

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 4000); };

  const load = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    getPartnerServicesRequest()
      .then((res) => { setServices(res.data); setTotal(res.total); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    getPartnerServiceTypesRequest()
      .then((res) => { setTypes(res.data ?? []); setDefaultTypeName(res.default_service_type ?? ''); })
      .catch(() => {});
  }, []);

  const displayed = showAll ? services : services.slice(0, PREVIEW_LIMIT);
  const hiddenCount = total - PREVIEW_LIMIT;

  const handleCreate = async (payload) => {
    const res = await createPartnerServiceRequest(payload);
    setCreating(false);
    showToast('Layanan dibuat. Tambahkan foto lalu tayangkan.');
    // Buka panel edit agar Mitra langsung bisa mengunggah foto
    setEditingId(res.service?.id ?? null);
    load();
  };

  const handleUpdate = async (id, payload) => {
    await updatePartnerServiceRequest(id, payload);
    setEditingId(null);
    showToast('Layanan berhasil diperbarui.');
    load();
  };

  const handleDelete = async (id) => {
    try {
      await deletePartnerServiceRequest(id);
      setDeleteConfirmId(null);
      setDeleteMsg('');
      showToast('Layanan berhasil dihapus.');
      load();
    } catch (err) {
      const msg = err.response?.data?.message ?? 'Gagal menghapus.';
      setDeleteMsg(msg);
    }
  };

  const handleToggle = async (svc) => {
    if (togglingId === svc.id) return;
    setTogglingId(svc.id);
    try {
      await togglePartnerServiceRequest(svc.id);
      showToast(svc.is_published ? 'Layanan dinonaktifkan.' : 'Layanan sekarang tayang.');
      load();
    } catch {
      showToast('Gagal mengubah status layanan.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl pb-28 pt-2">
      <div className="flex items-center justify-between gap-3 px-4 py-4">
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900">Layanan Saya</h1>
        <button
          type="button"
          onClick={() => { setCreating(true); setEditingId(null); }}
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
            types={types}
            defaultTypeName={defaultTypeName}
            onSave={handleCreate}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-3 px-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-surface" />)}
        </div>
      ) : services.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 px-4 text-center">
          <p className="text-sm font-semibold text-ink-700">Belum ada layanan</p>
          <p className="text-xs text-ink-500">Tambah layanan pertamamu agar tampil di katalog.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-4">
          {displayed.map((svc) => (
            <div key={svc.id} className="rounded-2xl bg-canvas shadow-sm overflow-hidden">
              {/* Kartu layanan */}
              <div className="flex items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${svc.is_published ? 'bg-success/10 text-success' : 'bg-surface text-ink-500'}`}>
                      {svc.is_published ? 'Tayang' : 'Nonaktif'}
                    </span>
                    <span className="text-xs text-ink-500">{svc.reviews_count} ulasan</span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-ink-900 truncate">{svc.title}</p>
                  <p className="text-sm font-semibold text-brand tabular-nums">
                    {formatRupiah(svc.price_amount)}
                    <span className="text-xs font-normal text-ink-500"> / {svc.price_unit === 'minute' ? 'menit' : svc.price_unit === 'day' ? 'hari' : 'jam'}</span>
                  </p>
                </div>

                {/* Aksi */}
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleToggle(svc)}
                    disabled={togglingId === svc.id}
                    className="flex h-9 w-9 items-center justify-center rounded-btn border border-line bg-canvas text-ink-500 hover:bg-surface disabled:opacity-50"
                    aria-label={svc.is_published ? 'Nonaktifkan' : 'Tayangkan'}
                  >
                    {svc.is_published ? <EyeOff size={15} strokeWidth={1.75} /> : <Eye size={15} strokeWidth={1.75} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEditingId(editingId === svc.id ? null : svc.id); setCreating(false); }}
                    className="flex h-9 w-9 items-center justify-center rounded-btn border border-line bg-canvas text-ink-500 hover:bg-link-light hover:text-link-dark"
                    aria-label="Edit"
                  >
                    <Pencil size={14} strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDeleteConfirmId(svc.id); setDeleteMsg(''); }}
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
                    types={types}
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
        <div className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center" onClick={() => { setDeleteConfirmId(null); setDeleteMsg(''); }}>
          <div className="w-full rounded-t-3xl bg-canvas p-6 shadow-float md:mx-auto md:max-w-sm md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="mb-2 text-lg font-bold text-ink-900">Hapus layanan?</p>
            {deleteMsg ? (
              <p className="mb-4 rounded-btn bg-brand-light px-3 py-2 text-sm text-danger">{deleteMsg}</p>
            ) : (
              <p className="mb-4 text-sm text-ink-500">Layanan yang dihapus tidak dapat dipulihkan. Pesanan dan ulasan lama tetap tercatat.</p>
            )}
            <div className="flex gap-2.5">
              <button type="button" onClick={() => { setDeleteConfirmId(null); setDeleteMsg(''); }} className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line">Batal</button>
              {!deleteMsg && (
                <button type="button" onClick={() => handleDelete(deleteConfirmId)} className="h-11 flex-1 rounded-btn bg-danger text-sm font-semibold text-white hover:bg-danger/90">Hapus</button>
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
