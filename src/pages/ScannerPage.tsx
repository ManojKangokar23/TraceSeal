import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import QRScanner from '../components/QRScanner';
import Timeline from '../components/Timeline';
import { useAuth } from '../context/AuthContext';
import {
  verifyProductScan,
  claimProductOwnership,
  submitCounterfeitReport,
  formatFirestoreDate,
  ProductRecord,
  SupplyChainStep,
  ReportReason,
} from '../services/productService';
import {
  ShieldCheck,
  AlertTriangle,
  Search,
  Loader2,
  Package,
  Globe,
  Calendar,
  CheckCircle,
  ExternalLink,
  Flag,
  BadgeCheck,
  Award,
  WifiOff,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';

interface ScanResult {
  authentic: boolean;
  verificationResult: 'authentic' | 'fake' | 'not_found';
  product: ProductRecord | null;
  history: SupplyChainStep[];
  blockchainData: { isRegistered: boolean } | null;
  anomalyDetected?: boolean;
  anomalyReason?: string;
  fromOfflineCache?: boolean;
}

const ScannerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [scanning, setScanning] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState('');
  const [manualId, setManualId] = useState('');
  const [detectedLocation, setDetectedLocation] = useState<{ city: string; country: string }>({
    city: 'Unknown',
    country: 'Unknown',
  });

  // Ownership claim state
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState('');

  // Counterfeit report modal/drawer state
  const [showReportForm, setShowReportForm] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportData, setReportData] = useState<{
    reason: ReportReason;
    storeName: string;
    city: string;
    country: string;
    notes: string;
  }>({
    reason: 'unregistered_qr',
    storeName: '',
    city: '',
    country: '',
    notes: '',
  });

  const verifyProduct = useCallback(
    async (rawId: string) => {
      if (!rawId.trim()) return;
      setScanning(false);
      setLoading(true);
      setError('');
      setClaimMessage('');
      setReportSubmitted(false);
      setShowReportForm(false);

      try {
        let location = { city: 'Unknown', country: 'Unknown' };
        if (typeof navigator === 'undefined' || navigator.onLine) {
          try {
            const geoRes = await axios.get('https://ipapi.co/json/', { timeout: 2500 });
            location = {
              city: geoRes.data.city || 'Unknown',
              country: geoRes.data.country_name || 'Unknown',
            };
            setDetectedLocation(location);
          } catch {
            // Geo lookup optional
          }
        }

        const scanRes = await verifyProductScan(
          rawId,
          location,
          navigator.userAgent,
          user?.uid || null
        );
        setResult(scanRes);

        setReportData({
          reason:
            scanRes.verificationResult === 'not_found'
              ? 'unregistered_qr'
              : scanRes.anomalyDetected
                ? 'suspected_clone'
                : scanRes.product?.sealStatus === 'recalled'
                  ? 'recalled_sale'
                  : 'tampered_seal',
          storeName: '',
          city: location.city !== 'Unknown' ? location.city : '',
          country: location.country !== 'Unknown' ? location.country : '',
          notes: '',
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Verification failed');
      } finally {
        setLoading(false);
      }
    },
    [user?.uid]
  );

  useEffect(() => {
    const queryId = searchParams.get('id');
    if (queryId) {
      setManualId(queryId);
      verifyProduct(queryId);
    }
  }, [searchParams, verifyProduct]);

  const handleScanSuccess = useCallback(
    (decodedText: string) => {
      setManualId(decodedText);
      verifyProduct(decodedText);
    },
    [verifyProduct]
  );

  const handleScanFailure = useCallback(() => {
    // Ignore frame-by-frame QR read misses
  }, []);

  const handleClaimOwnership = async () => {
    if (!result?.product || !user) return;
    setClaiming(true);
    setClaimMessage('');
    try {
      await claimProductOwnership(result.product.productId, user);
      setResult((prev) =>
        prev && prev.product
          ? {
              ...prev,
              product: {
                ...prev.product,
                claimedBy: user.uid,
                claimedByName: user.name,
                claimedAt: new Date(),
              },
            }
          : prev
      );
      setClaimMessage('Ownership & warranty registered to your account.');
    } catch (err) {
      setClaimMessage(
        err instanceof Error ? err.message : 'Could not claim ownership. Please try again.'
      );
    } finally {
      setClaiming(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReport(true);
    setReportError('');
    try {
      let cleanId = manualId.trim();
      if (cleanId.includes('?id=')) {
        cleanId = cleanId.split('?id=')[1].split('&')[0].trim();
      }
      await submitCounterfeitReport({
        productId: result?.product?.productId || cleanId || 'UNKNOWN',
        productName: result?.product?.name || 'Unregistered Product',
        manufacturerId: result?.product?.manufacturerId || null,
        reason: reportData.reason,
        storeName: reportData.storeName,
        city: reportData.city || detectedLocation.city,
        country: reportData.country || detectedLocation.country,
        notes: reportData.notes,
        user,
      });
      setReportSubmitted(true);
      setShowReportForm(false);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const isRevokedOrRecalled =
    result?.product?.sealStatus === 'revoked' || result?.product?.sealStatus === 'recalled';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      <div className="text-center mb-8 sm:mb-10">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
          Verify Product Seal
        </h1>
        <p className="text-slate-500 mt-1.5 text-sm">
          Scan a TraceSeal QR code, upload a seal image, or enter a product hash to inspect provenance.
        </p>
      </div>

      <div className="flex flex-col items-center">
        {scanning ? (
          <div className="w-full max-w-md">
            <QRScanner onScanSuccess={handleScanSuccess} onScanFailure={handleScanFailure} />
            <div className="mt-7 sm:mt-8">
              <div className="relative">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs font-medium">
                  <span className="px-3 bg-slate-50 text-slate-500">Or enter Product ID manually</span>
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyProduct(manualId);
                }}
                className="mt-5 flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  className="flex-1 px-4 min-h-[48px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-emerald-600 outline-none font-mono"
                  placeholder="Enter Product ID / SHA-256 hash"
                  value={manualId}
                  onChange={(e) => setManualId(e.target.value)}
                />
                <button
                  type="submit"
                  aria-label="Verify product ID"
                  className="bg-emerald-600 text-white px-5 min-h-[48px] rounded-xl font-semibold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 text-sm whitespace-nowrap shrink-0"
                >
                  <Search className="h-4 w-4" />
                  Verify
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="w-full">
            {loading ? (
              <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
                <Loader2 className="h-10 w-10 animate-spin text-emerald-600 mx-auto mb-3" />
                <p className="text-slate-600 text-sm font-medium">Checking cryptographic seal...</p>
              </div>
            ) : result ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Offline Cache Banner */}
                {result.fromOfflineCache && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-center gap-2.5">
                    <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      Showing offline cached verification record. Live scan count &amp; ownership updates will sync once reconnected.
                    </span>
                  </div>
                )}

                {/* Main Result Banner */}
                <div
                  className={`p-6 sm:p-7 rounded-2xl border ${
                    result.authentic && !result.anomalyDetected
                      ? 'bg-emerald-50/80 border-emerald-200'
                      : result.authentic && result.anomalyDetected
                        ? 'bg-amber-50/90 border-amber-300'
                        : 'bg-red-50/80 border-red-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-4">
                      <div
                        className={`h-14 w-14 rounded-xl flex items-center justify-center shrink-0 ${
                          result.authentic && !result.anomalyDetected
                            ? 'bg-emerald-600'
                            : result.authentic && result.anomalyDetected
                              ? 'bg-amber-600'
                              : 'bg-red-600'
                        }`}
                      >
                        {result.authentic && !result.anomalyDetected ? (
                          <ShieldCheck className="h-8 w-8 text-white" />
                        ) : (
                          <AlertTriangle className="h-8 w-8 text-white" />
                        )}
                      </div>
                      <div>
                        <h2
                          className={`text-xl sm:text-2xl font-bold ${
                            result.authentic && !result.anomalyDetected
                              ? 'text-emerald-950'
                              : result.authentic && result.anomalyDetected
                                ? 'text-amber-950'
                                : 'text-red-950'
                          }`}
                        >
                          {isRevokedOrRecalled
                            ? result.product?.sealStatus === 'recalled'
                              ? 'Product Recalled'
                              : 'Seal Revoked'
                            : result.authentic
                              ? result.anomalyDetected
                                ? 'Authentic Seal — Clone Warning'
                                : 'Authentic Product'
                              : result.verificationResult === 'not_found'
                                ? 'Unregistered Seal'
                                : 'Counterfeit Alert'}
                        </h2>
                        <p
                          className={`text-sm mt-0.5 ${
                            result.authentic && !result.anomalyDetected
                              ? 'text-emerald-800'
                              : result.authentic && result.anomalyDetected
                                ? 'text-amber-900'
                                : 'text-red-800'
                          }`}
                        >
                          {isRevokedOrRecalled
                            ? result.product?.recallReason ||
                              'This product seal has been deactivated by the manufacturer or administrator.'
                            : result.authentic && result.anomalyDetected
                              ? result.anomalyReason ||
                                'Unusual scan pattern detected on this QR code. Verify physical packaging carefully.'
                              : result.authentic
                                ? 'Verified against the TraceSeal provenance ledger.'
                                : 'This identifier does not match an authentic manufacturer seal.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowReportForm(true)}
                        className="px-4 min-h-[44px] bg-white border border-slate-200 rounded-xl text-sm font-semibold text-red-700 hover:bg-red-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Flag className="h-4 w-4" />
                        Report Fake
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResult(null);
                          setScanning(true);
                        }}
                        className="px-5 min-h-[44px] bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                      >
                        Scan Another
                      </button>
                    </div>
                  </div>
                </div>

                {reportSubmitted && (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2.5">
                    <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0" />
                    <span>
                      Counterfeit report submitted. The brand and TraceSeal compliance team have been alerted.
                    </span>
                  </div>
                )}

                {result.product && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                      <div className="bg-white p-5 sm:p-7 rounded-2xl border border-slate-200">
                        <h3 className="text-lg font-bold text-slate-900 mb-5 flex items-center gap-2">
                          <Package className="h-5 w-5 text-emerald-600" />
                          Product Specifications
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                          <div>
                            <p className="text-xs font-medium text-slate-400">Product Name</p>
                            <p className="text-base font-bold text-slate-900 mt-0.5">
                              {result.product.name}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-400">Manufacturer</p>
                            <p className="text-base font-bold text-slate-900 mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span>{result.product.manufacturerName}</span>
                              {result.product.manufacturerVerified && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                  <BadgeCheck className="h-4 w-4 text-emerald-600" />
                                  Verified Brand
                                </span>
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-400">Batch Number</p>
                            <p className="text-sm font-mono font-medium text-slate-700 mt-0.5">
                              {result.product.batchNumber}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-400">Origin</p>
                            <p className="text-sm font-medium text-slate-700 mt-0.5 flex items-center gap-1.5">
                              <Globe className="h-3.5 w-3.5 text-slate-400" />
                              {result.product.originCountry || 'Not specified'}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-400">Manufactured Date</p>
                            <p className="text-sm font-medium text-slate-700 mt-0.5 flex items-center gap-1.5 tabular-nums">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {formatFirestoreDate(result.product.manufacturedDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-400">Verification Scans</p>
                            <p className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                              {result.product.scanCount}
                              {result.product.lastScanCountry &&
                              result.product.lastScanCountry !== 'Unknown'
                                ? ` · Last in ${result.product.lastScanCountry}`
                                : ''}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white p-5 sm:p-7 rounded-2xl border border-slate-200">
                        <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
                          <CheckCircle className="h-5 w-5 text-emerald-600" />
                          Supply Chain Journey
                        </h3>
                        <Timeline steps={result.history || []} />
                      </div>
                    </div>

                    <div className="space-y-6">
                      {/* Ownership / Warranty Claim Card */}
                      {result.authentic && !isRevokedOrRecalled && (
                        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
                          <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
                            <Award className="h-5 w-5 text-emerald-600" />
                            Ownership &amp; Warranty
                          </h3>
                          {result.product.claimedBy ? (
                            <div className="text-sm text-slate-600 space-y-1">
                              <p className="font-semibold text-slate-900">
                                Registered to {result.product.claimedByName || 'Verified Buyer'}
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                Claimed on{' '}
                                {formatFirestoreDate(result.product.claimedAt).toLocaleDateString()}
                              </p>
                              <p className="text-xs text-amber-700 pt-1">
                                If you are purchasing this unit as brand-new retail stock, verify seller provenance.
                              </p>
                            </div>
                          ) : user ? (
                            <div>
                              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                                Bind this sealed product to your TraceSeal account to lock digital ownership and prevent duplicate claims.
                              </p>
                              <button
                                type="button"
                                onClick={handleClaimOwnership}
                                disabled={claiming || result.fromOfflineCache}
                                className="w-full bg-emerald-600 text-white min-h-[44px] rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-60"
                              >
                                {claiming ? 'Claiming...' : 'Claim Ownership'}
                              </button>
                            </div>
                          ) : (
                            <div>
                              <p className="text-xs text-slate-500 mb-3">
                                Sign in to claim first-owner warranty protection for this item.
                              </p>
                              <Link
                                to="/login"
                                className="w-full inline-flex items-center justify-center bg-slate-900 text-white min-h-[44px] rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors"
                              >
                                Sign In to Claim
                              </Link>
                            </div>
                          )}
                          {claimMessage && (
                            <p className="mt-3 text-xs font-medium text-emerald-700">
                              {claimMessage}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="bg-slate-900 text-white p-6 sm:p-7 rounded-2xl">
                        <h3 className="text-base font-bold mb-5 flex items-center gap-2">
                          <ShieldCheck className="h-5 w-5 text-emerald-400" />
                          Cryptographic Proof
                        </h3>
                        <div className="space-y-4">
                          <div>
                            <p className="text-xs text-slate-400 font-medium">Product Seal Hash</p>
                            <p className="text-xs font-mono break-all text-slate-200 mt-1">
                              {result.product.productId}
                            </p>
                          </div>
                          {result.product.blockchainTxHash && (
                            <div>
                              <p className="text-xs text-slate-400 font-medium">Transaction Hash</p>
                              <p className="text-xs font-mono break-all text-emerald-300 mt-1">
                                {result.product.blockchainTxHash}
                              </p>
                            </div>
                          )}
                          <div>
                            <p className="text-xs text-slate-400 font-medium">Ledger Status</p>
                            <p className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5 mt-1 capitalize">
                              <CheckCircle className="h-4 w-4" />
                              {result.product.blockchainStatus === 'confirmed'
                                ? 'On-Chain Confirmed'
                                : 'Firestore Ledger Verified'}
                            </p>
                          </div>
                          {result.product.blockchainTxHash && (
                            <a
                              href={`https://etherscan.io/tx/${result.product.blockchainTxHash}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors pt-1"
                            >
                              View on Explorer <ExternalLink className="h-3 w-3 ml-1" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 px-6">
                <AlertTriangle className="h-10 w-10 text-red-500 mx-auto mb-3" />
                <h2 className="text-xl font-bold text-slate-900">Verification Error</h2>
                <p className="text-sm text-slate-500 mt-1.5">
                  {error || 'Could not verify product. Please try again.'}
                </p>
                <button
                  onClick={() => setScanning(true)}
                  className="mt-6 px-6 min-h-[44px] bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors"
                >
                  Try Again
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Report Counterfeit Modal */}
      {showReportForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <Flag className="h-5 w-5 text-red-600" />
                Report Suspicious or Fake Product
              </h3>
              <button
                type="button"
                onClick={() => setShowReportForm(false)}
                aria-label="Close report form"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {reportError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {reportError}
              </div>
            )}

            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Issue Type</label>
                <select
                  className="w-full px-3 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 bg-white"
                  value={reportData.reason}
                  onChange={(e) =>
                    setReportData({ ...reportData, reason: e.target.value as ReportReason })
                  }
                >
                  <option value="unregistered_qr">Unregistered / Invalid QR Seal</option>
                  <option value="suspected_clone">Suspected Cloned QR Code</option>
                  <option value="tampered_seal">Tampered / Broken Physical Seal</option>
                  <option value="suspicious_seller">Unauthorized / Suspicious Seller</option>
                  <option value="recalled_sale">Recalled Product Still Sold</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Store or Marketplace Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. City Mart / Online Marketplace Seller"
                  className="w-full px-3.5 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200"
                  value={reportData.storeName}
                  onChange={(e) => setReportData({ ...reportData, storeName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                  <input
                    type="text"
                    placeholder="City"
                    className="w-full px-3.5 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200"
                    value={reportData.city}
                    onChange={(e) => setReportData({ ...reportData, city: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Country</label>
                  <input
                    type="text"
                    placeholder="Country"
                    className="w-full px-3.5 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200"
                    value={reportData.country}
                    onChange={(e) => setReportData({ ...reportData, country: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Additional Details
                </label>
                <textarea
                  placeholder="Describe packaging mismatch, missing hologram, or seller link..."
                  className="w-full p-3.5 text-base sm:text-sm rounded-xl border border-slate-200 min-h-[88px]"
                  value={reportData.notes}
                  onChange={(e) => setReportData({ ...reportData, notes: e.target.value })}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="flex-1 bg-red-600 text-white min-h-[48px] rounded-xl text-sm font-semibold hover:bg-red-700 transition-colors disabled:opacity-60"
                >
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportForm(false)}
                  className="px-4 min-h-[48px] rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScannerPage;
