import { useState } from 'react';
import Input from '../../../components/ui/Input';
import Alert from '../../../components/ui/Alert';
import { updateInfoRequest } from '../api';

/** Form info pribadi: nama tampilan, email, nomor WhatsApp. */
export default function InfoForm({ profile, onSuccess }) {
  const [form, setForm] = useState({
    display_name: profile?.display_name ?? '',
    email: profile?.email ?? '',
    phone_whatsapp: profile?.phone_whatsapp_raw ?? '',
    current_password_for_email: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [saving, setSaving] = useState(false);
  const [needsPwdConfirm, setNeedsPwdConfirm] = useState(false);

  const change = (field) => (e) => {
    const val = e.target.value;
    setForm((p) => ({ ...p, [field]: val }));
    setFieldErrors((p) => ({ ...p, [field]: undefined }));
    setGeneralError('');
    if (field === 'email') {
      setNeedsPwdConfirm(val !== profile?.email);
    }
  };

  const handleSave = async () => {
    setGeneralError('');
    setFieldErrors({});
    setSaving(true);

    const payload = {};
    if (form.display_name !== profile?.display_name) payload.display_name = form.display_name;
    if (form.email !== profile?.email) {
      payload.email = form.email;
      payload.current_password_for_email = form.current_password_for_email;
    }
    if (form.phone_whatsapp !== (profile?.phone_whatsapp_raw ?? '')) {
      payload.phone_whatsapp = form.phone_whatsapp || null;
    }

    if (Object.keys(payload).length === 0) {
      setSaving(false);
      return 'Tidak ada perubahan.';
    }

    try {
      const { message } = await updateInfoRequest(payload);
      setForm((p) => ({ ...p, current_password_for_email: '' }));
      setNeedsPwdConfirm(false);
      onSuccess?.();
      return message;
    } catch (err) {
      const status = err.response?.status;
      const serverErrors = err.response?.data?.errors;
      if (status === 422 && serverErrors) {
        const mapped = {};
        for (const [k, v] of Object.entries(serverErrors)) {
          mapped[k] = Array.isArray(v) ? v[0] : v;
        }
        setFieldErrors(mapped);
      } else {
        setGeneralError(err.response?.data?.message ?? 'Gagal menyimpan. Coba lagi.');
      }
      return null;
    } finally {
      setSaving(false);
    }
  };

  return { form, fieldErrors, generalError, saving, needsPwdConfirm, change, handleSave };
}

/** Komponen UI form info. Terpisah dari logic agar bisa digunakan modular. */
export function InfoFormUI({ profile, onSave }) {
  const {
    form, fieldErrors, generalError, saving, needsPwdConfirm, change, handleSave,
  } = InfoForm({ profile, onSuccess: onSave });

  return (
    <div className="flex flex-col gap-4">
      {generalError && <Alert variant="error">{generalError}</Alert>}

      <Input
        id="display_name"
        label="Nama tampilan"
        value={form.display_name}
        onChange={change('display_name')}
        error={fieldErrors.display_name}
        placeholder="Nama yang dilihat pengguna lain"
      />

      <Input
        id="email"
        type="email"
        label="Email"
        value={form.email}
        onChange={change('email')}
        error={fieldErrors.email}
        placeholder="email@contoh.com"
        autoComplete="email"
      />

      {needsPwdConfirm && (
        <Input
          id="current_password_for_email"
          type="password"
          label="Konfirmasi dengan password saat ini"
          hint="Wajib diisi saat mengubah email"
          required
          value={form.current_password_for_email}
          onChange={change('current_password_for_email')}
          error={fieldErrors.current_password_for_email}
          placeholder="Password kamu saat ini"
        />
      )}

      <Input
        id="phone_whatsapp"
        label="Nomor WhatsApp (opsional)"
        value={form.phone_whatsapp}
        onChange={change('phone_whatsapp')}
        error={fieldErrors.phone_whatsapp}
        placeholder="Contoh: 081234567890"
        hint="Tidak akan ditampilkan ke pengguna lain"
      />

      <button
        type="button"
        onClick={async () => {
          const msg = await handleSave();
          if (msg) {
            // success toast handled by parent
          }
        }}
        disabled={saving}
        className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95 disabled:opacity-50 self-start"
      >
        {saving ? 'Menyimpan...' : 'Simpan'}
      </button>
    </div>
  );
}
