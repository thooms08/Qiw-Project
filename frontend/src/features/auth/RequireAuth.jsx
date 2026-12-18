import { Link, Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "./AuthContext";

/**
 * Guard route -redirect ke /login jika belum login.
 * requiredRole: 'customer' | 'partner' | 'admin' | undefined (bebas role)
 */
export default function RequireAuth({ children, requiredRole }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <PageSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    if (requiredRole === "admin") {
      const homePath = user.role === "partner" ? "/partner" : "/beranda";
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-surface px-4 text-center">
          <div className="w-full max-w-sm rounded-2xl bg-canvas p-7 shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-danger">
              <ShieldAlert size={24} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-xl font-extrabold tracking-tight text-ink-900">
              Akses ditolak
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-500">
              Halaman ini hanya dapat diakses oleh Admin internal QIW.
            </p>
            <Link
              to={homePath}
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-btn bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      );
    }

    const fallback =
      user.role === "admin"
        ? "/admin"
        : user.role === "partner"
          ? "/partner"
          : "/beranda";
    return <Navigate to={fallback} replace />;
  }

  return children;
}

function PageSkeleton() {
  return (
    <div
      className="flex flex-col min-h-dvh bg-canvas animate-pulse"
      aria-busy="true"
      aria-label="Memuat halaman"
    >
      <div className="h-14 bg-surface border-b border-line" />
      <div className="flex-1 px-4 pt-6 max-w-screen-sm mx-auto w-full flex flex-col gap-4">
        <div className="h-6 w-1/2 rounded bg-surface" />
        <div className="h-4 w-3/4 rounded bg-surface" />
        <div className="mt-4 flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-btn bg-surface" />
          ))}
        </div>
      </div>
    </div>
  );
}
