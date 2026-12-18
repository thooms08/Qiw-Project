import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle, LogOut, MapPin, Shield, User } from "lucide-react";
import { useAuth } from "../../../features/auth/AuthContext";
import BottomSheet from "../../../components/ui/BottomSheet";
import { useProfile } from "../hooks/useProfile";
import ProfileSection from "../components/ProfileSection";
import PhotoUpload from "../components/PhotoUpload";
import PasswordForm from "../components/PasswordForm";
import UsernameField from "../components/UsernameField";
import LocationPicker from "../components/LocationPicker";
import Input from "../../../components/ui/Input";
import Alert from "../../../components/ui/Alert";
import {
  updateInfoRequest,
  updateLocationRequest,
  updateUsernameRequest,
} from "../api";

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

export default function CustomerProfilePage() {
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const notice = routerLocation.state?.notice ?? "";
  const { user: authUser, logout } = useAuth();
  const { profile, setProfile, loading, error, load } = useProfile();
  const [toast, setToast] = useState("");
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [infoForm, setInfoForm] = useState({
    display_name: "",
    email: "",
    phone_whatsapp: "",
    current_password_for_email: "",
  });
  const [infoErrors, setInfoErrors] = useState({});
  const [needsPwd, setNeedsPwd] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const [locationForm, setLocationForm] = useState({});
  const [locationErrors, setLocationErrors] = useState({});
  const [savingLocation, setSavingLocation] = useState(false);
  const [username, setUsername] = useState("");
  const [savingUsername, setSavingUsername] = useState(false);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!profile) return;
    setInfoForm({
      display_name: profile.display_name ?? "",
      email: profile.email ?? "",
      phone_whatsapp: profile.phone_whatsapp_raw ?? "",
      current_password_for_email: "",
    });
    setUsername(profile.username ?? "");
    if (profile.location) {
      setLocationForm({
        location_province_code: profile.location.province_code ?? "",
        location_province_name: profile.location.province_name ?? "",
        location_regency_code: profile.location.regency_code ?? "",
        location_regency_name: profile.location.regency_name ?? "",
        location_district_code: profile.location.district_code ?? "",
        location_district_name: profile.location.district_name ?? "",
        location_village_code: profile.location.village_code ?? "",
        location_village_name: profile.location.village_name ?? "",
        location_address_detail: profile.location.address_detail ?? "",
        location_landmark: profile.location.landmark ?? "",
        location_latitude: profile.location.latitude ?? null,
        location_longitude: profile.location.longitude ?? null,
      });
    }
  }, [profile]);

  const showToast = (msg) => setToast(msg);

  const saveInfo = async () => {
    setInfoErrors({});
    setSavingInfo(true);
    const payload = {};
    if (infoForm.display_name !== profile?.display_name)
      payload.display_name = infoForm.display_name;
    if (infoForm.email !== profile?.email) {
      payload.email = infoForm.email;
      payload.current_password_for_email = infoForm.current_password_for_email;
    }
    const rawPhone = infoForm.phone_whatsapp || null;
    if (rawPhone !== (profile?.phone_whatsapp_raw ?? null))
      payload.phone_whatsapp = rawPhone;

    if (!Object.keys(payload).length) {
      setSavingInfo(false);
      return "Tidak ada perubahan.";
    }

    try {
      const { profile: updated } = await updateInfoRequest(payload);
      if (updated) {
        setProfile(updated);
        const stored = JSON.parse(localStorage.getItem("auth_user") || "{}");
        localStorage.setItem(
          "auth_user",
          JSON.stringify({
            ...stored,
            name: updated.display_name ?? updated.name,
          }),
        );
      }
      setInfoForm((p) => ({ ...p, current_password_for_email: "" }));
      setNeedsPwd(false);
      await load();
      return "Informasi berhasil diperbarui.";
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) {
        const m = {};
        for (const [k, v] of Object.entries(se))
          m[k] = Array.isArray(v) ? v[0] : v;
        setInfoErrors(m);
      }
      return null;
    } finally {
      setSavingInfo(false);
    }
  };

  const saveUsername = async () => {
    if (username === profile?.username) return "Tidak ada perubahan.";
    setSavingUsername(true);
    try {
      await updateUsernameRequest(username);
      await load();
      return "Username berhasil diperbarui.";
    } catch (err) {
      return null;
    } finally {
      setSavingUsername(false);
    }
  };

  const saveLocation = async () => {
    setLocationErrors({});
    if (
      !locationForm.location_province_code ||
      !locationForm.location_regency_code
    ) {
      setLocationErrors({
        location_province_code: "Pilih provinsi dan kab/kota.",
      });
      return null;
    }
    if (!locationForm.location_address_detail?.trim()) {
      setLocationErrors({
        location_address_detail: "Alamat detail wajib diisi.",
      });
      return null;
    }
    if (!locationForm.location_latitude || !locationForm.location_longitude) {
      setLocationErrors({
        location_latitude:
          'Titik lokasi wajib diisi. Tekan "Gunakan lokasi saat ini".',
      });
      return null;
    }
    setSavingLocation(true);
    try {
      await updateLocationRequest(locationForm);
      await load();
      return "Lokasi berhasil diperbarui.";
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) {
        const m = {};
        for (const [k, v] of Object.entries(se))
          m[k] = Array.isArray(v) ? v[0] : v;
        setLocationErrors(m);
      }
      return null;
    } finally {
      setSavingLocation(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4 px-4 py-6" aria-busy="true">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-4 py-6">
        <Alert variant="error">{error}</Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-6 md:px-6 lg:px-8">
      <h1 className="mb-6 text-xl font-extrabold tracking-tight text-ink-900">
        Profil kamu
      </h1>

      {notice && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-2xl bg-accent-light px-4 py-3 text-sm font-medium text-accent-dark"
        >
          <MapPin
            size={16}
            strokeWidth={2}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          {notice}
        </div>
      )}

      <div className="flex flex-col gap-4">
        {/* Ringkasan */}
        <div className="flex items-center gap-4 rounded-2xl bg-canvas p-5 shadow-sm">
          <PhotoUpload
            photoUrl={profile?.photo_url}
            displayName={profile?.display_name ?? profile?.name}
            isPartner={false}
            onSuccess={async (url) => {
              await load();
              showToast("Foto profil diperbarui.");
            }}
          />
          <div className="min-w-0">
            <p className="text-lg font-bold text-ink-900">
              {profile?.display_name ?? profile?.name}
            </p>
            <p className="text-sm text-ink-500">@{profile?.username}</p>
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-link-light px-2.5 py-1 text-xs font-semibold text-link-dark">
              <User size={12} strokeWidth={2} aria-hidden="true" />
              Customer
            </span>
          </div>
        </div>

        {/* Informasi pribadi */}
        <ProfileSection
          title="Informasi pribadi"
          onSave={async () => {
            const msg = await saveInfo();
            if (msg) showToast(msg);
            return msg;
          }}
          saving={savingInfo}
        >
          <div className="flex flex-col gap-4">
            <Input
              id="display_name"
              label="Nama tampilan"
              value={infoForm.display_name}
              onChange={(e) => {
                setInfoForm((p) => ({ ...p, display_name: e.target.value }));
                setInfoErrors((p) => ({ ...p, display_name: undefined }));
              }}
              error={infoErrors.display_name}
              placeholder="Nama yang dilihat pengguna lain"
            />
            <Input
              id="email"
              type="email"
              label="Email"
              value={infoForm.email}
              onChange={(e) => {
                const val = e.target.value;
                setInfoForm((p) => ({ ...p, email: val }));
                setInfoErrors((p) => ({ ...p, email: undefined }));
                setNeedsPwd(val !== profile?.email);
              }}
              error={infoErrors.email}
              placeholder="email@contoh.com"
            />
            {needsPwd && (
              <Input
                id="cur_pwd_email"
                type="password"
                label="Konfirmasi dengan password saat ini"
                hint="Wajib diisi saat mengubah email"
                required
                value={infoForm.current_password_for_email}
                onChange={(e) =>
                  setInfoForm((p) => ({
                    ...p,
                    current_password_for_email: e.target.value,
                  }))
                }
                error={infoErrors.current_password_for_email}
                placeholder="Password kamu saat ini"
              />
            )}
            <Input
              id="phone_wa"
              label="Nomor WhatsApp (opsional)"
              value={infoForm.phone_whatsapp}
              onChange={(e) => {
                setInfoForm((p) => ({ ...p, phone_whatsapp: e.target.value }));
                setInfoErrors((p) => ({ ...p, phone_whatsapp: undefined }));
              }}
              error={infoErrors.phone_whatsapp}
              placeholder="Contoh: 081234567890"
              hint="Tidak ditampilkan ke pengguna lain"
            />
          </div>
        </ProfileSection>

        {/* Username */}
        <ProfileSection
          title="Username"
          onSave={async () => {
            const msg = await saveUsername();
            if (msg) showToast(msg);
            return msg;
          }}
          saving={savingUsername}
        >
          <UsernameField
            value={username}
            onChange={setUsername}
            currentUsername={profile?.username}
            maxChanges={3}
            changesUsed={profile?.username_changed_count ?? 0}
          />
        </ProfileSection>

        {/* Password */}
        <ProfileSection title="Keamanan akun" hideFooter>
          <PasswordForm
            mode={profile?.has_password === false ? "set" : "change"}
            onSuccess={(msg) => {
              showToast(msg);
              load();
            }}
          />
        </ProfileSection>

        {/* Lokasi */}
        <ProfileSection
          title="Lokasi pengiriman pesanan"
          onSave={async () => {
            const msg = await saveLocation();
            if (msg) showToast(msg);
            return msg;
          }}
          saving={savingLocation}
        >
          {profile?.location && !profile.location.is_complete && (
            <div className="mb-3 flex items-start gap-2 rounded-btn bg-accent-light px-3 py-2 text-xs font-medium text-accent-dark">
              <MapPin
                size={14}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              Lokasi belum lengkap. Lengkapi untuk dapat membuat pesanan.
            </div>
          )}
          <LocationPicker
            value={locationForm}
            onChange={setLocationForm}
            errors={locationErrors}
          />
        </ProfileSection>

        {/* Privasi */}
        <div className="flex items-start gap-3 rounded-2xl bg-link-light p-4 text-sm text-link-dark">
          <Shield
            size={18}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <p>
            Email dan nomor WhatsApp kamu bersifat privat dan tidak akan
            ditampilkan ke pengguna lain.
          </p>
        </div>

        {/* Tombol keluar akun (terutama berguna di mobile) */}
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
        title="Keluar dari QIW?"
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
                  navigate("/login", { replace: true });
                } finally {
                  setLoggingOut(false);
                }
              }}
              className="h-12 flex-1 rounded-btn bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:scale-95 disabled:opacity-50"
            >
              {loggingOut ? "Keluar..." : "Ya, keluar"}
            </button>
          </div>
        }
      >
        <p className="text-sm text-ink-700">
          Kamu harus masuk kembali dengan email dan password untuk mengakses
          akunmu.
        </p>
      </BottomSheet>

      <AnimatePresence>
        {toast && <Toast message={toast} onClose={() => setToast("")} />}
      </AnimatePresence>
    </div>
  );
}
