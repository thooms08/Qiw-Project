import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { useEffect, useState } from 'react';
import RequireAuth from './features/auth/RequireAuth';
import Login from './auth/Login';
import RegisterCustomer from './auth/RegisterCustomer';
import RegisterPartner from './auth/RegisterPartner';
import CustomerLayout from './customer/CustomerLayout';
import HomePage from './customer/pages/HomePage';
import CatalogPage from './customer/pages/CatalogPage';
import SearchPage from './customer/pages/SearchPage';
import ServiceDetailPage from './customer/pages/ServiceDetailPage';
import ChatPage from './customer/pages/ChatPage';
import PlaceholderPage from './customer/pages/PlaceholderPage';
import PartnerLayout from './partner/PartnerLayout';
import PartnerHomePage from './partner/pages/HomePage';
import PartnerChatPage from './partner/pages/ChatPage';
import PartnerPlaceholderPage from './partner/pages/PlaceholderPage';
import RegistrationStatusPage from './partner/pages/RegistrationStatusPage';
import { ChatRoomPanel } from './features/chat/components/ChatScreen';
import { getRegistrationRequest } from './features/register/api';
import CustomerProfilePage from './features/profile/pages/CustomerProfilePage';
import PartnerProfilePage from './features/profile/pages/PartnerProfilePage';
import OrderCheckoutPage from './features/orders/pages/OrderCheckoutPage';
import CustomerOrdersPage from './features/orders/pages/CustomerOrdersPage';
import CustomerOrderDetailPage from './features/orders/pages/CustomerOrderDetailPage';
import PartnerOrdersPage from './features/orders/pages/PartnerOrdersPage';
import PartnerOrderDetailPage from './features/orders/pages/PartnerOrderDetailPage';
import PartnerSaldoPage from './features/orders/pages/PartnerSaldoPage';
import TermsPage from './features/orders/pages/TermsPage';
import CustomerReviewsPage from './features/orders/pages/CustomerReviewsPage';
import PartnerReviewsPage from './features/orders/pages/PartnerReviewsPage';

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
          <Route path="/daftar" element={<GuestOnly><RegisterCustomer /></GuestOnly>} />
          <Route path="/daftar-mitra" element={<RegisterPartner />} />

          {/* Status pendaftaran Mitra */}
          <Route
            path="/partner/status"
            element={
              <RequireAuth requiredRole="partner">
                <RegistrationStatusPage />
              </RequireAuth>
            }
          />

          {/* Syarat & Ketentuan – publik */}
          <Route path="/syarat-ketentuan" element={<TermsPage />} />

          {/* Checkout – butuh login customer, tapi di luar CustomerLayout (fullscreen) */}
          <Route
            path="/pesan/:slug"
            element={
              <RequireAuth requiredRole="customer">
                <OrderCheckoutPage />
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
            <Route path="pesanan" element={<CustomerOrdersPage />} />
            <Route path="pesanan/:code" element={<CustomerOrderDetailPage />} />
            <Route path="ulasan" element={<CustomerReviewsPage />} />
            <Route path="profil" element={<CustomerProfilePage />} />
          </Route>

          {/* Area mitra */}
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
            <Route path="pesanan" element={<PartnerOrdersPage />} />
            <Route path="pesanan/:code" element={<PartnerOrderDetailPage />} />
            <Route path="saldo" element={<PartnerSaldoPage />} />
            <Route path="ulasan" element={<PartnerReviewsPage />} />
            <Route path="profil" element={<PartnerProfilePage />} />
          </Route>

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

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

function GuestOnly({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (user) {
    return <Navigate to={user.role === 'partner' ? '/partner' : '/'} replace />;
  }
  return children;
}
