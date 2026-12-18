import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import Alert from "../../../components/ui/Alert";
import { getPhysicalQuestionsRequest } from "../api";

function QuestionField({ question, value, onChange }) {
  const { key, label, type, options, unit, required } = question;

  const baseClass =
    "h-12 w-full rounded-btn border border-line px-4 text-base text-ink-900 focus:outline-none focus:ring-2 focus:ring-link focus:border-link";

  if (type === "number") {
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={key} className="text-sm font-semibold text-ink-700">
          {label}{" "}
          {unit && <span className="font-normal text-ink-500">({unit})</span>}
          {required && (
            <span className="ml-0.5 text-brand" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <input
          id={key}
          type="number"
          min="0"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={baseClass}
          placeholder={unit ? `Angka dalam ${unit}` : ""}
        />
        {key === "experience_years" && (
          <p className="text-xs text-ink-500">
            Isi 0 jika belum memiliki pengalaman kerja.
          </p>
        )}
      </div>
    );
  }

  if (type === "select") {
    return (
      <div className="flex flex-col gap-1">
        <label className="text-sm font-semibold text-ink-700">
          {label}
          {required && (
            <span className="ml-0.5 text-brand" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={[
                "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-all active:scale-95",
                value === opt
                  ? "border-link bg-link text-white"
                  : "border-line bg-surface text-ink-700 hover:border-link/40 hover:bg-link-light",
              ].join(" ")}
            >
              {value === opt && (
                <Check size={14} strokeWidth={2.5} aria-hidden="true" />
              )}
              <span>{opt}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (type === "multiselect") {
    const vals = Array.isArray(value) ? value : [];
    return (
      <div className="flex flex-col gap-1">
        <label className="text-sm font-semibold text-ink-700">
          {label}
          {required && (
            <span className="ml-0.5 text-brand" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => {
            const checked = vals.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                onClick={() =>
                  onChange(
                    checked ? vals.filter((v) => v !== opt) : [...vals, opt],
                  )
                }
                className={[
                  "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-all active:scale-95",
                  checked
                    ? "border-link bg-link text-white"
                    : "border-line bg-surface text-ink-700 hover:border-link/40 hover:bg-link-light",
                ].join(" ")}
              >
                {checked && (
                  <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                )}
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (type === "boolean") {
    return (
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-ink-700">
          {label}
          {required && (
            <span className="ml-0.5 text-brand" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <div className="flex gap-3">
          {[
            { val: true, label: "Ya" },
            { val: false, label: "Tidak" },
          ].map((opt) => (
            <button
              key={String(opt.val)}
              type="button"
              onClick={() => onChange(opt.val)}
              className={[
                "h-11 flex-1 rounded-btn text-sm font-semibold transition-all active:scale-95",
                value === opt.val
                  ? "bg-link text-white"
                  : "bg-surface text-ink-700 hover:bg-link-light",
              ].join(" ")}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // text
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={key} className="text-sm font-semibold text-ink-700">
        {label}
        {required && (
          <span className="ml-0.5 text-brand" aria-hidden="true">
            *
          </span>
        )}
        {!required && (
          <span className="ml-1 text-xs font-normal text-ink-500">
            (opsional)
          </span>
        )}
      </label>
      <input
        id={key}
        type="text"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className={baseClass}
        placeholder="Tulis jawaban..."
      />
    </div>
  );
}

/**
 * Langkah 5: Data fisik dinamis per jenis pekerjaan.
 */
export default function Step5Physical({ registration, onNext, onBack }) {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState(registration?.physical_answers ?? {});
  const [generalError, setGeneralError] = useState("");
  const [saving, setSaving] = useState(false);

  const serviceTypeId = registration?.service_type?.id;

  useEffect(() => {
    if (!serviceTypeId) return;
    getPhysicalQuestionsRequest(serviceTypeId)
      .then(setQuestions)
      .catch(() =>
        setGeneralError(
          "Gagal memuat pertanyaan. Coba kembali dan lanjut lagi.",
        ),
      )
      .finally(() => setLoading(false));
  }, [serviceTypeId]);

  const setAnswer = (key, val) => {
    setAnswers((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const experienceYears = answers.experience_years;
    const parsedExperienceYears = Number(experienceYears);
    if (
      experienceYears === undefined ||
      experienceYears === null ||
      experienceYears === "" ||
      !Number.isInteger(parsedExperienceYears) ||
      parsedExperienceYears < 0 ||
      parsedExperienceYears > 65535
    ) {
      setGeneralError(
        "Isi pengalaman kerja dalam tahun. Masukkan 0 jika belum memiliki pengalaman.",
      );
      return;
    }

    setSaving(true);
    setGeneralError("");
    try {
      await onNext({
        physical_answers: {
          ...answers,
          experience_years: parsedExperienceYears,
        },
      });
    } catch {
      setGeneralError("Gagal menyimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-5 sm:gap-6"
    >
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          Data fisik & keahlian
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Informasi khusus untuk bidang:{" "}
          <strong>{registration?.service_type?.name}</strong>
        </p>
      </div>

      {generalError && <Alert variant="error">{generalError}</Alert>}

      {loading ? (
        <div className="flex flex-col gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-btn bg-surface"
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <QuestionField
            question={
              questions.find((q) => q.key === "experience_years") ?? {
                key: "experience_years",
                label: "Pengalaman kerja",
                type: "number",
                unit: "tahun",
                required: true,
              }
            }
            value={answers.experience_years}
            onChange={(value) => setAnswer("experience_years", value)}
          />
          {questions
            .filter((q) => q.key !== "experience_years")
            .map((q) => (
              <QuestionField
                key={q.key}
                question={q}
                value={answers[q.key]}
                onChange={(v) => setAnswer(q.key, v)}
              />
            ))}
          {questions.length === 0 && (
            <p className="text-sm text-ink-500">
              Tidak ada pertanyaan keahlian tambahan untuk jenis ini.
            </p>
          )}
        </div>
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
          disabled={saving || loading}
          className="h-12 flex-[2] rounded-btn bg-brand text-base font-semibold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Lanjut"}
        </button>
      </div>
    </form>
  );
}
