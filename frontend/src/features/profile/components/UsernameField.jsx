import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle, Loader2, XCircle } from "lucide-react";
import { checkUsernameRequest } from "../api";

export default function UsernameField({
  value,
  onChange,
  currentUsername,
  maxChanges,
  changesUsed,
}) {
  const [status, setStatus] = useState("idle"); // idle | checking | available | taken | invalid
  const [msg, setMsg] = useState("");
  const abortRef = useRef(null);
  const timerRef = useRef(null);

  const changesLeft = Math.max(0, maxChanges - changesUsed);
  const isLocked = changesLeft <= 0;

  useEffect(() => {
    const trimmed = value?.trim() ?? "";

    if (!trimmed || trimmed === currentUsername) {
      setStatus("idle");
      setMsg("");
      return;
    }

    if (!/^[a-z0-9][a-z0-9._]*[a-z0-9]$|^[a-z0-9]$/.test(trimmed)) {
      setStatus("invalid");
      setMsg(
        "Hanya huruf kecil, angka, titik, atau garis bawah. Tidak diawali/diakhiri pemisah.",
      );
      return;
    }
    if (trimmed.length < 3 || trimmed.length > 30) {
      setStatus("invalid");
      setMsg("Panjang username 3-30 karakter.");
      return;
    }

    clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus("checking");
      try {
        const { available, reason } = await checkUsernameRequest(
          trimmed,
          controller.signal,
        );
        if (reason === "username_reserved") {
          setStatus("taken");
          setMsg("Username ini tidak tersedia.");
        } else if (available) {
          setStatus("available");
          setMsg("Username tersedia.");
        } else {
          setStatus("taken");
          setMsg("Username sudah dipakai orang lain.");
        }
      } catch (err) {
        if (err.name !== "CanceledError" && err.code !== "ERR_CANCELED") {
          setStatus("idle");
          setMsg("");
        }
      }
    }, 500);

    return () => clearTimeout(timerRef.current);
  }, [value, currentUsername]);

  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-semibold text-ink-700">
        Username
        {!isLocked && (
          <span className="ml-1 text-xs font-normal text-ink-500">
            (sisa {changesLeft} kali perubahan)
          </span>
        )}
      </label>

      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-ink-500 select-none">
          @
        </span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          disabled={isLocked}
          placeholder="username_kamu"
          aria-label="Username"
          className={[
            "h-12 w-full rounded-btn border pl-8 pr-10 text-base text-ink-900 transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-link",
            isLocked
              ? "cursor-not-allowed bg-surface text-ink-500 border-line"
              : status === "taken" || status === "invalid"
                ? "border-danger bg-canvas"
                : "border-line bg-canvas focus:border-link",
          ].join(" ")}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2">
          {status === "checking" && (
            <Loader2
              size={16}
              className="animate-spin text-ink-500"
              aria-hidden="true"
            />
          )}
          {status === "available" && (
            <CheckCircle
              size={16}
              className="text-success"
              aria-hidden="true"
            />
          )}
          {(status === "taken" || status === "invalid") && (
            <XCircle size={16} className="text-danger" aria-hidden="true" />
          )}
        </span>
      </div>

      {msg && (
        <p
          className={`text-sm ${status === "available" ? "text-success" : "text-danger"}`}
        >
          {msg}
        </p>
      )}
      {isLocked && (
        <p className="text-sm text-ink-500">
          Username sudah diubah {changesUsed} kali dan tidak dapat diubah lagi.
          Hubungi bantuan bila perlu.
        </p>
      )}
    </div>
  );
}
