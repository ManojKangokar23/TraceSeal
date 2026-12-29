import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Web3Provider } from './context/Web3Context';
import { NotificationProvider } from './context/NotificationContext';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import BrandLogo from './components/BrandLogo';
import OfflineIndicator from './components/OfflineIndicator';
import PWAInstallButton from './components/PWAInstallButton';
import { Loader2 } from 'lucide-react';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ScannerPage from './pages/ScannerPage';
import ProductDetailPage from './pages/ProductDetailPage';
import ManufacturerDashboard from './pages/ManufacturerDashboard';
import RegisterProductPage from './pages/RegisterProductPage';
import AdminDashboard from './pages/AdminDashboard';
import AnalyticsDashboard from './pages/AnalyticsDashboard';

const ProtectedRoute: React.FC<{ children: React.ReactNode; role?: 'manufacturer' | 'admin' }> = ({
  children,
  role,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  if (role && user.role !== role && user.role !== 'admin') return <Navigate to="/" />;

  return <>{children}</>;
};

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NotificationProvider>
          <Web3Provider>
            <Router>
              <div className="min-h-screen flex flex-col bg-slate-50 font-sans text-slate-900 pb-20 md:pb-0">
                <Navbar />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/scan" element={<ScannerPage />} />
                    <Route path="/verify" element={<ScannerPage />} />
                    <Route path="/product/:id" element={<ProductDetailPage />} />

                    {/* Manufacturer Routes */}
                    <Route
                      path="/manufacturer/dashboard"
                      element={
                        <ProtectedRoute role="manufacturer">
                          <ManufacturerDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/manufacturer/register-product"
                      element={
                        <ProtectedRoute role="manufacturer">
                          <RegisterProductPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Admin Routes */}
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute role="admin">
                          <AdminDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/analytics"
                      element={
                        <ProtectedRoute role="admin">
                          <AnalyticsDashboard />
                        </ProtectedRoute>
                      }
                    />
                  </Routes>
                </main>
                <footer className="bg-white border-t border-slate-200 py-8">
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <BrandLogo size="sm" />
                    <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-slate-500">
                      <PWAInstallButton variant="compact" />
                      <Link to="/scan" className="hover:text-slate-900 py-2">
                        Verify Seal
                      </Link>
                      <Link to="/register" className="hover:text-slate-900 py-2">
                        Manufacturer Portal
                      </Link>
                      <span>© {new Date().getFullYear()} TraceSeal</span>
                    </div>
                  </div>
                </footer>
                <OfflineIndicator />
                <MobileBottomNav />
              </div>
            </Router>
          </Web3Provider>
        </NotificationProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
