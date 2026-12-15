import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, RefreshCw, Upload, X } from 'lucide-react';

/**
 * Komponen pengambil foto langsung dari kamera peramban.
 * Cadangan: input kamera bawaan perangkat bila getUserMedia tidak tersedia.
 * onCapture(file: File): dipanggil dengan file WebP.
 */
export default function CameraCapture({ onCapture, onCancel, hint }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [mode, setMode] = useState('loading'); // loading | live | fallback | preview | error
  const [preview, setPreview] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    startCamera();
    return () => stopStream();
  }, []);

  const startCamera = async () => {
    setMode('loading');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMode('fallback');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setMode('live');
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setMode('fallback');
        setErrorMsg('Izin kamera ditolak. Gunakan pilihan berkas di bawah.');
      } else {
        setMode('fallback');
        setErrorMsg('Kamera tidak tersedia. Gunakan pilihan berkas di bawah.');
      }
    }
  };

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `photo-${Date.now()}.webp`, { type: 'image/webp' });
      setPreview(URL.createObjectURL(blob));
      stopStream();
      setMode('preview');
      onCapture(file);
    }, 'image/webp', 0.85);
  };

  const retake = () => {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    startCamera();
  };

  const handleFallbackFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Konversi ke WebP agar konsisten dengan hasil kamera langsung
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(bitmap.width, 1600);
      const scale = canvas.width / bitmap.width;
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
      if (blob) {
        const webpFile = new File([blob], `photo-${Date.now()}.webp`, { type: 'image/webp' });
        setPreview(URL.createObjectURL(blob));
        setMode('preview');
        onCapture(webpFile);
        return;
      }
    } catch {
      // Konversi gagal — pakai berkas asli
    }
    setPreview(URL.createObjectURL(file));
    setMode('preview');
    onCapture(file);
  };

  return (
    <div className="flex flex-col gap-4">
      {hint && <p className="text-sm text-ink-500">{hint}</p>}

      {/* Area kamera / preview */}
      <div className="relative w-full overflow-hidden rounded-2xl bg-ink-900" style={{ minHeight: '240px', aspectRatio: '4/3' }}>
        {mode === 'loading' && (
          <div className="flex h-full items-center justify-center">
            <Loader2 size={32} className="animate-spin text-white" aria-hidden="true" />
          </div>
        )}

        {mode === 'live' && (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
          />
        )}

        {mode === 'preview' && preview && (
          <img src={preview} alt="Pratinjau foto" className="h-full w-full object-cover" />
        )}

        {(mode === 'fallback' || mode === 'error') && (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <Camera size={40} className="text-ink-500" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm text-white/80">{errorMsg || 'Gunakan kamera atau pilih berkas.'}</p>
          </div>
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />

      {/* Tombol aksi */}
      <div className="flex gap-3">
        {mode === 'live' && (
          <button
            type="button"
            onClick={capturePhoto}
            className="flex flex-1 items-center justify-center gap-2 h-12 rounded-btn bg-brand text-white font-semibold hover:bg-brand-hover active:scale-95"
          >
            <Camera size={18} strokeWidth={2} aria-hidden="true" />
            Ambil Foto
          </button>
        )}

        {mode === 'preview' && (
          <button
            type="button"
            onClick={retake}
            className="flex flex-1 items-center justify-center gap-2 h-12 rounded-btn bg-surface text-ink-700 font-semibold hover:bg-line active:scale-95"
          >
            <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
            Ambil Ulang
          </button>
        )}

        {(mode === 'fallback' || mode === 'error') && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-1 items-center justify-center gap-2 h-12 rounded-btn bg-brand text-white font-semibold hover:bg-brand-hover active:scale-95"
          >
            <Upload size={18} strokeWidth={2} aria-hidden="true" />
            Pilih Foto
          </button>
        )}

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex h-12 w-12 items-center justify-center rounded-btn bg-surface text-ink-700 hover:bg-line active:scale-95"
            aria-label="Batal"
          >
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFallbackFile}
      />
    </div>
  );
}
