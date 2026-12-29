import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import BrandLogo from './BrandLogo';
import PWAInstallButton from './PWAInstallButton';
import { LogOut, Bell, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { notifications, clearNotifications } = useNotifications();
  const [showNotifications, setShowNotifications] = useState(false);
  const location = useLocation();

  const isActive = (path: string) =>
    location.pathname === path
      ? 'text-slate-900 font-semibold border-b-2 border-emerald-600 pb-0.5'
      : 'text-slate-600 hover:text-slate-900 font-medium';

  return (
    <header className="bg-white/95 backdrop-blur border-b border-slate-200 md:sticky md:top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Brand Wordmark + Custom Logo */}
        <Link
          to="/"
          className="whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
        >
          <BrandLogo size="sm" />
        </Link>

        {/* Zone 2: Concise single-line desktop navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm">
          <Link to="/scan" className={`whitespace-nowrap shrink-0 transition-colors ${isActive('/scan')}`}>
            Verify Product
          </Link>
          {user && (user.role === 'manufacturer' || user.role === 'admin') && (
            <>
              <Link
                to="/manufacturer/dashboard"
                className={`whitespace-nowrap shrink-0 transition-colors ${isActive('/manufacturer/dashboard')}`}
              >
                Products
              </Link>
              <Link
                to="/manufacturer/register-product"
                className={`whitespace-nowrap shrink-0 transition-colors ${isActive('/manufacturer/register-product')}`}
              >
                Register Seal
              </Link>
            </>
          )}
          {user && user.role === 'admin' && (
            <>
              <Link to="/admin" className={`whitespace-nowrap shrink-0 transition-colors ${isActive('/admin')}`}>
                Admin
              </Link>
              <Link to="/analytics" className={`whitespace-nowrap shrink-0 transition-colors ${isActive('/analytics')}`}>
                Analytics
              </Link>
            </>
          )}
        </nav>

        {/* Zone 3: Primary Action / User Controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden sm:block">
            <PWAInstallButton variant="compact" />
          </div>

          {user ? (
            <>
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  aria-label="Notifications"
                  className="text-slate-600 hover:text-slate-900 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors relative"
                >
                  <Bell className="h-5 w-5" />
                  {notifications.length > 0 && (
                    <span className="absolute top-2 right-2 bg-red-600 text-white text-[10px] font-bold px-1.5 rounded-full tabular-nums">
                      {notifications.length}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {showNotifications && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.15 }}
                      className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                        <h3 className="font-semibold text-sm text-slate-900">Alerts</h3>
                        <button
                          onClick={clearNotifications}
                          className="text-xs text-emerald-700 hover:text-emerald-800 font-medium min-h-[32px] px-2"
                        >
                          Clear all
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length > 0 ? (
                          notifications.map((n) => (
                            <Link
                              key={n.id}
                              to={n.link || '#'}
                              onClick={() => setShowNotifications(false)}
                              className="block p-3.5 hover:bg-slate-50 transition-colors"
                            >
                              <div className="flex items-start gap-3">
                                <div
                                  className={`p-1.5 rounded-lg shrink-0 ${
                                    n.type === 'FRAUD_ALERT' || n.type === 'REPORT_ALERT'
                                      ? 'bg-red-50 text-red-600'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {n.type === 'FRAUD_ALERT' || n.type === 'REPORT_ALERT' ? (
                                    <AlertTriangle size={15} />
                                  ) : (
                                    <Bell size={15} />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-900">{n.message}</p>
                                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                                    {new Date(n.timestamp).toLocaleTimeString()}
                                  </p>
                                </div>
                              </div>
                            </Link>
                          ))
                        ) : (
                          <div className="p-6 text-center text-slate-500 text-sm">
                            No active alerts
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-slate-200">
                <div className="text-right max-w-[110px] sm:max-w-[150px]">
                  <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-tight truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-slate-500 capitalize">
                    {user.role}
                    {user.isVerifiedBrand ? ' · Verified' : ''}
                  </p>
                </div>
                <button
                  onClick={logout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="text-slate-600 hover:text-red-600 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-red-50 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <Link
                to="/login"
                className="text-slate-700 hover:text-slate-900 px-3 min-h-[44px] inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="bg-slate-900 text-white px-4 min-h-[44px] inline-flex items-center rounded-lg text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
