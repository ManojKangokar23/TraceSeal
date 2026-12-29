import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { registerProductBatch, ProductRecord } from '../services/productService';
import PrintableQRSheet from '../components/PrintableQRSheet';
import {
  Package,
  Calendar,
  Globe,
  Tag,
  Loader2,
  CheckCircle,
  Download,
  QrCode,
  AlertCircle,
  Printer,
  Layers,
  ShieldAlert,
} from 'lucide-react';

const RegisterProductPage: React.FC = () => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: '',
    batchNumber: '',
    manufacturedDate: '',
    expiryDate: '',
    originCountry: '',
    price: '',
    maxAllowedScans: '25',
  });
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [createdBatch, setCreatedBatch] = useState<ProductRecord[] | null>(null);
  const [showPrintSheet, setShowPrintSheet] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const products = await registerProductBatch(formData, quantity, user);
      setCreatedBatch(products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register product');
    } finally {
      setLoading(false);
    }
  };

  const downloadQR = (item: ProductRecord) => {
    const link = document.createElement('a');
    link.href = item.qrCodeData;
    link.download = `TraceSeal_QR_${item.name}_${item.batchNumber}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (createdBatch && createdBatch.length > 0) {
    const primary = createdBatch[0];
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-emerald-50 border border-emerald-200 mb-5">
            <CheckCircle className="h-8 w-8 text-emerald-600" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-2">
            {createdBatch.length === 1
              ? 'Product Seal Registered'
              : `${createdBatch.length} Serialized Seals Registered`}
          </h1>
          <p className="text-sm text-slate-500 mb-7">
            Your cryptographic provenance records are active in the TraceSeal ledger.
          </p>

          {createdBatch.length === 1 ? (
            <div className="bg-slate-50 border border-slate-200 p-6 sm:p-7 rounded-2xl mb-7 flex flex-col items-center">
              <img
                src={primary.qrCodeData}
                alt="TraceSeal QR Code"
                className="w-48 h-48 mb-4 rounded-xl bg-white p-2 border border-slate-200"
              />
              <p className="text-xs font-mono text-slate-500 break-all mb-4 max-w-sm">
                {primary.productId}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => downloadQR(primary)}
                  className="inline-flex items-center gap-2 text-emerald-700 text-sm font-semibold hover:text-emerald-800 min-h-[44px] px-3"
                >
                  <Download className="h-4 w-4" /> Download PNG
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintSheet(true)}
                  className="inline-flex items-center gap-2 text-slate-800 text-sm font-semibold hover:text-slate-900 min-h-[44px] px-3"
                >
                  <Printer className="h-4 w-4" /> Print Label
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 p-5 sm:p-6 rounded-2xl mb-7">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-80 overflow-y-auto mb-5">
                {createdBatch.map((item) => (
                  <div
                    key={item.productId}
                    className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col items-center"
                  >
                    <img
                      src={item.qrCodeData}
                      alt={item.batchNumber}
                      className="w-24 h-24 mb-2"
                    />
                    <p className="text-xs font-mono font-semibold text-slate-800 truncate w-full">
                      {item.batchNumber}
                    </p>
                    <button
                      type="button"
                      onClick={() => downloadQR(item)}
                      className="text-[11px] text-emerald-700 font-semibold mt-1 hover:underline"
                    >
                      Save PNG
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowPrintSheet(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-900 text-white px-6 min-h-[46px] rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors"
              >
                <Printer className="h-4 w-4" />
                Open Printable QR Label Sheet
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate('/manufacturer/dashboard')}
              className="flex-1 bg-slate-100 text-slate-800 min-h-[48px] rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors"
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedBatch(null);
                setQuantity(1);
                setFormData({
                  name: '',
                  description: '',
                  category: '',
                  batchNumber: '',
                  manufacturedDate: '',
                  expiryDate: '',
                  originCountry: '',
                  price: '',
                  maxAllowedScans: '25',
                });
              }}
              className="flex-1 bg-emerald-600 text-white min-h-[48px] rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors"
            >
              Register Another
            </button>
          </div>
        </div>

        {showPrintSheet && (
          <PrintableQRSheet
            products={createdBatch}
            onClose={() => setShowPrintSheet(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      <div className="mb-8">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
          Register New Product Seal
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Register a single unit or generate a serialized batch of up to 25 printable QR seals.
        </p>
      </div>

      {user?.accountStatus === 'suspended' && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
          <span>Your manufacturer account is currently suspended and cannot register new seals.</span>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Product Name</label>
            <div className="relative">
              <Package className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                required
                className="w-full pl-10 pr-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none"
                placeholder="e.g. Chronos Ceramic Dive Watch"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
            <textarea
              className="w-full p-3.5 text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none min-h-[96px]"
              placeholder="Detailed product description, serial specs, or authenticity notes..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Category</label>
            <div className="relative">
              <Tag className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                className="w-full pl-10 pr-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none"
                placeholder="e.g. Luxury Goods"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Batch Prefix / Number
            </label>
            <div className="relative">
              <QrCode className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                required
                className="w-full pl-10 pr-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none font-mono"
                placeholder="BATCH-2026-001"
                value={formData.batchNumber}
                onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Batch Quantity (1–25 Serialized Units)
            </label>
            <div className="relative">
              <Layers className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="number"
                min={1}
                max={25}
                required
                className="w-full pl-10 pr-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none tabular-nums"
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(1, Math.min(25, Number(e.target.value) || 1)))
                }
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Anti-Clone Scan Threshold (Per Unit)
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              required
              className="w-full px-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none tabular-nums"
              value={formData.maxAllowedScans}
              onChange={(e) => setFormData({ ...formData, maxAllowedScans: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Manufactured Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="date"
                required
                className="w-full pl-10 pr-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none"
                value={formData.manufacturedDate}
                onChange={(e) => setFormData({ ...formData, manufacturedDate: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Expiry Date (Optional)
            </label>
            <div className="relative">
              <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="date"
                className="w-full pl-10 pr-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none"
                value={formData.expiryDate}
                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Origin Country</label>
            <div className="relative">
              <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                className="w-full pl-10 pr-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none"
                placeholder="e.g. Switzerland"
                value={formData.originCountry}
                onChange={(e) => setFormData({ ...formData, originCountry: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Price ($)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              className="w-full px-4 min-h-[46px] text-base sm:text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-600 outline-none tabular-nums"
              placeholder="0.00"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
            />
          </div>
        </div>

        <div className="bg-slate-50 px-5 sm:px-8 py-5 border-t border-slate-200">
          <button
            type="submit"
            disabled={loading || user?.accountStatus === 'suspended'}
            className="w-full bg-emerald-600 text-white min-h-[48px] rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating {quantity > 1 ? `${quantity} Seals` : 'Seal'} &amp; Saving...
              </>
            ) : quantity > 1 ? (
              `Register ${quantity} Serialized Product Seals`
            ) : (
              'Register Product Seal'
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RegisterProductPage;
