import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import RequireAuth from './features/auth/RequireAuth';
import Login from './auth/Login';
import PartnerApp from './partner/App';
import CustomerLayout from './customer/CustomerLayout';
import HomePage from './customer/pages/HomePage';
import CatalogPage from './customer/pages/CatalogPage';
import SearchPage from './customer/pages/SearchPage';
import ServiceDetailPage from './customer/pages/ServiceDetailPage';
import PlaceholderPage from './customer/pages/PlaceholderPage';
import ProfilPage from './customer/pages/ProfilPage';

/**
 * RootRedirect — pengguna yang sudah login tapi buka "/" akan diarahkan
 * ke halaman yang sesuai rolenya.
 */
function RootRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'partner') return <Navigate to="/partner" replace />;
  return <Navigate to="/" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Halaman publik */}
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />

          {/* Area customer: beranda, katalog, cari, detail */}
          <Route
            path="/"
            element={
              <RequireAuth requiredRole="customer">
                <CustomerLayout />
              </RequireAuth>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="katalog" element={<CatalogPage />} />
            <Route path="katalog/:slug" element={<ServiceDetailPage />} />
            <Route path="cari" element={<SearchPage />} />
            <Route path="pesanan" element={<PlaceholderPage />} />
            <Route path="chat" element={<PlaceholderPage />} />
            <Route path="profil" element={<ProfilPage />} />
          </Route>

          {/* Beranda partner */}
          <Route
            path="/partner"
            element={
              <RequireAuth requiredRole="partner">
                <PartnerApp />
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
