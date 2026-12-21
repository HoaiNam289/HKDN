import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, ImageUp, Loader2, QrCode } from 'lucide-react';
import Button from '../common/Button';

interface QrScannerProps {
  /** Goi khi doc duoc noi dung ma QR. */
  onDetected: (text: string) => void;
  /** Tam dung quet (vi du khi dang xac thuc). */
  disabled?: boolean;
}

type CameraState = 'idle' | 'starting' | 'scanning' | 'error';

/** Doc ma QR tu mot khung hinh (canvas). */
const decodeCanvas = (canvas: HTMLCanvasElement): string | null => {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || canvas.width === 0 || canvas.height === 0) return null;
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const result = jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' });
  return result?.data?.trim() || null;
};

/**
 * Quet ma QR chung chi bang camera hoac tu anh chup.
 * Dung thu vien jsQR (giai ma ngay tren trinh duyet, khong gui anh len may chu).
 */
export const QrScanner: React.FC<QrScannerProps> = ({ onDetected, disabled = false }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [error, setError] = useState('');

  const stopCamera = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraState('idle');
  }, []);

  // Tat camera khi roi khoi tab / trang
  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('error');
      setError('Trình duyệt không hỗ trợ camera. Hãy dùng nút "Chọn ảnh mã QR".');
      return;
    }
    setCameraState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      setCameraState('scanning');

      // Doc lien tuc tung khung hinh cho den khi thay ma QR
      const scanFrame = () => {
        const currentVideo = videoRef.current;
        const canvas = canvasRef.current;
        if (!currentVideo || !canvas || !streamRef.current) return;
        if (currentVideo.readyState === currentVideo.HAVE_ENOUGH_DATA) {
          canvas.width = currentVideo.videoWidth;
          canvas.height = currentVideo.videoHeight;
          canvas
            .getContext('2d', { willReadFrequently: true })
            ?.drawImage(currentVideo, 0, 0, canvas.width, canvas.height);
          const text = decodeCanvas(canvas);
          if (text) {
            stopCamera();
            onDetected(text);
            return;
          }
        }
        frameRef.current = requestAnimationFrame(scanFrame);
      };
      frameRef.current = requestAnimationFrame(scanFrame);
    } catch {
      stopCamera();
      setCameraState('error');
      setError('Không mở được camera. Hãy cho phép trình duyệt dùng camera, hoặc chọn ảnh mã QR.');
    }
  };

  const handleImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    stopCamera();

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext('2d', { willReadFrequently: true })?.drawImage(image, 0, 0);
        const text = decodeCanvas(canvas);
        if (text) onDetected(text);
        else setError('Không tìm thấy mã QR trong ảnh. Hãy chọn ảnh rõ nét hơn.');
      }
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      setError('Không đọc được file ảnh.');
      URL.revokeObjectURL(url);
    };
    image.src = url;
  };

  const scanning = cameraState === 'scanning' || cameraState === 'starting';

  return (
    <div className="space-y-4">
      <div className="relative mx-auto w-full max-w-md aspect-square rounded-2xl overflow-hidden border-2 border-dashed border-slate-300 bg-slate-900/5 flex items-center justify-center">
        <video
          ref={videoRef}
          className={`absolute inset-0 w-full h-full object-cover ${scanning ? '' : 'hidden'}`}
          muted
          playsInline
        />
        {scanning ? (
          <div className="absolute inset-10 border-4 border-white/80 rounded-xl pointer-events-none shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
        ) : (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
              <QrCode className="w-8 h-8 stroke-[1.5]" />
            </div>
            <p className="text-sm font-semibold text-slate-700">Quét mã QR in trên chứng chỉ</p>
            <p className="text-xs text-slate-500 max-w-xs">
              Bật camera và đưa mã QR vào khung hình, hoặc chọn ảnh chụp mã QR có sẵn.
            </p>
          </div>
        )}
        {cameraState === 'starting' && (
          <Loader2 className="absolute w-8 h-8 text-white animate-spin" />
        )}
      </div>

      {/* Canvas an, chi dung de giai ma */}
      <canvas ref={canvasRef} className="hidden" />

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        {scanning ? (
          <Button type="button" variant="secondary" icon={<CameraOff className="w-4 h-4" />} onClick={stopCamera}>
            Tắt camera
          </Button>
        ) : (
          <Button
            type="button"
            icon={<Camera className="w-4 h-4" />}
            onClick={() => void startCamera()}
            disabled={disabled}
          >
            Bật camera để quét
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          icon={<ImageUp className="w-4 h-4" />}
          onClick={() => imageInputRef.current?.click()}
          disabled={disabled}
        >
          Chọn ảnh mã QR
        </Button>
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImage} />
      </div>
    </div>
  );
};

export default QrScanner;
