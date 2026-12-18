import { useCallback, useRef, useState } from "react";
import { AlertCircle, CheckCircle, Info, Loader2 } from "lucide-react";
import Input from "../../../components/ui/Input";
import Alert from "../../../components/ui/Alert";
import RegionSelect from "../components/RegionSelect";
import { checkNikRequest } from "../api";
import { focusFirstInvalidField, mapValidationErrors } from "../../../lib/form";

const GENDER_LABEL = { L: "Laki-laki", P: "Perempuan" };

export default function Step3Identity({ registration, onNext, onBack }) {
  const [nik, setNik] = useState("");
  const [nikStatus, setNikStatus] = useState("idle");
  const [nikMsg, setNikMsg] = useState("");
  const [autoFilled, setAutoFilled] = useState({});
  const [form, setForm] = useState({
    full_name: registration?.full_name ?? "",
    birth_place: registration?.birth_place ?? "",
    birth_date: registration?.birth_date ?? "",
    gender: registration?.gender ?? "",
    ktp_address_detail: registration?.ktp?.address_detail ?? "",
    ktp_postal_code: registration?.ktp?.postal_code ?? "",
  });
  const [region, setRegion] = useState({
    province: registration?.ktp?.province_code
      ? {
          code: registration.ktp.province_code,
          name: registration.ktp.province_name,
        }
      : null,
    regency: registration?.ktp?.regency_code
      ? {
          code: registration.ktp.regency_code,
          name: registration.ktp.regency_name,
        }
      : null,
    district: registration?.ktp?.district_code
      ? {
          code: registration.ktp.district_code,
          name: registration.ktp.district_name,
        }
      : null,
    village: registration?.ktp?.village_code
      ? {
          code: registration.ktp.village_code,
          name: registration.ktp.village_name,
        }
      : null,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const nikDebounceRef = useRef(null);
  const nikAbortRef = useRef(null);

  const change = (field) => (e) => {
    setForm((p) => ({ ...p, [field]: e.target.value }));
    setFieldErrors((p) => ({ ...p, [field]: undefined }));
  };

  const handlePostalChange = (e) => {
    const val = e.target.value.replace(/\D/g, "").slice(0, 10);
    setForm((p) => ({ ...p, ktp_postal_code: val }));
    setFieldErrors((p) => ({ ...p, ktp_postal_code: undefined }));
  };

  const canSubmit =
    !saving &&
    nik.length === 16 &&
    nikStatus !== "error" &&
    nikStatus !== "checking" &&
    form.full_name.trim() &&
    form.birth_place.trim() &&
    form.birth_date &&
    form.gender &&
    region.province?.code &&
    region.regency?.code &&
    form.ktp_address_detail.trim() &&
    form.ktp_postal_code.trim().length >= 5;

  const checkNik = useCallback(async (value) => {
    nikAbortRef.current?.abort();
    const controller = new AbortController();
    nikAbortRef.current = controller;
    setNikStatus("checking");

    try {
      const result = await checkNikRequest(value, controller.signal);

      if (result.nik_taken) {
        setNikStatus("error");
        setNikMsg(result.message);
        return;
      }
      if (result.service_unavailable) {
        setNikStatus("unavailable");
        setNikMsg(result.message);
        return;
      }
      if (!result.ok) {
        setNikStatus("error");
        setNikMsg(result.message || "Format NIK tidak valid.");
        return;
      }

      const filled = {};
      if (result.birth_date) {
        filled.birth_date = result.birth_date;
      }
      if (result.gender) {
        filled.gender = result.gender;
      }
      setAutoFilled(filled);
      setForm((p) => ({ ...p, ...filled }));

      if (result.province_code) {
        setRegion((prev) => ({
          ...prev,
          province: {
            code: result.province_code,
            name: result.province_name ?? "",
          },
          regency: result.regency_code
            ? { code: result.regency_code, name: result.regency_name ?? "" }
            : null,
          district: result.district_code
            ? { code: result.district_code, name: result.district_name ?? "" }
            : null,
          village: null,
        }));
      }

      setNikStatus("ok");
      if (result.region_matched === false) {
        setNikMsg(
          "Format NIK valid. Tanggal lahir dan jenis kelamin terisi otomatis. Wilayah dari NIK tidak terdeteksi — pilih provinsi, kabupaten/kota, dan kecamatan secara manual.",
        );
      } else if (result.district_name) {
        setNikMsg(
          "Format NIK valid. Tanggal lahir, jenis kelamin, provinsi, kabupaten/kota, dan kecamatan terisi otomatis dari NIK.",
        );
      } else {
        setNikMsg(
          "Format NIK valid. Tanggal lahir dan jenis kelamin terisi otomatis dari NIK.",
        );
      }
    } catch (err) {
      if (err.name !== "CanceledError" && err.code !== "ERR_CANCELED") {
        setNikStatus("unavailable");
        setNikMsg(
          "Pengecekan NIK tidak tersedia saat ini. Kamu bisa melanjutkan pengisian manual - peninjauan admin tetap memverifikasi foto KTP.",
        );
      }
    }
  }, []);

  const handleNikChange = (e) => {
    const val = e.target.value.replace(/\D/g, "").slice(0, 16);
    setNik(val);
    setNikStatus("idle");
    setNikMsg("");

    if (val.length === 16) {
      window.clearTimeout(nikDebounceRef.current);
      nikDebounceRef.current = window.setTimeout(() => checkNik(val), 500);
    }
  };

  const validate = () => {
    const errs = {};
    if (nik.length !== 16) errs.nik = "NIK harus 16 digit.";
    if (nikStatus === "error") errs.nik = nikMsg;
    if (!form.full_name.trim()) errs.full_name = "Nama lengkap wajib diisi.";
    if (!form.birth_place.trim())
      errs.birth_place = "Tempat lahir wajib diisi.";
    if (!form.birth_date) errs.birth_date = "Tanggal lahir wajib diisi.";
    if (!form.gender) errs.gender = "Jenis kelamin wajib dipilih.";
    if (!region.province?.code)
      errs.ktp_province_code = "Provinsi wajib dipilih.";
    if (!region.regency?.code)
      errs.ktp_regency_code = "Kabupaten/Kota wajib dipilih.";
    if (!form.ktp_address_detail.trim())
      errs.ktp_address_detail = "Alamat detail wajib diisi.";
    if (!form.ktp_postal_code.trim())
      errs.ktp_postal_code = "Kode pos wajib diisi.";
    else if (form.ktp_postal_code.trim().length < 5)
      errs.ktp_postal_code = "Kode pos minimal 5 digit.";
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      focusFirstInvalidField(formRef);
      return;
    }
    setSaving(true);
    setGeneralError("");
    try {
      await onNext({
        nik,
        ...form,
        ktp_province_code: region.province?.code ?? "",
        ktp_province_name: region.province?.name ?? "",
        ktp_regency_code: region.regency?.code ?? "",
        ktp_regency_name: region.regency?.name ?? "",
        ktp_district_code: region.district?.code ?? null,
        ktp_district_name: region.district?.name ?? null,
        ktp_village_code: region.village?.code ?? null,
        ktp_village_name: region.village?.name ?? null,
      });
    } catch (err) {
      const mapped = mapValidationErrors(err);
      if (mapped) {
        setFieldErrors(mapped);
        focusFirstInvalidField(formRef);
      } else {
        setGeneralError(
          err.response?.data?.message ?? "Gagal menyimpan. Coba lagi.",
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-5 sm:gap-6"
    >
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          Identitas & alamat KTP
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Isi sesuai data yang tertera pada KTP kamu.
        </p>
      </div>

      {generalError && <Alert variant="error">{generalError}</Alert>}

      {/* NIK */}
      <div className="flex flex-col gap-1">
        <label htmlFor="nik" className="text-sm font-semibold text-ink-700">
          NIK (16 digit){" "}
          <span className="text-brand" aria-hidden="true">
            *
          </span>
        </label>
        <div className="relative">
          <input
            id="nik"
            type="text"
            inputMode="numeric"
            maxLength={16}
            value={nik}
            onChange={handleNikChange}
            placeholder="Ketik 16 digit NIK di KTP"
            className={[
              "h-12 w-full rounded-btn border px-4 pr-10 text-base text-ink-900 transition-colors",
              "focus:outline-none focus:ring-2 focus:ring-link",
              fieldErrors.nik
                ? "border-danger"
                : "border-line focus:border-link",
            ].join(" ")}
          />
          {nikStatus === "checking" && (
            <Loader2
              size={16}
              className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-ink-500"
              aria-hidden="true"
            />
          )}
          {nikStatus === "ok" && (
            <CheckCircle
              size={16}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-success"
              aria-hidden="true"
            />
          )}
        </div>
        {fieldErrors.nik && (
          <p role="alert" className="text-sm text-danger">
            {fieldErrors.nik}
          </p>
        )}
        {nikStatus === "error" && nikMsg && (
          <p
            role="alert"
            className="flex items-start gap-1.5 text-sm text-danger"
          >
            <AlertCircle
              size={15}
              strokeWidth={2}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>{nikMsg}</span>
          </p>
        )}
        {nikStatus === "ok" && (
          <p className="flex items-start gap-1.5 text-sm text-success">
            <CheckCircle
              size={14}
              strokeWidth={2}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            {nikMsg}
          </p>
        )}
        {nikStatus === "unavailable" && (
          <p className="flex items-start gap-1.5 text-sm text-ink-500">
            <Info
              size={14}
              strokeWidth={2}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            {nikMsg}
          </p>
        )}
        <p className="text-xs text-ink-500">
          NIK hanya disimpan terenkripsi dan tidak dikirim ke pihak lain.
        </p>
      </div>

      {/* Identitas */}
      <Input
        id="full_name"
        label="Nama lengkap (sesuai KTP)"
        required
        value={form.full_name}
        onChange={change("full_name")}
        error={fieldErrors.full_name}
        placeholder="Nama sesuai KTP"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          id="birth_place"
          label="Tempat lahir"
          required
          value={form.birth_place}
          onChange={change("birth_place")}
          error={fieldErrors.birth_place}
          placeholder="Kota / kabupaten"
        />
        <div className="flex flex-col gap-1">
          <label
            htmlFor="birth_date"
            className="text-sm font-semibold text-ink-700"
          >
            Tanggal lahir{" "}
            <span className="text-brand" aria-hidden="true">
              *
            </span>
            {autoFilled.birth_date && (
              <span className="ml-1 text-xs font-normal text-link">
                (dari NIK)
              </span>
            )}
          </label>
          <input
            key={form.birth_date || "empty"}
            id="birth_date"
            type="date"
            value={form.birth_date}
            onChange={change("birth_date")}
            disabled={!!autoFilled.birth_date}
            className={[
              "h-12 rounded-btn border px-4 text-base text-ink-900 focus:outline-none focus:ring-2 focus:ring-link",
              "disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-500",
              fieldErrors.birth_date
                ? "border-danger"
                : "border-line focus:border-link",
            ].join(" ")}
          />
          {fieldErrors.birth_date && (
            <p role="alert" className="text-sm text-danger">
              {fieldErrors.birth_date}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-semibold text-ink-700">
          Jenis kelamin{" "}
          <span className="text-brand" aria-hidden="true">
            *
          </span>
          {autoFilled.gender && (
            <span className="ml-1 text-xs font-normal text-link">
              (dari NIK)
            </span>
          )}
        </label>
        <div className="flex gap-3">
          {["L", "P"].map((g) => (
            <button
              key={g}
              type="button"
              disabled={!!autoFilled.gender}
              onClick={() => setForm((p) => ({ ...p, gender: g }))}
              className={[
                "h-12 flex-1 rounded-btn text-sm font-semibold transition-all active:scale-95",
                form.gender === g
                  ? "bg-link text-white"
                  : "bg-surface text-ink-700 hover:bg-link-light",
                autoFilled.gender ? "cursor-not-allowed opacity-70" : "",
              ].join(" ")}
            >
              {GENDER_LABEL[g]}
            </button>
          ))}
        </div>
        {fieldErrors.gender && (
          <p role="alert" className="text-sm text-danger">
            {fieldErrors.gender}
          </p>
        )}
      </div>

      {/* Alamat KTP */}
      <div className="rounded-2xl bg-surface p-4 sm:p-5">
        <p className="mb-4 text-base font-bold text-ink-900">
          Alamat sesuai KTP
        </p>
        <RegionSelect
          value={region}
          onChange={setRegion}
          errors={fieldErrors}
          prefix="ktp"
        />
        <div className="mt-4 flex flex-col gap-4">
          <Input
            id="ktp_address_detail"
            label="Alamat detail (jalan, nomor, RT/RW)"
            required
            value={form.ktp_address_detail}
            onChange={change("ktp_address_detail")}
            error={fieldErrors.ktp_address_detail}
            placeholder="Jl. Contoh No. 1 RT 002/003"
          />
          <Input
            id="ktp_postal_code"
            label="Kode pos"
            required
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={form.ktp_postal_code}
            onChange={handlePostalChange}
            error={fieldErrors.ktp_postal_code}
            placeholder="12345"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {!canSubmit && !saving && (
          <p className="text-center text-xs text-ink-500">
            Lengkapi semua field yang wajib diisi untuk melanjutkan.
          </p>
        )}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onBack}
            className="h-12 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line active:scale-95"
          >
            Kembali
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="h-12 flex-[2] rounded-btn bg-brand text-base font-semibold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Lanjut"}
          </button>
        </div>
      </div>
    </form>
  );
}
