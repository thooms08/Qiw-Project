import { useState } from "react";
import { CheckCircle, Circle, Plus } from "lucide-react";
import FileUploadSlot from "../components/FileUploadSlot";
import Alert from "../../../components/ui/Alert";

const KIND_META = {
  ktp: { label: "Foto KTP", hint: "Pastikan terbaca jelas, tidak terpotong." },
  selfie: {
    label: "Foto wajah (selfie)",
    hint: "Foto ini akan menjadi foto profil Mitra kamu setelah disetujui.",
  },
  proof_photo: {
    label: "Foto bukti pekerjaan",
    hint: "Foto kegiatan atau hasil kerja. Minimal 3 foto, boleh lebih.",
  },
  certificate: {
    label: "Bukti sertifikasi",
    hint: "SIM, sertifikat, portofolio, atau surat pengakuan.",
  },
};

const EXTENSIBLE_KINDS = ["proof_photo", "certificate"];

function countByKind(list) {
  const counts = { ktp: 0, selfie: 0, proof_photo: 0, certificate: 0 };
  for (const f of list) {
    if (f?.kind && counts[f.kind] !== undefined) counts[f.kind] += 1;
  }
  return counts;
}

export default function Step6Files({
  registration,
  onFilesChange,
  onNext,
  onBack,
}) {
  const registrationRequirements = registration?.requirements ?? {
    ktp: 1,
    selfie: 1,
    proof_photo: 3,
    certificate: 0,
  };
  const requirements = Object.fromEntries(
    Object.entries(registrationRequirements).filter(
      ([kind]) => kind !== "proof_video",
    ),
  );
  const files = registration?.files ?? [];
  const fileCounts = countByKind(files);
  const [extraSlots, setExtraSlots] = useState({
    proof_photo: 0,
    certificate: 0,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleUpload = (kind, uploadedFile) => {
    const nextFiles = [...files, { ...uploadedFile, kind }];
    onFilesChange?.(nextFiles, countByKind(nextFiles));
  };

  const handleDelete = (kind, fileId) => {
    const nextFiles = files.filter((f) => f.id !== fileId);
    onFilesChange?.(nextFiles, countByKind(nextFiles));
  };

  const isMet = (kind) => (fileCounts[kind] ?? 0) >= (requirements[kind] ?? 0);
  const allMet = Object.entries(requirements).every(
    ([k, min]) => min === 0 || isMet(k),
  );

  const handleNext = async () => {
    setSubmitting(true);
    setError("");
    try {
      await onNext();
    } catch (err) {
      setError(
        err.response?.data?.message ??
          "Gagal melanjutkan. Pastikan semua berkas sudah diunggah.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const kinds = Object.entries(requirements)
    .filter(([, min]) => min > 0)
    .map(([k]) => k);
  const allKinds = [
    "ktp",
    "selfie",
    ...kinds.filter((k) => k !== "ktp" && k !== "selfie"),
  ];
  const metKindsCount = allKinds.filter((kind) => isMet(kind)).length;
  const progressPercent =
    allKinds.length > 0
      ? Math.round((metKindsCount / allKinds.length) * 100)
      : 0;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          Validasi berkas
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Unggah seluruh berkas wajib untuk jenis pekerjaan:{" "}
          <strong>{registration?.service_type?.name}</strong>.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Checklist progres */}
      <div className="rounded-2xl bg-surface p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-ink-900">
            Progres kelengkapan berkas
          </p>
          <span className="rounded-full bg-canvas px-2.5 py-0.5 text-xs font-bold text-ink-700">
            {metKindsCount}/{allKinds.length} lengkap
          </span>
        </div>
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-success transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {allKinds.map((kind) => {
            const min = requirements[kind] ?? 1;
            const count = fileCounts[kind] ?? 0;
            const met = count >= min;
            return (
              <li key={kind} className="flex items-center gap-2 text-sm">
                {met ? (
                  <CheckCircle
                    size={16}
                    strokeWidth={2}
                    className="shrink-0 text-success"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    size={16}
                    strokeWidth={2}
                    className="shrink-0 text-ink-300"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={met ? "font-medium text-ink-900" : "text-ink-500"}
                >
                  {KIND_META[kind]?.label ?? kind} ({count}/{min})
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Slot unggah per jenis */}
      {allKinds.map((kind) => {
        const min = requirements[kind] ?? 1;
        const count = fileCounts[kind] ?? 0;
        const met = count >= min;
        const existing = files.filter((f) => f.kind === kind);
        const extra = EXTENSIBLE_KINDS.includes(kind)
          ? (extraSlots[kind] ?? 0)
          : 0;
        const slotCount = Math.max(min, existing.length) + extra;
        const slots = Array.from({ length: slotCount }, (_, i) => ({
          index: i,
          file: existing[i] ?? null,
        }));

        return (
          <div
            key={kind}
            className="flex flex-col gap-3 rounded-2xl border border-line bg-canvas p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-base font-bold text-ink-900">
                {KIND_META[kind]?.label}
                <span className="ml-1.5 text-xs font-medium text-ink-500">
                  (min. {min})
                </span>
              </p>
              <span
                className={[
                  "rounded-full px-2.5 py-0.5 text-xs font-bold",
                  met
                    ? "bg-success/10 text-success"
                    : "bg-surface text-ink-500",
                ].join(" ")}
              >
                {met ? "Terpenuhi" : `${count}/${min}`}
              </span>
            </div>
            {slots.map(({ index, file }) => (
              <FileUploadSlot
                key={file?.id ?? `empty-${index}`}
                kind={kind}
                label={`${KIND_META[kind]?.label} ${slots.length > 1 ? index + 1 : ""}`}
                hint={KIND_META[kind]?.hint}
                initialFile={file}
                onUpload={(uploaded) => handleUpload(kind, uploaded)}
                onDelete={(fileId) => handleDelete(kind, fileId)}
              />
            ))}
            {EXTENSIBLE_KINDS.includes(kind) && (
              <button
                type="button"
                onClick={() =>
                  setExtraSlots((p) => ({ ...p, [kind]: (p[kind] ?? 0) + 1 }))
                }
                className="flex h-10 w-full items-center justify-center gap-2 rounded-btn border border-dashed border-line text-sm font-semibold text-ink-500 transition-colors hover:border-link hover:bg-link-light hover:text-link-dark active:scale-[0.98]"
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                Tambah {KIND_META[kind]?.label.toLowerCase()} lain
              </button>
            )}
          </div>
        );
      })}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onBack}
          className="h-12 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line active:scale-95"
        >
          Kembali
        </button>
        <button
          type="button"
          onClick={handleNext}
          disabled={!allMet || submitting}
          className="h-12 flex-[2] rounded-btn bg-brand text-base font-semibold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
        >
          {submitting
            ? "Menyimpan..."
            : allMet
              ? "Lanjut"
              : "Lengkapi berkas dulu"}
        </button>
      </div>
    </div>
  );
}
