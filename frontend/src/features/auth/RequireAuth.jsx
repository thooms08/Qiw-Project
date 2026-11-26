import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

/**
 * Guard route — redirect ke /login jika belum login.
 * requiredRole: 'customer' | 'partner' | undefined (bebas role)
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
    const fallback = user.role === 'partner' ? '/partner' : '/';
    return <Navigate to={fallback} replace />;
  }

  return children;
}

function PageSkeleton() {
  return (
    <div className="flex flex-col min-h-dvh bg-canvas animate-pulse" aria-busy="true" aria-label="Memuat halaman">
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
