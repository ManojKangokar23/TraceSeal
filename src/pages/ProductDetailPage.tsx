import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Timeline from '../components/Timeline';
import PrintableQRSheet from '../components/PrintableQRSheet';
import {
  ShieldCheck,
  Globe,
  Calendar,
  CheckCircle,
  ExternalLink,
  Loader2,
  QrCode,
  Download,
  History,
  Plus,
  AlertTriangle,
  BadgeCheck,
  Award,
  Printer,
  ShieldOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getProductWithHistory,
  addSupplyChainStage,
  updateProductSealStatus,
  formatFirestoreDate,
  ProductRecord,
  SupplyChainStep,
} from '../services/productService';

const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [blockchainData, setBlockchainData] = useState<{ isRegistered: boolean } | null>(null);
  const [history, setHistory] = useState<SupplyChainStep[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateData, setUpdateData] = useState<{
    stage: 'warehouse' | 'shipped' | 'retailer' | 'sold';
    location: string;
    notes: string;
  }>({ stage: 'warehouse', location: '', notes: '' });

  // Seal lifecycle controls
  const [showSealModal, setShowSealModal] = useState(false);
  const [targetSealStatus, setTargetSealStatus] = useState<'active' | 'revoked' | 'recalled'>('recalled');
  const [recallReason, setRecallReason] = useState('');
  const [savingSeal, setSavingSeal] = useState(false);
  const [showPrintSheet, setShowPrintSheet] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      if (!id) return;
      try {
        const res = await getProductWithHistory(id);
        setProduct(res.product);
        setHistory(res.history);
        setBlockchainData(res.blockchainData);
        if (res.product) {
          setRecallReason(res.product.recallReason || '');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !user) return;
    setUpdating(true);
    setUpdateError('');
    try {
      const added = await addSupplyChainStage(
        id,
        updateData.stage,
        updateData.location,
        updateData.notes,
        user.name
      );
      setHistory((prev) => [...prev, added]);
      setUpdateData({ stage: 'warehouse', location: '', notes: '' });
      setShowUpdateForm(false);
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Failed to update stage');
    } finally {
      setUpdating(false);
    }
  };

  const handleSealUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSavingSeal(true);
    try {
      await updateProductSealStatus(product.productId, targetSealStatus, recallReason, targetSealStatus === 'active');
      setProduct({
        ...product,
        sealStatus: targetSealStatus,
        recallReason: recallReason.trim(),
        anomalyFlagged: targetSealStatus === 'active' ? false : product.anomalyFlagged,
        anomalyReason: targetSealStatus === 'active' ? '' : product.anomalyReason,
      });
      setShowSealModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSavingSeal(false);
    }
  };

  const handleClearAnomaly = async () => {
    if (!product) return;
    setSavingSeal(true);
    try {
      await updateProductSealStatus(
        product.productId,
        product.sealStatus || 'active',
        product.recallReason || '',
        true
      );
      setProduct({
        ...product,
        anomalyFlagged: false,
        anomalyReason: '',
      });
    } finally {
      setSavingSeal(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Product Not Found</h1>
        <Link to="/" className="text-emerald-700 font-semibold mt-4 inline-block hover:underline">
          Back to Home
        </Link>
      </div>
    );
  }

  const canManage =
    user && (user.role === 'admin' || (user.role === 'manufacturer' && product.manufacturerId === user.uid));
  const isRevokedOrRecalled = product.sealStatus === 'revoked' || product.sealStatus === 'recalled';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Anomaly or Recall Banner */}
      {(isRevokedOrRecalled || product.anomalyFlagged) && (
        <div
          className={`mb-6 p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isRevokedOrRecalled
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-bold">
                {isRevokedOrRecalled
                  ? `Seal ${product.sealStatus === 'recalled' ? 'Recalled' : 'Revoked'}`
                  : 'Clone Anomaly Flagged'}
              </p>
              <p className="text-xs mt-0.5 opacity-90">
                {isRevokedOrRecalled
                  ? product.recallReason || 'This seal has been deactivated and fails customer verification.'
                  : product.anomalyReason || 'Unusual scan frequency or location shift detected.'}
              </p>
            </div>
          </div>
          {canManage && product.anomalyFlagged && !isRevokedOrRecalled && (
            <button
              type="button"
              onClick={handleClearAnomaly}
              disabled={savingSeal}
              className="px-4 min-h-[40px] rounded-xl bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100 shrink-0"
            >
              Clear Anomaly Flag
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6 sm:gap-8">
        {/* Left Column */}
        <div className="lg:w-2/3 space-y-6 sm:space-y-8">
          <div className="bg-white p-5 sm:p-8 rounded-2xl border border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6 sm:mb-7 pb-5 sm:pb-6 border-b border-slate-100">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">{product.name}</h1>
                <p className="text-slate-400 font-mono text-xs mt-1 break-all">{product.productId}</p>
              </div>
              <span
                className={`text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                  isRevokedOrRecalled
                    ? 'text-red-700'
                    : blockchainData?.isRegistered || product.isAuthentic
                      ? 'text-emerald-700'
                      : 'text-red-700'
                }`}
              >
                {isRevokedOrRecalled ? (
                  <ShieldOff className="h-4 w-4" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                {isRevokedOrRecalled
                  ? `Seal ${product.sealStatus}`
                  : blockchainData?.isRegistered
                    ? 'On-Chain Verified'
                    : 'Ledger Verified'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-5">
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Description</p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {product.description || 'No description provided.'}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">Category</p>
                    <p className="text-sm font-semibold text-slate-900">{product.category || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">Batch Number</p>
                    <p className="text-sm font-mono font-semibold text-slate-900">
                      {product.batchNumber}
                    </p>
                  </div>
                </div>
              </div>
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">Manufactured</p>
                    <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5 tabular-nums">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      {formatFirestoreDate(product.manufacturedDate).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">Origin</p>
                    <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      <Globe className="h-4 w-4 text-slate-400" />
                      {product.originCountry || 'N/A'}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Manufacturer</p>
                  <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                    <span>{product.manufacturerName}</span>
                    {product.manufacturerVerified && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <BadgeCheck className="h-4 w-4 text-emerald-600" />
                        Verified Brand
                      </span>
                    )}
                  </p>
                </div>
                {product.claimedBy && (
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">Registered Owner</p>
                    <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-emerald-600" />
                      {product.claimedByName || 'Verified Buyer'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Supply Chain Timeline */}
          <div className="bg-white p-5 sm:p-8 rounded-2xl border border-slate-200">
            <div className="flex justify-between items-center gap-3 mb-6 sm:mb-8">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                <History className="h-5 w-5 text-emerald-600 shrink-0" />
                Supply Chain History
              </h2>
              {canManage && (
                <button
                  onClick={() => setShowUpdateForm(!showUpdateForm)}
                  className="text-emerald-700 font-semibold text-sm inline-flex items-center gap-1 min-h-[44px] px-2 hover:underline shrink-0"
                >
                  <Plus className="h-4 w-4" /> Update Stage
                </button>
              )}
            </div>

            {showUpdateForm && (
              <form
                onSubmit={handleUpdateSubmit}
                className="mb-8 p-5 sm:p-6 bg-slate-50 rounded-xl border border-slate-200"
              >
                {updateError && (
                  <p className="mb-3 text-xs text-red-600 font-medium">{updateError}</p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Stage</label>
                    <select
                      className="w-full px-3 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white"
                      value={updateData.stage}
                      onChange={(e) =>
                        setUpdateData({
                          ...updateData,
                          stage: e.target.value as 'warehouse' | 'shipped' | 'retailer' | 'sold',
                        })
                      }
                    >
                      <option value="warehouse">Warehouse</option>
                      <option value="shipped">Shipped</option>
                      <option value="retailer">Retailer</option>
                      <option value="sold">Sold</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Location</label>
                    <input
                      type="text"
                      required
                      className="w-full px-3.5 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white"
                      placeholder="City, Country"
                      value={updateData.location}
                      onChange={(e) => setUpdateData({ ...updateData, location: e.target.value })}
                    />
                  </div>
                </div>
                <div className="mb-4">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
                  <input
                    type="text"
                    className="w-full px-3.5 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white"
                    placeholder="Checkpoint notes..."
                    value={updateData.notes}
                    onChange={(e) => setUpdateData({ ...updateData, notes: e.target.value })}
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={updating}
                    className="bg-emerald-600 text-white px-5 min-h-[44px] rounded-lg font-semibold text-sm hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {updating ? 'Saving...' : 'Save Checkpoint'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUpdateForm(false)}
                    className="text-slate-600 px-4 min-h-[44px] font-semibold text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <Timeline steps={history} />
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:w-1/3 space-y-6">
          <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 text-center">
            <h3 className="text-base font-bold text-slate-900 mb-5 flex items-center justify-center gap-2">
              <QrCode className="h-5 w-5 text-emerald-600" />
              Product QR Seal
            </h3>
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl inline-block mb-4">
              <img src={product.qrCodeData} alt="TraceSeal QR Code" className="w-44 h-44 rounded" />
            </div>
            <p className="text-xs text-slate-500 mb-5">
              Scan this seal to verify product origin and view custody history.
            </p>
            <div className="space-y-2.5">
              <button
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = product.qrCodeData;
                  link.download = `TraceSeal_QR_${product.name}.png`;
                  link.click();
                }}
                className="w-full flex items-center justify-center gap-2 bg-slate-100 text-slate-800 min-h-[46px] rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors"
              >
                <Download className="h-4 w-4" /> Download QR
              </button>
              <button
                type="button"
                onClick={() => setShowPrintSheet(true)}
                className="w-full flex items-center justify-center gap-2 border border-slate-200 bg-white text-slate-800 min-h-[46px] rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                <Printer className="h-4 w-4" /> Print Label
              </button>
            </div>
          </div>

          {/* Manufacturer / Admin Seal Lifecycle Controls */}
          {canManage && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
                <ShieldOff className="h-5 w-5 text-slate-600" />
                Seal Lifecycle Control
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Revoke or recall compromised seals immediately so buyer scans trigger an alert.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {isRevokedOrRecalled ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTargetSealStatus('active');
                      setShowSealModal(true);
                    }}
                    className="col-span-2 bg-emerald-600 text-white min-h-[44px] rounded-xl text-sm font-semibold hover:bg-emerald-700"
                  >
                    Reactivate Seal
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetSealStatus('recalled');
                        setShowSealModal(true);
                      }}
                      className="bg-amber-50 border border-amber-200 text-amber-800 min-h-[44px] rounded-xl text-xs font-semibold hover:bg-amber-100"
                    >
                      Recall Batch
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetSealStatus('revoked');
                        setShowSealModal(true);
                      }}
                      className="bg-red-50 border border-red-200 text-red-700 min-h-[44px] rounded-xl text-xs font-semibold hover:bg-red-100"
                    >
                      Revoke Seal
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="bg-slate-900 text-white p-6 sm:p-7 rounded-2xl">
            <h3 className="text-base font-bold mb-5 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              Provenance Proof
            </h3>
            <div className="space-y-4">
              {product.blockchainTxHash && (
                <div>
                  <p className="text-xs text-slate-400 font-medium mb-1">Transaction Hash</p>
                  <p className="text-xs font-mono break-all text-slate-200">
                    {product.blockchainTxHash}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-400 font-medium mb-1">Seal Status</p>
                <p className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5 capitalize">
                  <CheckCircle className="h-4 w-4" />{' '}
                  {isRevokedOrRecalled ? product.sealStatus : product.blockchainStatus}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400 font-medium mb-1">Total Scans</p>
                <p className="text-sm font-semibold tabular-nums">
                  {product.scanCount} / {product.maxAllowedScans || 25} threshold
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400 font-medium mb-1">Registered On</p>
                <p className="text-sm font-semibold tabular-nums">
                  {formatFirestoreDate(product.createdAt).toLocaleString()}
                </p>
              </div>
              {product.blockchainTxHash && (
                <a
                  href={`https://etherscan.io/tx/${product.blockchainTxHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full flex items-center justify-center gap-2 border border-slate-700 min-h-[44px] rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors"
                >
                  View on Explorer <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Seal Status Update Modal */}
      {showSealModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-slate-900 mb-2 capitalize">
              Confirm Seal {targetSealStatus}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {targetSealStatus === 'active'
                ? 'Restoring this seal will mark it authentic for future customer scans.'
                : 'Buyers scanning this QR code will immediately see a counterfeit/recall warning.'}
            </p>
            <form onSubmit={handleSealUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Reason / Notice for Buyers
                </label>
                <textarea
                  className="w-full p-3.5 text-base sm:text-sm rounded-xl border border-slate-200 min-h-[84px]"
                  placeholder={
                    targetSealStatus === 'active'
                      ? 'Optional note...'
                      : 'e.g. Compromised batch seal or safety recall'
                  }
                  value={recallReason}
                  onChange={(e) => setRecallReason(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingSeal}
                  className={`flex-1 min-h-[46px] rounded-xl text-sm font-semibold text-white transition-colors ${
                    targetSealStatus === 'active'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {savingSeal ? 'Updating...' : `Set ${targetSealStatus}`}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSealModal(false)}
                  className="px-4 min-h-[46px] rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPrintSheet && (
        <PrintableQRSheet products={[product]} onClose={() => setShowPrintSheet(false)} />
      )}
    </div>
  );
};

export default ProductDetailPage;
