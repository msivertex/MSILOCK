import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { AlertCircle, CameraOff, FileUp, ImageUp, KeyRound, QrCode, X } from 'lucide-react';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import type { Translations } from '../i18n/translations';

export const MAX_QR_IMAGE_BYTES = 10 * 1024 * 1024;

interface DetectedBarcode {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: BarcodeDetectorConstructor;
  }
}

interface QrCodeDisplayProps {
  value: string;
  title: string;
  hint: string;
}

/**
 * Generates and displays a crisp, low-density, high-contrast QR code 100% offline.
 * Maintains a proper white quiet zone (`margin: 4`) and zero overlays over QR modules.
 */
export const QrCodeDisplay: React.FC<QrCodeDisplayProps> = ({ value, title, hint }) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    if (!value) {
      setDataUrl('');
      return;
    }

    const ecLevel = value.length <= 360 ? 'M' : 'L';

    QRCode.toDataURL(value, {
      errorCorrectionLevel: ecLevel,
      margin: 4,
      width: 320,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [value]);

  if (failed || !value) {
    return null;
  }

  return (
    <div
      data-qr-display="true"
      className="msi-card flex flex-col items-center gap-3.5 rounded-2xl p-4 sm:p-5 text-center"
    >
      <div className="flex items-center gap-2 text-[15px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
        <QrCode className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
        <span>{title}</span>
      </div>

      {/* Pure white quiet-zone card with zero overlays across QR modules */}
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/90">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={title}
            className="block h-60 w-60 sm:h-64 sm:w-64 object-contain [image-rendering:pixelated]"
          />
        ) : (
          <div className="flex h-60 w-60 sm:h-64 sm:w-64 items-center justify-center text-[14px] sm:text-xs text-slate-500">
            …
          </div>
        )}
      </div>

      <p className="max-w-xs text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {hint}
      </p>
    </div>
  );
};

interface QrScannerModalProps {
  t: Translations;
  title: string;
  onScan: (decodedText: string) => void;
  onClose: () => void;
  onSwitchToFileSync?: () => void;
  hint?: string;
  manualFallbackLabel?: string;
  zIndexClassName?: string;
}

type CameraStatus = 'starting' | 'active' | 'denied' | 'unavailable';

async function createQrBarcodeDetector(): Promise<NativeBarcodeDetector | null> {
  if (typeof window === 'undefined' || typeof window.BarcodeDetector !== 'function') {
    return null;
  }
  try {
    if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      if (!formats.includes('qr_code')) return null;
    }
    return new window.BarcodeDetector({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}

function decodeCanvasWithJsQr(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const decoded = jsQR(imgData.data, canvas.width, canvas.height, {
    inversionAttempts: 'attemptBoth',
  });
  return decoded?.data?.trim() || null;
}

export type DecodeQrImageResult =
  | { ok: true; text: string }
  | { ok: false; code: 'too_large' | 'not_found' };

/**
 * Decodes a QR code from a local image File completely offline.
 * Enforces the 10 MB cap BEFORE reading or creating an object URL.
 */
export async function decodeQrFromImageFile(
  file: File,
  existingDetector?: NativeBarcodeDetector | null
): Promise<DecodeQrImageResult> {
  if (file.size > MAX_QR_IMAGE_BYTES) {
    return { ok: false, code: 'too_large' };
  }

  try {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = url;
      });

      let result: string | null = null;

      // Try native BarcodeDetector first if available
      const detector = existingDetector ?? (await createQrBarcodeDetector());
      if (detector) {
        try {
          const codes = await detector.detect(img);
          const first = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim());
          if (first?.rawValue) {
            result = first.rawValue.trim();
          }
        } catch {
          // Fall through to canvas jsQR
        }
      }

      // Bundled offline jsQR fallback across a clean offscreen canvas
      if (!result) {
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const offscreen = document.createElement('canvas');
        offscreen.width = w;
        offscreen.height = h;
        const ctx = offscreen.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          result = decodeCanvasWithJsQr(offscreen);
        }
      }

      if (result) {
        return { ok: true, text: result };
      }
      return { ok: false, code: 'not_found' };
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return { ok: false, code: 'not_found' };
  }
}

/**
 * On-demand local camera QR scanner using continuous `requestAnimationFrame` decoding:
 * native `BarcodeDetector` when available + bundled offline `jsQR` canvas fallback,
 * plus a local image-file QR scan fallback.
 * Camera permission is NEVER requested until opened by the user, and all tracks stop immediately on scan/close.
 */
export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  t,
  title,
  onScan,
  onClose,
  onSwitchToFileSync,
  hint,
  manualFallbackLabel,
  zIndexClassName = 'z-50',
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectorRef = useRef<NativeBarcodeDetector | null>(null);
  const scannedOnceRef = useRef(false);
  const decodingFrameRef = useRef(false);
  const lastDecodeAtRef = useRef(0);

  const [status, setStatus] = useState<CameraStatus>('starting');
  const [imageScanError, setImageScanError] = useState<string | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    let mounted = true;
    scannedOnceRef.current = false;
    decodingFrameRef.current = false;

    const tick = (now: number) => {
      if (!mounted || scannedOnceRef.current) return;

      rafRef.current = window.requestAnimationFrame(tick);

      // Throttle decoding to ~10 fps for smooth mobile performance & low battery draw
      if (decodingFrameRef.current || now - lastDecodeAtRef.current < 100) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) return;

      lastDecodeAtRef.current = now;
      decodingFrameRef.current = true;

      (async () => {
        try {
          let result: string | null = null;

          // 1. Hardware-accelerated native BarcodeDetector first when supported
          const detector = detectorRef.current;
          if (detector) {
            try {
              const codes = await detector.detect(video);
              const first = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim());
              if (first?.rawValue) {
                result = first.rawValue.trim();
              }
            } catch {
              // Fall through to jsQR canvas decode
            }
          }

          // 2. Bundled offline jsQR canvas fallback (smartly scaled for fast 4K mobile feeds)
          if (!result) {
            const maxDim = 720;
            const scale = Math.min(1, maxDim / Math.max(vw, vh));
            const targetW = Math.max(1, Math.round(vw * scale));
            const targetH = Math.max(1, Math.round(vh * scale));
            if (canvas.width !== targetW || canvas.height !== targetH) {
              canvas.width = targetW;
              canvas.height = targetH;
            }
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, targetW, targetH);
              result = decodeCanvasWithJsQr(canvas);
            }
          }

          if (result && mounted && !scannedOnceRef.current) {
            scannedOnceRef.current = true;
            stopCamera();
            onScan(result);
          }
        } finally {
          decodingFrameRef.current = false;
        }
      })();
    };

    const startCamera = async () => {
      detectorRef.current = await createQrBarcodeDetector();
      if (!mounted) return;

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setStatus('unavailable');
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch (firstErr) {
          const name = firstErr instanceof Error ? firstErr.name : '';
          if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw firstErr;
          }
        }

        if (!mounted) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStatus('active');
        rafRef.current = window.requestAnimationFrame(tick);
      } catch (err) {
        if (!mounted) return;
        const name = err instanceof Error ? err.name : '';
        if (
          name === 'NotAllowedError' ||
          name === 'PermissionDeniedError' ||
          name === 'SecurityError'
        ) {
          setStatus('denied');
        } else {
          setStatus('unavailable');
        }
      }
    };

    void startCamera();

    return () => {
      mounted = false;
      stopCamera();
    };
  }, [onClose, onScan]);

  useDialogAccessibility({
    isOpen: true,
    containerRef: dialogRef,
    onClose: () => {
      stopCamera();
      onClose();
    },
  });

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageScanError(null);

    const decoded = await decodeQrFromImageFile(file, detectorRef.current);
    if (decoded.ok) {
      scannedOnceRef.current = true;
      stopCamera();
      onScan(decoded.text);
    } else if (decoded.code === 'too_large') {
      setImageScanError(t.syncQrImageTooLargeError);
    } else {
      setImageScanError(t.syncQrImageNotFoundError);
    }
  };

  return (
    <div
      className={`fixed inset-0 ${zIndexClassName} flex items-end justify-center bg-slate-950/65 backdrop-blur-sm sm:items-center sm:p-4`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCamera();
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-modal-shell="true"
        className="glass-modal flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden focus:outline-none"
      >
        {/* Mobile grab-handle affordance */}
        <div
          data-modal-grab-handle="true"
          className="flex shrink-0 justify-center pt-2.5 sm:hidden"
          aria-hidden="true"
        >
          <span className="h-1.5 w-10 rounded-full bg-slate-300/90 dark:bg-white/20" />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="h-5 w-5 sm:h-4 sm:w-4 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <h2
              id="qr-scanner-title"
              className="truncate text-[18px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label={t.close}
            className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/60 dark:bg-white/5 sm:border-transparent sm:bg-transparent text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Hidden local image input for offline photo QR scan fallback */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleImageFileSelected(e)}
          className="sr-only"
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:p-5 space-y-3.5 sm:space-y-4">
          {status === 'starting' || status === 'active' ? (
            <>
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-950 ring-1 ring-white/10">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

                {/* Clean scanner viewfinder overlay */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
                  <div className="h-44 w-44 rounded-2xl border-2 border-teal-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)]" />
                </div>

                {status === 'starting' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 px-4 text-center">
                    <p className="text-[14.5px] sm:text-xs font-medium text-slate-200">
                      {t.syncQrStartingCamera}
                    </p>
                  </div>
                )}
              </div>

              <p className="text-center text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {hint ?? t.syncQrModalHint}
              </p>

              <button
                type="button"
                onClick={() => {
                  setImageScanError(null);
                  imageInputRef.current?.click();
                }}
                className="inline-flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 px-4 py-2.5 sm:py-2 text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800"
              >
                <ImageUp className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>{t.syncQrScanFromImageCta}</span>
              </button>
            </>
          ) : (
            <div className="space-y-4 py-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/25">
                <CameraOff className="h-6 w-6" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[16.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                  {status === 'denied'
                    ? t.syncQrCameraDeniedTitle
                    : t.syncQrCameraUnavailableTitle}
                </h3>
                <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {status === 'denied'
                    ? t.syncQrCameraDeniedBody
                    : t.syncQrCameraUnavailableBody}
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setImageScanError(null);
                    imageInputRef.current?.click();
                  }}
                  className="inline-flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-teal-500/40 bg-teal-500/12 px-4 py-2.5 text-[14.5px] sm:text-xs font-semibold text-teal-800 dark:text-teal-200 hover:bg-teal-500/20"
                >
                  <ImageUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.syncQrScanFromImageCta}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onClose();
                  }}
                  className="inline-flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 px-4 py-2.5 text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800"
                >
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{manualFallbackLabel ?? t.syncQrFallbackManualCta}</span>
                </button>
                {onSwitchToFileSync && (
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      onClose();
                      onSwitchToFileSync();
                    }}
                    className="inline-flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2.5 text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors"
                  >
                    <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.syncQrFallbackFileCta}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {imageScanError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 sm:p-3 text-left text-[14px] sm:text-xs text-red-800 dark:text-red-200"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                aria-hidden="true"
              />
              <span>{imageScanError}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
