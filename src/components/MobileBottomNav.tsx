import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Home, QrCode, Package, PlusCircle, ShieldAlert, BarChart3, LogIn } from 'lucide-react';

const MobileBottomNav: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();

  const isActive = (path: string) =>
    path === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(path);

  const items: { to: string; label: string; icon: React.ReactNode; match: string }[] = [
    {
      to: '/',
      label: 'Home',
      icon: <Home className="h-5 w-5" />,
      match: '/',
    },
    {
      to: '/scan',
      label: 'Scan QR',
      icon: <QrCode className="h-5 w-5" />,
      match: '/scan',
    },
  ];

  if (user && (user.role === 'manufacturer' || user.role === 'admin')) {
    items.push({
      to: '/manufacturer/dashboard',
      label: 'Products',
      icon: <Package className="h-5 w-5" />,
      match: '/manufacturer/dashboard',
    });
    items.push({
      to: '/manufacturer/register-product',
      label: 'New Seal',
      icon: <PlusCircle className="h-5 w-5" />,
      match: '/manufacturer/register-product',
    });
  }

  if (user && user.role === 'admin') {
    items.splice(2, 2,
      {
        to: '/admin',
        label: 'Admin',
        icon: <ShieldAlert className="h-5 w-5" />,
        match: '/admin',
      },
      {
        to: '/analytics',
        label: 'Analytics',
        icon: <BarChart3 className="h-5 w-5" />,
        match: '/analytics',
      }
    );
  }

  if (!user) {
    items.push({
      to: '/login',
      label: 'Sign In',
      icon: <LogIn className="h-5 w-5" />,
      match: '/login',
    });
  }

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
    >
      <div
        className="grid items-center h-16"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const active = isActive(item.match);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                active ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.icon}
              <span className={`text-[11px] leading-tight truncate max-w-full ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
