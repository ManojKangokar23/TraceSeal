import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeScanner } from 'html5-qrcode';
import { Camera, Upload, Loader2, AlertCircle } from 'lucide-react';

interface QRScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onScanFailure: (errorMessage: string) => void;
}

const QRScanner: React.FC<QRScannerProps> = ({ onScanSuccess, onScanFailure }) => {
  const [mode, setMode] = useState<'camera' | 'upload'>('camera');
  const [uploadError, setUploadError] = useState('');
  const [decodingImage, setDecodingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mode !== 'camera') return;

    const boxSize = Math.min(240, Math.max(180, Math.floor(window.innerWidth * 0.6)));
    const scanner = new Html5QrcodeScanner(
      'reader',
      {
        fps: 10,
        qrbox: { width: boxSize, height: boxSize },
        aspectRatio: 1.0,
        videoConstraints: {
          facingMode: 'environment',
        },
      },
      false
    );

    scanner.render(onScanSuccess, onScanFailure);

    return () => {
      scanner.clear().catch((error) => {
        console.error('Failed to clear html5QrcodeScanner.', error);
      });
    };
  }, [mode, onScanSuccess, onScanFailure]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setDecodingImage(true);
    try {
      const html5QrCode = new Html5Qrcode('qr-file-decoder');
      const decodedText = await html5QrCode.scanFile(file, false);
      await html5QrCode.clear();
      onScanSuccess(decodedText);
    } catch {
      setUploadError(
        'Could not detect a valid QR seal in that image. Try a clearer photo or paste the Product ID below.'
      );
    } finally {
      setDecodingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="w-full max-w-md mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-3">
        <button
          type="button"
          onClick={() => {
            setUploadError('');
            setMode('camera');
          }}
          className={`flex items-center justify-center gap-2 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
            mode === 'camera'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Camera className="h-4 w-4" />
          Live Camera
        </button>
        <button
          type="button"
          onClick={() => {
            setUploadError('');
            setMode('upload');
          }}
          className={`flex items-center justify-center gap-2 min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
            mode === 'upload'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Upload className="h-4 w-4" />
          Upload Image
        </button>
      </div>

      {mode === 'camera' ? (
        <div id="reader" className="w-full" />
      ) : (
        <div className="py-8 px-4 border-2 border-dashed border-slate-200 rounded-xl text-center bg-slate-50/70">
          <div id="qr-file-decoder" className="hidden" />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            id="qr-upload-input"
          />
          <Upload className="h-9 w-9 text-emerald-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900 mb-1">
            Upload QR Photo or Screenshot
          </p>
          <p className="text-xs text-slate-500 mb-5 max-w-xs mx-auto">
            Useful when lighting is poor or you saved a TraceSeal QR label from a listing.
          </p>
          <label
            htmlFor="qr-upload-input"
            className="inline-flex items-center justify-center gap-2 bg-emerald-600 text-white px-5 min-h-[46px] rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            {decodingImage ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Decoding QR...
              </>
            ) : (
              'Choose QR Image'
            )}
          </label>

          {uploadError && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 text-left">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default QRScanner;
