import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { useEffect, useState } from 'react';
import RequireAuth from './features/auth/RequireAuth';
import Login from './auth/Login';
import RegisterPartner from './auth/RegisterPartner';
import CustomerLayout from './customer/CustomerLayout';
import HomePage from './customer/pages/HomePage';
import CatalogPage from './customer/pages/CatalogPage';
import SearchPage from './customer/pages/SearchPage';
import ServiceDetailPage from './customer/pages/ServiceDetailPage';
import ChatPage from './customer/pages/ChatPage';
import PlaceholderPage from './customer/pages/PlaceholderPage';
import ProfilPage from './customer/pages/ProfilPage';
import PartnerLayout from './partner/PartnerLayout';
import PartnerHomePage from './partner/pages/HomePage';
import PartnerChatPage from './partner/pages/ChatPage';
import PartnerProfilPage from './partner/pages/ProfilPage';
import PartnerPlaceholderPage from './partner/pages/PlaceholderPage';
import RegistrationStatusPage from './partner/pages/RegistrationStatusPage';
import { ChatRoomPanel } from './features/chat/components/ChatScreen';
import { getRegistrationRequest } from './features/register/api';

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
          <Route path="/daftar-mitra" element={<RegisterPartner />} />

          {/* Halaman status pendaftaran Mitra (sebelum approved) */}
          <Route
            path="/partner/status"
            element={
              <RequireAuth requiredRole="partner">
                <RegistrationStatusPage />
              </RequireAuth>
            }
          />

          {/* Area customer */}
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
            <Route path="chat" element={<ChatPage />}>
              <Route path=":uuid" element={<ChatRoomPanel basePath="/chat" />} />
            </Route>
            <Route path="pesanan" element={<PlaceholderPage />} />
            <Route path="profil" element={<ProfilPage />} />
          </Route>

          {/* Area mitra: hanya mitra berstatus approved */}
          <Route
            path="/partner"
            element={
              <RequireAuth requiredRole="partner">
                <PartnerApprovedGuard />
              </RequireAuth>
            }
          >
            <Route index element={<PartnerHomePage />} />
            <Route path="chat" element={<PartnerChatPage />}>
              <Route path=":uuid" element={<ChatRoomPanel basePath="/partner/chat" />} />
            </Route>
            <Route path="pesanan" element={<PartnerPlaceholderPage />} />
            <Route path="profil" element={<PartnerProfilPage />} />
          </Route>

          {/* Route lain → redirect ke home sesuai role */}
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

/**
 * Guard: mitra yang belum approved diarahkan ke halaman status.
 * Dicek lewat API saat mount agar selalu sinkron dengan backend.
 */
/**
 * Guard: mitra yang belum approved diarahkan ke halaman status.
 */
function PartnerApprovedGuard() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getRegistrationRequest()
      .then((reg) => {
        if (reg.status !== 'approved') {
          navigate('/partner/status', { replace: true });
        } else {
          setReady(true);
        }
      })
      .catch(() => setReady(true));
  }, [navigate]);

  if (!ready) return null;
  return <PartnerLayout />;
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
