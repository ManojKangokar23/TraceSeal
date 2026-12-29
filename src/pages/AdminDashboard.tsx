import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  getGlobalStats,
  getAllProductsAdmin,
  getAllUsersAdmin,
  getAllReportsAdmin,
  getAllScanLogsAdmin,
  updateUserAdminControls,
  updateReportStatus,
  exportToCsv,
  formatFirestoreDate,
  GlobalStats,
  ProductRecord,
  AdminUserRecord,
  CounterfeitReportRecord,
  ScanLogRecord,
} from '../services/productService';
import {
  Package,
  Scan,
  AlertTriangle,
  Loader2,
  CheckCircle,
  ExternalLink,
  ChevronRight,
  BarChart3,
  Search,
  Download,
  BadgeCheck,
  ShieldOff,
  Flag,
} from 'lucide-react';

type AdminTab = 'products' | 'brands' | 'reports' | 'scans';

const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<GlobalStats>({
    totalProducts: 0,
    authenticScans: 0,
    fakeScans: 0,
  });
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [reports, setReports] = useState<CounterfeitReportRecord[]>([]);
  const [scanLogs, setScanLogs] = useState<ScanLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [productFilter, setProductFilter] = useState<'all' | 'flagged' | 'revoked'>('all');
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [globalStats, prodList, userList, reportList, scanList] = await Promise.all([
          getGlobalStats(),
          getAllProductsAdmin(50),
          getAllUsersAdmin(100).catch(() => []),
          getAllReportsAdmin(100).catch(() => []),
          getAllScanLogsAdmin(100).catch(() => []),
        ]);
        setStats(globalStats);
        setProducts(prodList);
        setUsers(userList);
        setReports(reportList);
        setScanLogs(scanList);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load admin overview');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matches =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.manufacturerName.toLowerCase().includes(q) ||
        p.batchNumber.toLowerCase().includes(q) ||
        p.productId.toLowerCase().includes(q);
      if (!matches) return false;
      if (productFilter === 'flagged') return Boolean(p.anomalyFlagged);
      if (productFilter === 'revoked') {
        return p.sealStatus === 'revoked' || p.sealStatus === 'recalled';
      }
      return true;
    });
  }, [products, searchQuery, productFilter]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter(
      (u) =>
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const handleToggleVerifiedBrand = async (target: AdminUserRecord) => {
    setUpdatingUid(target.uid);
    try {
      const nextVerified = !target.isVerifiedBrand;
      await updateUserAdminControls(target.uid, { isVerifiedBrand: nextVerified });
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, isVerifiedBrand: nextVerified } : u))
      );
      setProducts((prev) =>
        prev.map((p) =>
          p.manufacturerId === target.uid ? { ...p, manufacturerVerified: nextVerified } : p
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update brand verification');
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleToggleSuspend = async (target: AdminUserRecord) => {
    setUpdatingUid(target.uid);
    try {
      const nextStatus = target.accountStatus === 'suspended' ? 'active' : 'suspended';
      await updateUserAdminControls(target.uid, { accountStatus: nextStatus });
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, accountStatus: nextStatus } : u))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account status');
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleReportStatus = async (
    reportId: string,
    status: 'open' | 'investigating' | 'resolved'
  ) => {
    try {
      await updateReportStatus(reportId, status);
      setReports((prev) => prev.map((r) => (r.reportId === reportId ? { ...r, status } : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update report status');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  const totalScans = stats.authenticScans + stats.fakeScans;
  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Admin Control Center
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Brand verification approvals, counterfeit reports, and platform-wide scan audits.
          </p>
        </div>
        <Link
          to="/analytics"
          className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors w-full sm:w-auto"
        >
          <BarChart3 className="h-4 w-4" /> View Analytics
        </Link>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
          {error}
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm text-slate-500 font-medium">Total Scans</span>
            <Scan className="h-4 w-4 text-slate-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">{totalScans}</p>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm text-slate-500 font-medium">Authentic</span>
            <CheckCircle className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.authenticScans}
          </p>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm text-slate-500 font-medium">Open Reports</span>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {openReportsCount}
          </p>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm text-slate-500 font-medium">Sealed Units</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.totalProducts}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full lg:w-fit mb-6 overflow-x-auto">
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setActiveTab('products');
          }}
          className={`px-4 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
            activeTab === 'products' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setActiveTab('brands');
          }}
          className={`px-4 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
            activeTab === 'brands' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Brands &amp; Users ({users.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setActiveTab('reports');
          }}
          className={`px-4 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
            activeTab === 'reports' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Reports ({reports.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setActiveTab('scans');
          }}
          className={`px-4 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
            activeTab === 'scans' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Scan Log ({scanLogs.length})
        </button>
      </div>

      {activeTab === 'products' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search product, brand, or hash..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <select
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value as 'all' | 'flagged' | 'revoked')}
                className="px-3.5 min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-700"
              >
                <option value="all">All Seals</option>
                <option value="flagged">Clone Flagged</option>
                <option value="revoked">Revoked / Recalled</option>
              </select>
            </div>
            {filteredProducts.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    `traceseal_admin_products_${Date.now()}.csv`,
                    ['Product ID', 'Name', 'Manufacturer', 'Batch', 'Status', 'Scans', 'Created'],
                    filteredProducts.map((p) => [
                      p.productId,
                      p.name,
                      p.manufacturerName,
                      p.batchNumber,
                      p.sealStatus || 'active',
                      p.scanCount,
                      formatFirestoreDate(p.createdAt).toISOString(),
                    ])
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Download className="h-4 w-4" /> Export CSV
              </button>
            )}
          </div>

          <div className="md:hidden divide-y divide-slate-100">
            {filteredProducts.map((product) => (
              <Link
                key={product.productId}
                to={`/product/${product.productId}`}
                className="flex items-center justify-between gap-3 px-5 py-4 min-h-[68px] active:bg-slate-50 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm text-slate-900 truncate">{product.name}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                    <span className="truncate max-w-[120px]">{product.manufacturerName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatFirestoreDate(product.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
              </Link>
            ))}
            {filteredProducts.length === 0 && (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                No matching products found.
              </div>
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-xs font-semibold text-slate-500 border-b border-slate-200">
                  <th className="px-6 py-3.5">Product</th>
                  <th className="px-6 py-3.5">Manufacturer</th>
                  <th className="px-6 py-3.5">Seal Status</th>
                  <th className="px-6 py-3.5 text-right">Scans</th>
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => (
                  <tr key={product.productId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-sm text-slate-900">{product.name}</div>
                      <div className="text-xs text-slate-400 font-mono">
                        {product.productId.substring(0, 16)}...
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        {product.manufacturerName}
                        {product.manufacturerVerified && (
                          <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span
                        className={`font-medium capitalize ${
                          product.sealStatus === 'revoked' || product.sealStatus === 'recalled'
                            ? 'text-red-700'
                            : product.anomalyFlagged
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {product.sealStatus === 'revoked' || product.sealStatus === 'recalled'
                          ? product.sealStatus
                          : product.anomalyFlagged
                            ? 'Flagged'
                            : 'Active'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-700 text-right tabular-nums">
                      {product.scanCount}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 tabular-nums">
                      {formatFirestoreDate(product.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/product/${product.productId}`}
                        className="text-emerald-700 hover:text-emerald-800 text-sm font-semibold inline-flex items-center gap-1"
                      >
                        Inspect <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                      No matching products found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'brands' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70">
            <div className="relative max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search users or brands..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredUsers.map((u) => (
              <div
                key={u.uid}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-slate-900">{u.name}</span>
                    {u.isVerifiedBrand && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <BadgeCheck className="h-3.5 w-3.5" /> Verified Brand
                      </span>
                    )}
                    {u.accountStatus === 'suspended' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                        <ShieldOff className="h-3.5 w-3.5" /> Suspended
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {u.email} · <span className="capitalize">{u.role}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {(u.role === 'manufacturer' || u.role === 'admin') && (
                    <button
                      type="button"
                      disabled={updatingUid === u.uid}
                      onClick={() => handleToggleVerifiedBrand(u)}
                      className={`px-3.5 min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                        u.isVerifiedBrand
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {u.isVerifiedBrand ? 'Revoke Verification' : 'Verify Brand'}
                    </button>
                  )}
                  {u.role !== 'admin' && (
                    <button
                      type="button"
                      disabled={updatingUid === u.uid}
                      onClick={() => handleToggleSuspend(u)}
                      className={`px-3.5 min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                        u.accountStatus === 'suspended'
                          ? 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
                          : 'bg-white border-red-200 text-red-700 hover:bg-red-50'
                      }`}
                    >
                      {u.accountStatus === 'suspended' ? 'Reactivate' : 'Suspend'}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {filteredUsers.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">No users found.</div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70">
            <h2 className="font-semibold text-sm text-slate-900">
              Platform Counterfeit Reports
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <div
                key={rep.reportId}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 flex-wrap">
                    <Flag className="h-4 w-4 text-red-600 shrink-0" />
                    <span>{rep.productName || rep.productId}</span>
                    <span className="text-xs font-medium text-slate-500 capitalize">
                      · {rep.reason.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Seller: <strong>{rep.storeName || 'N/A'}</strong>
                    {rep.city || rep.country ? ` (${rep.city}, ${rep.country})` : ''} · Reporter:{' '}
                    {rep.reporterName}
                  </p>
                  {rep.notes && <p className="text-xs text-slate-500">{rep.notes}</p>}
                </div>

                <select
                  value={rep.status}
                  onChange={(e) =>
                    handleReportStatus(
                      rep.reportId,
                      e.target.value as 'open' | 'investigating' | 'resolved'
                    )
                  }
                  className="px-3 min-h-[42px] text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 shrink-0"
                >
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            ))}
            {reports.length === 0 && (
              <div className="p-10 text-center text-sm text-slate-500">
                No counterfeit reports submitted yet.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'scans' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-sm text-slate-900">Global Scan Audit Log</h2>
            {scanLogs.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    `traceseal_global_scans_${Date.now()}.csv`,
                    ['Timestamp', 'Product ID', 'Result', 'City', 'Country', 'Anomaly', 'Notes'],
                    scanLogs.map((s) => [
                      formatFirestoreDate(s.timestamp).toISOString(),
                      s.productId,
                      s.verificationResult,
                      s.scanLocation?.city || '',
                      s.scanLocation?.country || '',
                      s.anomalyDetected ? 'Yes' : 'No',
                      s.anomalyReason || '',
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" /> Export Scans CSV
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {scanLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <span
                      className={
                        log.anomalyDetected || log.verificationResult !== 'authentic'
                          ? 'text-red-700'
                          : 'text-emerald-700'
                      }
                    >
                      {log.anomalyDetected
                        ? 'Clone Anomaly'
                        : log.verificationResult === 'authentic'
                          ? 'Authentic'
                          : log.verificationResult === 'not_found'
                            ? 'Unregistered'
                            : 'Flagged'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-xs text-slate-600 truncate">
                      {log.productId.slice(0, 18)}...
                    </span>
                  </div>
                  {log.anomalyReason && (
                    <p className="text-xs text-amber-800 mt-0.5">{log.anomalyReason}</p>
                  )}
                </div>
                <div className="text-xs text-slate-500 tabular-nums shrink-0">
                  {log.scanLocation?.country && log.scanLocation.country !== 'Unknown'
                    ? `${log.scanLocation.city || ''}, ${log.scanLocation.country} · `
                    : ''}
                  {formatFirestoreDate(log.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
            {scanLogs.length === 0 && (
              <div className="p-10 text-center text-sm text-slate-500">
                No scans logged yet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
