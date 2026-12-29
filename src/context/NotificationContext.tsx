import React, { createContext, useContext, useEffect, useState } from 'react';
import { collection, query, where, limit, onSnapshot, orderBy } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from './AuthContext';
import { formatFirestoreDate } from '../services/productService';

export interface NotificationItem {
  id: string;
  type: 'FRAUD_ALERT' | 'REPORT_ALERT' | 'INFO';
  message: string;
  timestamp: string;
  link?: string;
}

interface NotificationContextType {
  notifications: NotificationItem[];
  clearNotifications: () => void;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  clearNotifications: () => {},
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [reportAlerts, setReportAlerts] = useState<NotificationItem[]>([]);
  const [scanAlerts, setScanAlerts] = useState<NotificationItem[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user || (user.role !== 'admin' && user.role !== 'manufacturer')) {
      setReportAlerts([]);
      setScanAlerts([]);
      return;
    }

    const reportsQ =
      user.role === 'admin'
        ? query(collection(db, 'reports'), where('status', '==', 'open'), limit(15))
        : query(collection(db, 'reports'), where('manufacturerId', '==', user.uid), limit(15));

    const unsubReports = onSnapshot(
      reportsQ,
      (snap) => {
        const items: NotificationItem[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.status !== 'open') return;
          items.push({
            id: `rep_${docSnap.id}`,
            type: 'REPORT_ALERT',
            message: `Counterfeit report (${data.reason.replace(/_/g, ' ')}) on ${data.productName || data.productId}${data.city ? ` in ${data.city}` : ''}`,
            timestamp: formatFirestoreDate(data.createdAt).toISOString(),
            link: user.role === 'admin' ? '/admin' : '/manufacturer/dashboard',
          });
        });
        setReportAlerts(items);
      },
      (err) => {
        console.warn('Report alert stream paused:', err.message);
      }
    );

    const scansQ =
      user.role === 'admin'
        ? query(collection(db, 'scanlogs'), orderBy('timestamp', 'desc'), limit(25))
        : query(collection(db, 'scanlogs'), where('manufacturerId', '==', user.uid), limit(25));

    const unsubScans = onSnapshot(
      scansQ,
      (snap) => {
        const items: NotificationItem[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (!data.anomalyDetected && data.verificationResult === 'authentic') return;
          const loc = data.scanLocation?.country && data.scanLocation.country !== 'Unknown'
            ? ` in ${data.scanLocation.country}`
            : '';
          items.push({
            id: `scan_${docSnap.id}`,
            type: 'FRAUD_ALERT',
            message: data.anomalyDetected
              ? `Clone anomaly on ${String(data.productId).slice(0, 12)}...${loc}`
              : `Flagged scan (${data.verificationResult}) on ${String(data.productId).slice(0, 12)}...${loc}`,
            timestamp: formatFirestoreDate(data.timestamp).toISOString(),
            link:
              data.verificationResult !== 'not_found' && data.productId
                ? `/product/${data.productId}`
                : user.role === 'admin'
                  ? '/admin'
                  : '/manufacturer/dashboard',
          });
        });
        setScanAlerts(items);
      },
      (err) => {
        if (err.message.includes('permission')) {
          handleFirestoreError(err, OperationType.LIST, 'scanlogs');
        }
      }
    );

    return () => {
      unsubReports();
      unsubScans();
    };
  }, [user]);

  const notifications = [...reportAlerts, ...scanAlerts]
    .filter((n) => !dismissedIds.has(n.id))
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 20);

  const clearNotifications = () => {
    setDismissedIds(new Set([...reportAlerts, ...scanAlerts].map((n) => n.id)));
  };

  return (
    <NotificationContext.Provider value={{ notifications, clearNotifications }}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
