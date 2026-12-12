import { useCallback, useEffect, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { getAdminSettingsRequest, updateAdminSettingRequest } from '../api';
import Alert from '../../../components/ui/Alert';
import Button from '../../../components/ui/Button';

export default function AdminSettingsPage() {
  const [groups, setGroups] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [editingKey, setEditingKey] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminSettingsRequest()
      .then(setGroups)
      .catch(() => setError('Gagal memuat pengaturan sistem.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const startEdit = (setting) => {
    setEditingKey(setting.key);
    setEditError('');
    // Untuk boolean, tampilkan sebagai string 'true'/'false'
    setEditValue(setting.value === null ? '' : String(setting.value));
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditError('');
    setEditValue('');
  };

  const handleSave = async (setting) => {
    setSaving(true);
    setEditError('');
    try {
      await updateAdminSettingRequest(setting.key, editValue);
      setEditingKey(null);
      setToast(`Pengaturan "${setting.label}" berhasil diperbarui.`);
      load();
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setEditError(
        err.response?.data?.errors?.value?.[0] ??
          err.response?.data?.message ??
          'Gagal menyimpan pengaturan.',
      );
    } finally {
      setSaving(false);
    }
  };

  const displayValue = (setting) => {
    if (setting.value === null || setting.value === undefined) return '-';
    if (setting.type === 'boolean') {
      return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
          setting.value ? 'bg-green-50 text-success' : 'bg-brand-light text-danger'
        }`}>
          {setting.value ? 'Aktif' : 'Nonaktif'}
        </span>
      );
    }
    return (
      <span className="tabular-nums font-semibold text-ink-900">
        {String(setting.value)}
        {setting.unit && <span className="ml-1 text-xs text-ink-500">{setting.unit}</span>}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Pengaturan Sistem
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Kelola parameter operasional platform. Setiap perubahan dicatat di jejak audit.
        </p>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : groups && (
        <div className="flex flex-col gap-6">
          {Object.entries(groups).map(([groupName, settings]) => (
            <section key={groupName} className="rounded-2xl bg-canvas shadow-sm">
              <h2 className="border-b border-line px-5 py-4 text-sm font-extrabold text-ink-900">
                {groupName}
              </h2>
              <div className="divide-y divide-line">
                {settings.map((setting) => (
                  <div key={setting.key} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink-900">{setting.label}</p>
                      <p className="mt-0.5 text-xs text-ink-500">{setting.description}</p>
                      {setting.min !== null && setting.max !== null && (
                        <p className="mt-0.5 text-xs text-ink-400">
                          Rentang: {setting.min} – {setting.max}
                          {setting.unit ? ` ${setting.unit}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {editingKey === setting.key ? (
                        <form
                          onSubmit={(e) => { e.preventDefault(); handleSave(setting); }}
                          className="flex flex-col items-end gap-2"
                        >
                          <div className="flex items-center gap-2">
                            {setting.type === 'boolean' ? (
                              <select
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                disabled={saving}
                                className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
                              >
                                <option value="true">Aktif</option>
                                <option value="false">Nonaktif</option>
                              </select>
                            ) : (
                              <input
                                type={setting.type === 'float' ? 'number' : 'number'}
                                step={setting.type === 'float' ? '0.1' : '1'}
                                min={setting.min ?? undefined}
                                max={setting.max ?? undefined}
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                disabled={saving}
                                className="h-9 w-28 rounded-btn border border-line bg-canvas px-3 text-sm tabular-nums focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
                              />
                            )}
                            <button
                              type="submit"
                              disabled={saving}
                              className="flex h-9 w-9 items-center justify-center rounded-btn bg-brand text-white hover:bg-brand-hover disabled:opacity-50"
                              aria-label="Simpan"
                            >
                              <Check size={16} />
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={cancelEdit}
                              className="flex h-9 w-9 items-center justify-center rounded-btn border border-line bg-canvas text-ink-700 hover:bg-brand-light hover:text-danger disabled:opacity-50"
                              aria-label="Batal"
                            >
                              <X size={16} />
                            </button>
                          </div>
                          {editError && (
                            <p className="text-xs font-medium text-danger">{editError}</p>
                          )}
                        </form>
                      ) : (
                        <>
                          <div className="text-right">{displayValue(setting)}</div>
                          <button
                            type="button"
                            onClick={() => startEdit(setting)}
                            className="flex h-8 w-8 items-center justify-center rounded-btn border border-line bg-canvas text-ink-500 hover:bg-link-light hover:text-link-dark"
                            aria-label={`Edit ${setting.label}`}
                          >
                            <Pencil size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
