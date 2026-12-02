import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import RequireAuth from './features/auth/RequireAuth';
import Login from './auth/Login';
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
import { ChatRoomPanel } from './features/chat/components/ChatScreen';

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

          {/* Area mitra */}
          <Route
            path="/partner"
            element={
              <RequireAuth requiredRole="partner">
                <PartnerLayout />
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
