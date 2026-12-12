import { Suspense, lazy, useEffect, useRef } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { GrainOverlay } from './components/UI';
import PageTransitionOverlay, { runTransition } from './components/PageTransitionOverlay';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import GuestRoute from './components/GuestRoute';
// Sign in and Join load together (not lazily) so switching between them can
// animate straight across without a loading flash in the middle.
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import { CartProvider } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ProductsProvider } from './context/ProductsContext';
import { WishlistProvider } from './context/WishlistContext';
import { ZevonAIProvider } from './context/ZevonAIContext';
import { useLenis, scrollToTop, ScrollTrigger } from './hooks/animationHooks';
import Home from './pages/Home';

// Every route except the landing page is split into its own chunk, so the
// first visit only downloads what the home page needs.
const Collection = lazy(() => import('./pages/Collection'));
const ProductDetails = lazy(() => import('./pages/ProductDetails'));
const CartPage = lazy(() => import('./pages/CartPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrderHistoryPage = lazy(() => import('./pages/OrderHistoryPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const CertificatePage = lazy(() => import('./pages/CertificatePage'));
const CertificatesPage = lazy(() => import('./pages/CertificatesPage'));
const MoodShopPage = lazy(() => import('./pages/MoodShopPage'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const StyleDNAPage = lazy(() => import('./pages/StyleDNAPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const LimitedEditionPage = lazy(() => import('./pages/LimitedEditionPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
import ZevonAI from './components/ZevonAI';
import { syncAppManifest } from './pwa';
import { titleFor } from './utils/pageTitle';
import InstallNudge from './components/InstallApp/InstallNudge';
import InstallSheetHost from './components/InstallApp/InstallSheetHost';

function RouteChangeHandler() {
  const location = useLocation();
  const isFirstRun = useRef(true);

  useEffect(() => {
    const title = titleFor(location.pathname, location.search);
    if (title) document.title = title;
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (isFirstRun.current) {
      // Skip the shutter on initial load — nothing to transition from yet.
      isFirstRun.current = false;
      return;
    }

    runTransition(() => {
      scrollToTop();
      // Let the new route's DOM settle before ScrollTrigger recalculates
      // pin/scrub distances against it.
      requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  }, [location.pathname]);

  return null;
}

export default function App() {
  useLenis();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    syncAppManifest(location.pathname);
  }, [location.pathname]);

  return (
    <ThemeProvider>
      <AuthProvider>
        <ProductsProvider>
          <WishlistProvider>
            <CartProvider>
              <ZevonAIProvider>
                <GrainOverlay />
                <PageTransitionOverlay />
                {!isAdminRoute && <Navbar />}
                <RouteChangeHandler />

                <main>
                  <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/collection" element={<Collection />} />
                    <Route path="/limited-edition" element={<LimitedEditionPage />} />
                    <Route path="/mood" element={<MoodShopPage />} />
                    <Route path="/certificate/:id" element={<CertificatePage />} />
                    <Route path="/product/:slug" element={<ProductDetails />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route
                      path="/checkout"
                      element={
                        <ProtectedRoute>
                          <CheckoutPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/login"
                      element={
                        <GuestRoute>
                          <LoginPage />
                        </GuestRoute>
                      }
                    />
                    <Route
                      path="/signup"
                      element={
                        <GuestRoute>
                          <SignupPage />
                        </GuestRoute>
                      }
                    />
                    <Route
                      path="/forgot-password"
                      element={
                        <GuestRoute>
                          <ForgotPasswordPage />
                        </GuestRoute>
                      }
                    />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/privacy" element={<LegalPage kind="privacy" />} />
                    <Route path="/terms" element={<LegalPage kind="terms" />} />
                    <Route
                      path="/account/orders"
                      element={
                        <ProtectedRoute>
                          <OrderHistoryPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/account/certificates"
                      element={
                        <ProtectedRoute>
                          <CertificatesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/account/wishlist"
                      element={
                        <ProtectedRoute>
                          <WishlistPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/account/style-dna"
                      element={
                        <ProtectedRoute>
                          <StyleDNAPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <AdminRoute>
                          <AdminPage />
                        </AdminRoute>
                      }
                    />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                  </Suspense>
                </main>

                {!isAdminRoute && <Footer />}
                {!isAdminRoute && <ZevonAI />}
                {!isAdminRoute && <InstallNudge />}
                <InstallSheetHost />
              </ZevonAIProvider>
            </CartProvider>
          </WishlistProvider>
        </ProductsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
