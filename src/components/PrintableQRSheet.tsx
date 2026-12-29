import React, { useState } from 'react';
import { Printer, Download, X, Loader2 } from 'lucide-react';
import { ProductRecord } from '../services/productService';

interface PrintableQRSheetProps {
  products: ProductRecord[];
  onClose: () => void;
}

const PrintableQRSheet: React.FC<PrintableQRSheetProps> = ({ products, onClose }) => {
  const [downloading, setDownloading] = useState(false);

  const handleDownloadSheetPng = async () => {
    if (products.length === 0) return;
    setDownloading(true);
    try {
      const cols = 3;
      const cardW = 360;
      const cardH = 420;
      const pad = 28;
      const rows = Math.ceil(products.length / cols);
      const canvas = document.createElement('canvas');
      canvas.width = cols * cardW + (cols + 1) * pad;
      canvas.height = rows * cardH + (rows + 1) * pad + 72;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(`TraceSeal Provenance Label Sheet (${products.length} units)`, pad, 46);

      const loadImage = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });

      for (let i = 0; i < products.length; i++) {
        const p = products[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = pad + col * (cardW + pad);
        const y = 72 + pad + row * (cardH + pad);

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cardW, cardH);

        ctx.fillStyle = '#059669';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('TRACESEAL AUTHENTICITY SEAL', x + 24, y + 34);

        try {
          const qrImg = await loadImage(p.qrCodeData);
          ctx.drawImage(qrImg, x + (cardW - 220) / 2, y + 54, 220, 220);
        } catch {
          // Skip broken image draw
        }

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 18px sans-serif';
        const title = p.name.length > 26 ? `${p.name.slice(0, 24)}...` : p.name;
        ctx.fillText(title, x + 24, y + 312);

        ctx.fillStyle = '#475569';
        ctx.font = '14px monospace';
        ctx.fillText(`Batch: ${p.batchNumber.slice(0, 24)}`, x + 24, y + 342);
        ctx.fillText(`ID: ${p.productId.slice(0, 18)}...`, x + 24, y + 368);

        ctx.fillStyle = '#64748b';
        ctx.font = '12px sans-serif';
        ctx.fillText('Scan to verify supply chain origin', x + 24, y + 396);
      }

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `TraceSeal_Labels_${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 print-sheet">
      <div className="max-w-5xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden print:border-0 print:shadow-none">
        <div className="no-print px-5 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Printable QR Label Sheet
            </h2>
            <p className="text-xs text-slate-500">
              {products.length} serialized {products.length === 1 ? 'seal' : 'seals'} ready for thermal or A4 label printing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSheetPng}
              disabled={downloading}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-100 transition-colors"
            >
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download PNG Sheet
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-700 transition-colors"
            >
              <Printer className="h-4 w-4" />
              Print Sheet
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print sheet"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 print:grid-cols-3 print:gap-3 print:p-2">
          {products.map((product) => (
            <div
              key={product.productId}
              className="border border-dashed border-slate-300 rounded-xl p-4 flex flex-col items-center text-center bg-white break-inside-avoid"
            >
              <span className="text-[10px] font-bold tracking-wider uppercase text-emerald-700 mb-2">
                TraceSeal Verified Origin
              </span>
              <img
                src={product.qrCodeData}
                alt={`QR Seal for ${product.name}`}
                className="w-36 h-36 object-contain mb-2.5"
              />
              <p className="font-semibold text-sm text-slate-900 line-clamp-1">{product.name}</p>
              <p className="text-xs font-mono text-slate-600 mt-0.5">{product.batchNumber}</p>
              <p className="text-[10px] font-mono text-slate-400 mt-1">
                {product.productId.slice(0, 16)}...
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PrintableQRSheet;
