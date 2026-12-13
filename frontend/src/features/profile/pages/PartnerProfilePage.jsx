import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { BadgeCheck, CheckCircle, Clock, Lock, LogOut, Shield, Star, User, XCircle } from 'lucide-react';
import { useAuth } from '../../../features/auth/AuthContext';
import BottomSheet from '../../../components/ui/BottomSheet';
import { useProfile } from '../hooks/useProfile';
import ProfileSection from '../components/ProfileSection';
import PhotoUpload from '../components/PhotoUpload';
import PasswordForm from '../components/PasswordForm';
import UsernameField from '../components/UsernameField';
import RegionSelect from '../components/RegionSelect';
import ProofManager from '../components/ProofManager';
import Input from '../../../components/ui/Input';
import Alert from '../../../components/ui/Alert';
import {
  updateInfoRequest,
  updateDomicileRequest,
  updateUsernameRequest,
} from '../api';

function Toast({ message, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900 px-5 py-3 text-sm font-medium text-white shadow-float"
      role="status"
    >
      <CheckCircle size={15} strokeWidth={2} aria-hidden="true" />
      {message}
    </motion.div>
  );
}

function VerificationBadge({ status }) {
  const cfg = {
    verified: { label: 'Akun disetujui', color: 'bg-success/10 text-success', icon: BadgeCheck },
    pending: { label: 'Menunggu verifikasi', color: 'bg-accent-light text-accent-dark', icon: Clock },
    draft: { label: 'Pendaftaran belum lengkap', color: 'bg-surface text-ink-500', icon: User },
    rejected: { label: 'Pendaftaran ditolak', color: 'bg-brand-light text-danger', icon: XCircle },
  }[status] ?? { label: status, color: 'bg-surface text-ink-500', icon: User };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${cfg.color}`}>
      <Icon size={12} strokeWidth={2} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export default function PartnerProfilePage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { profile, setProfile, loading, error, load } = useProfile();
  const [toast, setToast] = useState('');
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Info pribadi
  const [infoForm, setInfoForm] = useState({ display_name: '', email: '', phone_whatsapp: '', current_password_for_email: '' });
  const [infoErrors, setInfoErrors] = useState({});
  const [needsPwd, setNeedsPwd] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);

  // Domisili
  const [domicileSame, setDomicileSame] = useState(true);
  const [domicileRegion, setDomicileRegion] = useState({ province: null, regency: null, district: null, village: null });
  const [domicileDetail, setDomicileDetail] = useState('');
  const [domicilePostal, setDomicilePostal] = useState('');
  const [savingDomicile, setSavingDomicile] = useState(false);

  // Username
  const [username, setUsername] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!profile) return;
    setInfoForm({ display_name: profile.display_name ?? '', email: profile.email ?? '', phone_whatsapp: profile.phone_whatsapp_raw ?? '', current_password_for_email: '' });
    setUsername(profile.username ?? '');
    const d = profile.partner?.domicile;
    setDomicileSame(profile.partner?.domicile_same_as_ktp ?? true);
    setDomicileRegion({
      province: d?.province_code ? { code: d.province_code, name: d.province_name } : null,
      regency: d?.regency_code ? { code: d.regency_code, name: d.regency_name } : null,
      district: d?.district_code ? { code: d.district_code, name: d.district_name } : null,
      village: d?.village_code ? { code: d.village_code, name: d.village_name } : null,
    });
    setDomicileDetail(d?.address_detail ?? '');
    setDomicilePostal(d?.postal_code ?? '');
  }, [profile]);

  const showToast = (msg) => setToast(msg);

  const saveInfo = async () => {
    setInfoErrors({});
    setSavingInfo(true);
    const payload = {};
    if (infoForm.display_name !== profile?.display_name) payload.display_name = infoForm.display_name;
    if (infoForm.email !== profile?.email) { payload.email = infoForm.email; payload.current_password_for_email = infoForm.current_password_for_email; }
    const rawPhone = infoForm.phone_whatsapp || null;
    if (rawPhone !== (profile?.phone_whatsapp_raw ?? null)) payload.phone_whatsapp = rawPhone;
    if (!Object.keys(payload).length) { setSavingInfo(false); return 'Tidak ada perubahan.'; }
    try {
      await updateInfoRequest(payload);
      setInfoForm((p) => ({ ...p, current_password_for_email: '' }));
      setNeedsPwd(false);
      await load();
      return 'Informasi berhasil diperbarui.';
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) { const m = {}; for (const [k, v] of Object.entries(se)) m[k] = Array.isArray(v) ? v[0] : v; setInfoErrors(m); }
      return null;
    } finally { setSavingInfo(false); }
  };

  const saveDomicile = async () => {
    setSavingDomicile(true);
    const payload = {
      domicile_same_as_ktp: domicileSame,
      domicile_province_code: domicileSame ? null : (domicileRegion.province?.code ?? null),
      domicile_province_name: domicileSame ? null : (domicileRegion.province?.name ?? null),
      domicile_regency_code: domicileSame ? null : (domicileRegion.regency?.code ?? null),
      domicile_regency_name: domicileSame ? null : (domicileRegion.regency?.name ?? null),
      domicile_district_code: domicileSame ? null : (domicileRegion.district?.code ?? null),
      domicile_district_name: domicileSame ? null : (domicileRegion.district?.name ?? null),
      domicile_village_code: domicileSame ? null : (domicileRegion.village?.code ?? null),
      domicile_village_name: domicileSame ? null : (domicileRegion.village?.name ?? null),
      domicile_address_detail: domicileSame ? null : domicileDetail,
      domicile_postal_code: domicileSame ? null : (domicilePostal || null),
    };
    try {
      await updateDomicileRequest(payload);
      await load();
      return 'Alamat domisili berhasil diperbarui.';
    } catch (err) {
      return null;
    } finally { setSavingDomicile(false); }
  };

  const saveUsername = async () => {
    if (username === profile?.username) return 'Tidak ada perubahan.';
    setSavingUsername(true);
    try {
      await updateUsernameRequest(username);
      await load();
      return 'Username berhasil diperbarui.';
    } catch { return null; }
    finally { setSavingUsername(false); }
  };

  const isApproved = profile?.partner?.verification_status === 'verified';

  if (loading) {
    return (
      <div className="flex flex-col gap-4 px-4 py-6" aria-busy="true">
        {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />)}
      </div>
    );
  }
  if (error) return <div className="px-4 py-6"><Alert variant="error">{error}</Alert></div>;

  const ktp = profile?.partner?.ktp;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-6 md:px-6 lg:px-8">
      <h1 className="mb-6 text-xl font-extrabold tracking-tight text-ink-900">Profil mitra</h1>

      <div className="flex flex-col gap-4">
        {/* Ringkasan */}
        <div className="flex items-center gap-4 rounded-2xl bg-canvas p-5 shadow-sm">
          <PhotoUpload
            photoUrl={profile?.photo_url}
            displayName={profile?.display_name ?? profile?.name}
            isPartner={true}
            onSuccess={async () => { await load(); showToast('Foto profil diperbarui.'); }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-ink-900">{profile?.display_name ?? profile?.name}</p>
            <p className="text-sm text-ink-500">@{profile?.username}</p>
            {profile?.partner?.service_type && (
              <p className="mt-0.5 text-sm text-ink-500">{profile.partner.service_type}</p>
            )}
            <div className="mt-2">
              <VerificationBadge status={profile?.partner?.verification_status ?? 'draft'} />
            </div>
          </div>
        </div>

        {/* Rating dan ulasan */}
        {profile?.partner?.reviews_count > 0 && (
          <div className="rounded-2xl bg-canvas p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink-900">Rating dan ulasan</h2>
              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-extrabold tabular-nums text-ink-900">
                  {(profile.partner.rating_avg ?? 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}
                </span>
                <Star size={18} strokeWidth={1.75} className="fill-accent text-accent" aria-hidden="true" />
                <span className="text-sm text-ink-500">
                  ({profile.partner.reviews_count} ulasan)
                </span>
              </div>
            </div>
            {profile.partner.recent_reviews?.length > 0 && (
              <ul className="flex flex-col divide-y divide-line border-t border-line">
                {profile.partner.recent_reviews.map((review) => (
                  <li key={review.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-900">{review.author}</p>
                        {review.service_title && (
                          <p className="text-xs text-ink-500 truncate">{review.service_title}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={13}
                            strokeWidth={1.75}
                            className={s <= review.rating ? 'fill-accent text-accent' : 'text-line'}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </div>
                    {review.comment && (
                      <p className="mt-1 text-sm leading-relaxed text-ink-700">{review.comment}</p>
                    )}
                    <p className="mt-1 text-xs text-ink-400">{review.date}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Informasi pribadi */}
        <ProfileSection title="Informasi pribadi" onSave={async () => { const m = await saveInfo(); if (m) showToast(m); return m; }} saving={savingInfo}>
          <div className="flex flex-col gap-4">
            <Input id="dn" label="Nama tampilan" value={infoForm.display_name}
              onChange={(e) => { setInfoForm((p) => ({ ...p, display_name: e.target.value })); setInfoErrors((p) => ({ ...p, display_name: undefined })); }}
              error={infoErrors.display_name} placeholder="Nama yang terlihat di katalog" />
            <Input id="em" type="email" label="Email" value={infoForm.email}
              onChange={(e) => { const v = e.target.value; setInfoForm((p) => ({ ...p, email: v })); setInfoErrors((p) => ({ ...p, email: undefined })); setNeedsPwd(v !== profile?.email); }}
              error={infoErrors.email} placeholder="email@contoh.com" />
            {needsPwd && (
              <Input id="cpe" type="password" label="Konfirmasi dengan password saat ini" required
                value={infoForm.current_password_for_email}
                onChange={(e) => setInfoForm((p) => ({ ...p, current_password_for_email: e.target.value }))}
                error={infoErrors.current_password_for_email} hint="Wajib diisi saat mengubah email" />
            )}
            <Input id="wa" label="Nomor WhatsApp (opsional)" value={infoForm.phone_whatsapp}
              onChange={(e) => { setInfoForm((p) => ({ ...p, phone_whatsapp: e.target.value })); setInfoErrors((p) => ({ ...p, phone_whatsapp: undefined })); }}
              error={infoErrors.phone_whatsapp} placeholder="081234567890" hint="Privat, tidak tampil ke Customer" />
          </div>
        </ProfileSection>

        {/* Alamat domisili */}
        <ProfileSection title="Alamat domisili" onSave={async () => { const m = await saveDomicile(); if (m) showToast(m); return m; }} saving={savingDomicile}>
          <div className="flex flex-col gap-4">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-surface p-4">
              <input type="checkbox" checked={domicileSame} onChange={(e) => setDomicileSame(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
              <span className="text-sm font-semibold text-ink-900">Sama dengan alamat KTP</span>
            </label>
            {!domicileSame && (
              <>
                <RegionSelect value={domicileRegion} onChange={setDomicileRegion} />
                <Input id="dom_det" label="Alamat detail" required value={domicileDetail}
                  onChange={(e) => setDomicileDetail(e.target.value)} placeholder="Jl. Contoh No. 1 RT 001/002" />
                <Input id="dom_pos" label="Kode pos (opsional)" value={domicilePostal}
                  onChange={(e) => setDomicilePostal(e.target.value)} placeholder="12345" />
              </>
            )}
          </div>
        </ProfileSection>

        {/* Data identitas terkunci */}
        <ProfileSection title="Identitas terverifikasi" defaultOpen={false} hideFooter>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 rounded-2xl bg-link-light px-4 py-3 text-sm text-link-dark">
              <Lock size={15} strokeWidth={2} aria-hidden="true" />
              <p>Data identitas dikunci. Dapat diubah hanya lewat proses verifikasi ulang.</p>
            </div>
            {[
              { label: 'NIK', value: profile?.partner?.nik_masked ?? '-' },
              { label: 'Nama sesuai KTP', value: profile?.partner?.legal_name ?? '-' },
              { label: 'Jenis kelamin', value: profile?.partner?.gender === 'L' ? 'Laki-laki' : profile?.partner?.gender === 'P' ? 'Perempuan' : '-' },
              { label: 'Tanggal lahir', value: profile?.partner?.birth_date ?? '-' },
              { label: 'Provinsi KTP', value: ktp?.province_name ?? '-' },
              { label: 'Kabupaten/Kota KTP', value: ktp?.regency_name ?? '-' },
              { label: 'Alamat KTP', value: ktp?.address_detail ?? '-' },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-center justify-between gap-4 border-b border-line pb-2 last:border-0 last:pb-0">
                <span className="text-sm text-ink-500 shrink-0">{label}</span>
                <span className="text-sm font-semibold text-ink-900 text-right">{value}</span>
              </div>
            ))}
          </div>
        </ProfileSection>

        {/* Bukti & sertifikasi */}
        <ProfileSection title="Bukti dan sertifikasi" defaultOpen={false} hideFooter>
          <ProofManager canAdd={isApproved} />
        </ProfileSection>

        {/* Username */}
        <ProfileSection title="Username" onSave={async () => { const m = await saveUsername(); if (m) showToast(m); return m; }} saving={savingUsername}>
          <UsernameField value={username} onChange={setUsername}
            currentUsername={profile?.username} maxChanges={3}
            changesUsed={profile?.username_changed_count ?? 0} />
        </ProfileSection>

        {/* Password */}
        <ProfileSection title="Keamanan akun" hideFooter>
          <PasswordForm onSuccess={(msg) => showToast(msg)} />
        </ProfileSection>

        {/* Privasi */}
        <div className="flex items-start gap-3 rounded-2xl bg-link-light p-4 text-sm text-link-dark">
          <Shield size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>Email dan nomor WhatsApp bersifat privat dan tidak akan ditampilkan ke Customer.</p>
        </div>

        {/* Tombol keluar akun */}
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-brand-light text-sm font-semibold text-danger transition-colors hover:bg-brand-soft active:scale-95"
        >
          <LogOut size={17} strokeWidth={2} aria-hidden="true" />
          Keluar dari akun
        </button>
      </div>

      <BottomSheet
        open={logoutOpen}
        onClose={() => !loggingOut && setLogoutOpen(false)}
        title="Keluar dari QIW Mitra?"
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => setLogoutOpen(false)}
              className="h-12 flex-1 rounded-btn bg-surface px-4 text-sm font-semibold text-ink-700 transition-colors hover:bg-line active:scale-95"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={loggingOut}
              onClick={async () => {
                setLoggingOut(true);
                try {
                  await logout();
                  navigate('/login', { replace: true });
                } finally {
                  setLoggingOut(false);
                }
              }}
              className="h-12 flex-1 rounded-btn bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:scale-95 disabled:opacity-50"
            >
              {loggingOut ? 'Keluar...' : 'Ya, keluar'}
            </button>
          </div>
        }
      >
        <p className="text-sm text-ink-700">
          Kamu harus masuk kembali dengan email dan password untuk mengakses akun Mitra.
        </p>
      </BottomSheet>

      <AnimatePresence>
        {toast && <Toast message={toast} onClose={() => setToast('')} />}
      </AnimatePresence>
    </div>
  );
}
