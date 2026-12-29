import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PrintableQRSheet from '../components/PrintableQRSheet';
import {
  getManufacturerProducts,
  getManufacturerScanLogs,
  getReportsForManufacturer,
  updateReportStatus,
  exportToCsv,
  formatFirestoreDate,
  ProductRecord,
  ScanLogRecord,
  CounterfeitReportRecord,
} from '../services/productService';
import {
  Package,
  CheckCircle,
  Scan,
  Plus,
  ExternalLink,
  Loader2,
  ChevronRight,
  Search,
  Download,
  Printer,
  AlertTriangle,
  Flag,
  BadgeCheck,
} from 'lucide-react';

type DashboardTab = 'products' | 'scans' | 'reports';
type ProductFilter = 'all' | 'active' | 'flagged' | 'revoked' | 'claimed';

const ManufacturerDashboard: React.FC = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [scanLogs, setScanLogs] = useState<ScanLogRecord[]>([]);
  const [reports, setReports] = useState<CounterfeitReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState<DashboardTab>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductFilter>('all');
  const [showPrintSheet, setShowPrintSheet] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!user?.uid) return;
      try {
        const [prodData, scanData, reportData] = await Promise.all([
          getManufacturerProducts(user.uid),
          getManufacturerScanLogs(user.uid, 80).catch(() => []),
          getReportsForManufacturer(user.uid).catch(() => []),
        ]);
        setProducts(prodData);
        setScanLogs(scanData);
        setReports(reportData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user?.uid]);

  const stats = useMemo(() => {
    const totalScans = products.reduce((acc, p) => acc + (p.scanCount || 0), 0);
    const activeSeals = products.filter(
      (p) => p.isAuthentic && p.sealStatus !== 'revoked' && p.sealStatus !== 'recalled'
    ).length;
    const flagged = products.filter(
      (p) => p.anomalyFlagged || p.sealStatus === 'revoked' || p.sealStatus === 'recalled'
    ).length;
    return { total: products.length, verified: activeSeals, scans: totalScans, flagged };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.batchNumber.toLowerCase().includes(q) ||
        p.productId.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (statusFilter === 'active') {
        return p.sealStatus !== 'revoked' && p.sealStatus !== 'recalled' && !p.anomalyFlagged;
      }
      if (statusFilter === 'flagged') {
        return Boolean(p.anomalyFlagged);
      }
      if (statusFilter === 'revoked') {
        return p.sealStatus === 'revoked' || p.sealStatus === 'recalled';
      }
      if (statusFilter === 'claimed') {
        return Boolean(p.claimedBy);
      }
      return true;
    });
  }, [products, searchQuery, statusFilter]);

  const handleExportProducts = () => {
    exportToCsv(
      `traceseal_products_${Date.now()}.csv`,
      ['Product ID', 'Name', 'Batch', 'Status', 'Scans', 'Anomaly', 'Claimed By', 'Created'],
      filteredProducts.map((p) => [
        p.productId,
        p.name,
        p.batchNumber,
        p.sealStatus || 'active',
        p.scanCount,
        p.anomalyFlagged ? p.anomalyReason || 'Flagged' : 'Clean',
        p.claimedByName || '',
        formatFirestoreDate(p.createdAt).toISOString(),
      ])
    );
  };

  const handleExportScans = () => {
    exportToCsv(
      `traceseal_scan_audit_${Date.now()}.csv`,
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
    );
  };

  const handleReportStatusChange = async (
    reportId: string,
    status: 'open' | 'investigating' | 'resolved'
  ) => {
    try {
      await updateReportStatus(reportId, status);
      setReports((prev) => prev.map((r) => (r.reportId === reportId ? { ...r, status } : r)));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Manufacturer Dashboard
            </h1>
            {user?.isVerifiedBrand && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <BadgeCheck className="h-4 w-4 text-emerald-600" />
                Verified Brand
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Manage sealed batches, print QR sticker sheets, and monitor buyer scans &amp; reports.
          </p>
        </div>
        <Link
          to="/manufacturer/register-product"
          className="bg-emerald-600 text-white px-5 min-h-[48px] rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" /> Register New Product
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
            <span className="text-xs sm:text-sm text-slate-500 font-medium">Registered</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">{stats.total}</p>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm text-slate-500 font-medium">Active Seals</span>
            <CheckCircle className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.verified}
          </p>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm text-slate-500 font-medium">Total Scans</span>
            <Scan className="h-4 w-4 text-slate-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">{stats.scans}</p>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm text-slate-500 font-medium">Anomalies / Reports</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.flagged + reports.filter((r) => r.status === 'open').length}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-fit mb-6 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`flex-1 sm:flex-initial px-4 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
            activeTab === 'products'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Sealed Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('scans')}
          className={`flex-1 sm:flex-initial px-4 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
            activeTab === 'scans'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Scan Audit Log ({scanLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`flex-1 sm:flex-initial px-4 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
            activeTab === 'reports'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Reports ({reports.length})
        </button>
      </div>

      {activeTab === 'products' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search product, batch, or seal ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ProductFilter)}
                className="px-3.5 min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-700"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active &amp; Clean</option>
                <option value="flagged">Clone Flagged</option>
                <option value="revoked">Revoked / Recalled</option>
                <option value="claimed">Owner Claimed</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              {filteredProducts.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowPrintSheet(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-100"
                  >
                    <Printer className="h-4 w-4" /> Print QR Sheet
                  </button>
                  <button
                    type="button"
                    onClick={handleExportProducts}
                    className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-100"
                  >
                    <Download className="h-4 w-4" /> Export CSV
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Mobile Tap-List View */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredProducts.map((product) => (
              <Link
                key={product.productId}
                to={`/product/${product.productId}`}
                className="flex items-center justify-between gap-3 px-5 py-4 min-h-[68px] active:bg-slate-50 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm text-slate-900 truncate">{product.name}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                    <span className="font-mono truncate max-w-[110px]">{product.batchNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{product.scanCount} scans</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-medium ${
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
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
              </Link>
            ))}
            {filteredProducts.length === 0 && (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-500 mb-4">
                  {products.length === 0
                    ? 'No products registered yet.'
                    : 'No products match the current search or filter.'}
                </p>
                {products.length === 0 && (
                  <Link
                    to="/manufacturer/register-product"
                    className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] bg-slate-900 text-white text-xs font-semibold rounded-xl"
                  >
                    <Plus className="h-3.5 w-3.5" /> Register First Product
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-xs font-semibold text-slate-500 border-b border-slate-200">
                  <th className="px-6 py-3.5">Product</th>
                  <th className="px-6 py-3.5">Batch</th>
                  <th className="px-6 py-3.5">Seal Status</th>
                  <th className="px-6 py-3.5 text-right">Scans</th>
                  <th className="px-6 py-3.5">Created</th>
                  <th className="px-6 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => (
                  <tr key={product.productId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-sm text-slate-900">{product.name}</div>
                      <div className="text-xs text-slate-400 font-mono truncate max-w-[180px]">
                        {product.productId}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 font-mono">{product.batchNumber}</td>
                    <td className="px-6 py-4 text-sm">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium capitalize ${
                          product.sealStatus === 'revoked' || product.sealStatus === 'recalled'
                            ? 'text-red-700'
                            : product.anomalyFlagged
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {product.anomalyFlagged ||
                        product.sealStatus === 'revoked' ||
                        product.sealStatus === 'recalled' ? (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle className="h-3.5 w-3.5" />
                        )}
                        {product.sealStatus === 'revoked' || product.sealStatus === 'recalled'
                          ? product.sealStatus
                          : product.anomalyFlagged
                            ? 'Clone Flagged'
                            : product.claimedBy
                              ? 'Owner Claimed'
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
                        className="text-emerald-700 hover:text-emerald-800 font-semibold text-sm inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        Manage <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                      {products.length === 0
                        ? 'No products registered yet.'
                        : 'No products match the current search or filter.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'scans' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-sm text-slate-900">Recent Verification Scans</h2>
            {scanLogs.length > 0 && (
              <button
                type="button"
                onClick={handleExportScans}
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
                          ? 'Authentic Scan'
                          : 'Flagged Scan'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <Link
                      to={`/product/${log.productId}`}
                      className="font-mono text-xs text-slate-600 hover:underline truncate"
                    >
                      {log.productId.slice(0, 16)}...
                    </Link>
                  </div>
                  {log.anomalyReason && (
                    <p className="text-xs text-amber-800 mt-0.5">{log.anomalyReason}</p>
                  )}
                </div>
                <div className="text-xs text-slate-500 tabular-nums shrink-0">
                  {log.scanLocation?.city && log.scanLocation.city !== 'Unknown'
                    ? `${log.scanLocation.city}, ${log.scanLocation.country} · `
                    : log.scanLocation?.country && log.scanLocation.country !== 'Unknown'
                      ? `${log.scanLocation.country} · `
                      : ''}
                  {formatFirestoreDate(log.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
            {scanLogs.length === 0 && (
              <div className="px-5 py-12 text-center text-sm text-slate-500">
                No customer scans recorded yet.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70">
            <h2 className="font-semibold text-sm text-slate-900">
              Buyer Counterfeit &amp; Tamper Reports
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
                    {rep.city || rep.country ? ` (${rep.city}, ${rep.country})` : ''}
                  </p>
                  {rep.notes && <p className="text-xs text-slate-500">{rep.notes}</p>}
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {formatFirestoreDate(rep.createdAt).toLocaleString()}
                  </p>
                </div>

                <select
                  value={rep.status}
                  onChange={(e) =>
                    handleReportStatusChange(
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
              <div className="px-5 py-12 text-center text-sm text-slate-500">
                No counterfeit reports submitted for your products.
              </div>
            )}
          </div>
        </div>
      )}

      {showPrintSheet && (
        <PrintableQRSheet
          products={filteredProducts.slice(0, 24)}
          onClose={() => setShowPrintSheet(false)}
        />
      )}
    </div>
  );
};

export default ManufacturerDashboard;
