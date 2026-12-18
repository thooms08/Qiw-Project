import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import QiwLogo from "../components/ui/QiwLogo";
import { useAuth } from "../features/auth/AuthContext";
import { googleExchangeRequest } from "../features/auth/api";

const ERROR_MESSAGES = {
  cancelled:
    "Masuk dengan Google dibatalkan. Kamu bisa mencoba lagi kapan saja.",
  invalid_state:
    "Sesi masuk Google tidak valid atau sudah kedaluwarsa. Silakan coba lagi.",
  unverified_email:
    "Email Google kamu belum terverifikasi. Verifikasi email di akun Google, lalu coba lagi.",
  role_not_allowed:
    "Email ini terdaftar sebagai Mitra atau Admin. Masuk dengan email dan password, bukan Google.",
  account_link_required:
    "Email ini sudah memiliki akun dengan password atau tertaut ke Google lain. Masuk menggunakan metode yang terhubung ke akun tersebut.",
  suspended:
    "Akun kamu sedang ditangguhkan. Hubungi layanan bantuan QIW untuk informasi lebih lanjut.",
  not_configured:
    "Masuk dengan Google belum diaktifkan. Gunakan email dan password.",
  failed: "Gagal masuk dengan Google. Coba lagi dalam beberapa saat.",
};

/**
 * Halaman penerima hasil login Google.
 * URL membawa kode sekali pakai (bukan token), ditukar ke backend lalu dihapus dari riwayat.
 */
export default function GoogleCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const startedRef = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const errorCode = params.get("error");
    const code = params.get("code");
    window.history.replaceState(null, "", "/auth/google/callback");

    if (errorCode) {
      setError(ERROR_MESSAGES[errorCode] ?? ERROR_MESSAGES.failed);
      return;
    }
    if (!code) {
      setError(ERROR_MESSAGES.failed);
      return;
    }

    googleExchangeRequest(code)
      .then((data) => {
        login({ ...data.user }, data.token);
        navigate("/beranda/profil", {
          replace: true,
          state: data.needs_location
            ? {
                notice:
                  "Lengkapi alamat sebelum memesan. Alamat dipakai Mitra untuk menuju lokasi kamu.",
              }
            : undefined,
        });
      })
      .catch((err) => {
        setError(err.response?.data?.message ?? ERROR_MESSAGES.failed);
      });
  }, [params, login, navigate]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-surface px-5">
      <div className="w-full max-w-sm rounded-3xl bg-canvas p-8 text-center shadow-float">
        <QiwLogo className="mx-auto h-14 w-14 shadow-sm" />

        {error ? (
          <>
            <div className="mx-auto mt-5 flex h-11 w-11 items-center justify-center rounded-full bg-brand-light text-danger">
              <AlertCircle size={22} strokeWidth={1.85} aria-hidden="true" />
            </div>
            <h1 className="mt-3 text-xl font-extrabold tracking-tight text-ink-900">
              Belum bisa masuk
            </h1>
            <p role="alert" className="mt-1.5 text-sm text-ink-500">
              {error}
            </p>
            <Link
              to="/login"
              className="mt-6 flex h-12 w-full items-center justify-center rounded-btn bg-brand text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
            >
              Kembali ke halaman masuk
            </Link>
          </>
        ) : (
          <>
            <div
              className="mx-auto mt-6 h-9 w-9 animate-spin rounded-full border-4 border-brand border-t-transparent"
              aria-label="Memproses"
            />
            <h1 className="mt-4 text-lg font-bold tracking-tight text-ink-900">
              Menyelesaikan masuk
            </h1>
            <p className="mt-1 text-sm text-ink-500">
              Tunggu sebentar, kami menyiapkan akunmu.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
