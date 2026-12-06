import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import RequireAuth from './features/auth/RequireAuth';
import Login from './auth/Login';
import CustomerApp from './customer/App';
import PartnerApp from './partner/App';
import CustomerProfilePage from './features/profile/pages/CustomerProfilePage';
import PartnerProfilePage from './features/profile/pages/PartnerProfilePage';

/**
 * RootRedirect — pengguna yang sudah login tapi buka "/" akan diarahkan
 * ke halaman yang sesuai rolenya.
 */
function RootRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'partner') return <Navigate to="/partner" replace />;
  return null; // tetap di "/" yang dirender CustomerApp
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Halaman publik */}
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />

          {/* Beranda customer */}
          <Route
            path="/"
            element={
              <RequireAuth requiredRole="customer">
                <CustomerApp />
              </RequireAuth>
            }
          />

          {/* Profil customer */}
          <Route
            path="/profil"
            element={
              <RequireAuth requiredRole="customer">
                <CustomerProfilePage />
              </RequireAuth>
            }
          />

          {/* Beranda partner */}
          <Route
            path="/partner"
            element={
              <RequireAuth requiredRole="partner">
                <PartnerApp />
              </RequireAuth>
            }
          />

          {/* Profil partner */}
          <Route
            path="/partner/profil"
            element={
              <RequireAuth requiredRole="partner">
                <PartnerProfilePage />
              </RequireAuth>
            }
          />

          {/* Route lain yang belum ada → redirect ke home sesuai role */}
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

/**
 * GuestOnly — redirect pengguna yang sudah login ke beranda mereka.
 */
function GuestOnly({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (user) {
    return <Navigate to={user.role === 'partner' ? '/partner' : '/'} replace />;
  }
  return children;
}
