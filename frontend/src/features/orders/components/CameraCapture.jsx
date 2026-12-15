import { useEffect, useRef, useState } from 'react';
import { Camera, FlipHorizontal, Loader2, RefreshCw, Upload, X } from 'lucide-react';

/**
 * CameraCapture — pengambil foto dari kamera browser.
 *
 * Strategi kamera (dari paling diinginkan ke fallback):
 *   1. Kamera belakang (environment) — ideal di HP
 *   2. Kamera mana saja tanpa constraint — menangkap webcam laptop
 *   3. Fallback ke input file — jika getUserMedia sama sekali tidak tersedia
 *
 * Fitur:
 *   - Tombol ganti kamera (flip) jika tersedia lebih dari 1 kamera
 *   - Pratinjau sebelum submit, tombol Ambil Ulang
 *
 * Props:
 *   onCapture(file: File)  — file WebP hasil foto
 *   onCancel()             — tutup modal
 *   hint                   — teks petunjuk (opsional)
 */
export default function CameraCapture({ onCapture, onCancel, hint }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // mode: loading | live | preview | fallback
  const [mode, setMode] = useState('loading');
  const [preview, setPreview] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [cameras, setCameras] = useState([]); // daftar videoInput device
  const [activeCameraIdx, setActiveCameraIdx] = useState(0);

  useEffect(() => {
    initCamera();
    return () => stopStream();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Enum daftar kamera lalu mulai dengan yang pertama */
  const initCamera = async () => {
    setMode('loading');
    setErrorMsg('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setMode('fallback');
      setErrorMsg('Browser ini tidak mendukung kamera langsung.');
      return;
    }

    // Minta izin dulu dengan constraint minimal agar browser menampilkan dialog
    let initialStream;
    try {
      initialStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setMode('fallback');
        setErrorMsg('Izin kamera ditolak. Pilih foto dari galeri sebagai alternatif.');
      } else {
        setMode('fallback');
        setErrorMsg('Kamera tidak dapat dibuka. Pilih foto dari galeri.');
      }
      return;
    }

    // Hentikan stream sementara, enum perangkat setelah ada izin
    initialStream.getTracks().forEach((t) => t.stop());

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter((d) => d.kind === 'videoinput');
      setCameras(videoDevices);

      // Pilih kamera belakang sebagai default jika ada, jika tidak pakai index 0
      const backIdx = videoDevices.findIndex(
        (d) => d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('environment') || d.label.toLowerCase().includes('rear'),
      );
      const startIdx = backIdx >= 0 ? backIdx : 0;
      setActiveCameraIdx(startIdx);
      await openCamera(videoDevices, startIdx);
    } catch {
      // enumerateDevices gagal — coba buka tanpa deviceId
      await openCamera([], 0);
    }
  };

  /**
   * Buka stream dari kamera pada index tertentu.
   * Kalau gagal dengan constraint facingMode, coba tanpa constraint.
   */
  const openCamera = async (deviceList, idx) => {
    stopStream();
    setMode('loading');

    const device = deviceList[idx];

    // Susun constraint: kalau punya deviceId, pakai; kalau tidak, coba environment lalu any
    const constraintSets = device?.deviceId
      ? [{ deviceId: { exact: device.deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }]
      : [
          { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          true, // paling minimal — kamera apa saja
        ];

    let stream = null;
    for (const constraint of constraintSets) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: constraint, audio: false });
        break;
      } catch {
        // coba constraint berikutnya
      }
    }

    if (!stream) {
      setMode('fallback');
      setErrorMsg('Tidak ada kamera yang bisa dibuka. Pilih foto dari galeri.');
      return;
    }

    streamRef.current = stream;

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      try {
        await videoRef.current.play();
      } catch {
        // play() bisa throw jika komponen unmount sebelum selesai — abaikan
      }
    }

    setMode('live');
  };

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  /** Ganti ke kamera berikutnya */
  const flipCamera = async () => {
    if (cameras.length <= 1) return;
    const nextIdx = (activeCameraIdx + 1) % cameras.length;
    setActiveCameraIdx(nextIdx);
    await openCamera(cameras, nextIdx);
  };

  /** Ambil snapshot dari video → WebP */
  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    // Gunakan ukuran aktual video
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(video, 0, 0, w, h);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `photo-${Date.now()}.webp`, { type: 'image/webp' });
        const url = URL.createObjectURL(blob);
        setPreview(url);
        stopStream();
        setMode('preview');
        onCapture(file);
      },
      'image/webp',
      0.85,
    );
  };

  const retake = () => {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    initCamera();
  };

  /** Fallback: pilih file dari galeri / file manager */
  const handleFallbackFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(bitmap.width, 1600);
      const scale = canvas.width / bitmap.width;
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', 0.85));
      if (blob) {
        const webpFile = new File([blob], `photo-${Date.now()}.webp`, { type: 'image/webp' });
        setPreview(URL.createObjectURL(blob));
        setMode('preview');
        onCapture(webpFile);
        return;
      }
    } catch {
      // konversi gagal — kirim file asli
    }

    setPreview(URL.createObjectURL(file));
    setMode('preview');
    onCapture(file);
  };

  const canFlip = cameras.length > 1;

  return (
    <div className="flex flex-col gap-4">
      {hint && <p className="text-sm text-ink-500">{hint}</p>}

      {/* Area kamera / preview */}
      <div
        className="relative w-full overflow-hidden rounded-2xl bg-ink-900"
        style={{ minHeight: '240px', aspectRatio: '4/3' }}
      >
        {/* Spinner loading */}
        {mode === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <Loader2 size={32} className="animate-spin text-white" aria-hidden="true" />
            <p className="text-xs text-white/60">Membuka kamera...</p>
          </div>
        )}

        {/* Video live */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover ${mode === 'live' ? '' : 'hidden'}`}
        />

        {/* Pratinjau foto */}
        {mode === 'preview' && preview && (
          <img src={preview} alt="Pratinjau foto" className="h-full w-full object-cover" />
        )}

        {/* Fallback / error */}
        {mode === 'fallback' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <Camera size={40} className="text-white/40" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm text-white/70">{errorMsg}</p>
          </div>
        )}

        {/* Tombol flip kamera (di atas video) */}
        {mode === 'live' && canFlip && (
          <button
            type="button"
            onClick={flipCamera}
            title="Ganti kamera"
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-ink-900/60 text-white backdrop-blur-sm transition-colors hover:bg-ink-900/80 active:scale-90"
            aria-label="Ganti kamera"
          >
            <FlipHorizontal size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />

      {/* Tombol aksi bawah */}
      <div className="flex gap-3">
        {mode === 'live' && (
          <button
            type="button"
            onClick={capturePhoto}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover active:scale-95"
          >
            <Camera size={18} strokeWidth={2} aria-hidden="true" />
            Ambil Foto
          </button>
        )}

        {mode === 'loading' && (
          <div className="flex h-12 flex-1 items-center justify-center rounded-btn bg-surface text-sm text-ink-500">
            Memuat kamera...
          </div>
        )}

        {mode === 'preview' && (
          <button
            type="button"
            onClick={retake}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-btn bg-surface font-semibold text-ink-700 hover:bg-line active:scale-95"
          >
            <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
            Ambil Ulang
          </button>
        )}

        {mode === 'fallback' && (
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover active:scale-95"
            >
              <Upload size={18} strokeWidth={2} aria-hidden="true" />
              Pilih dari Galeri
            </button>
            <button
              type="button"
              onClick={initCamera}
              title="Coba buka kamera lagi"
              className="flex h-12 w-12 items-center justify-center rounded-btn bg-surface text-ink-700 hover:bg-line active:scale-95"
              aria-label="Coba lagi"
            >
              <RefreshCw size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </>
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
        className="hidden"
        onChange={handleFallbackFile}
      />
    </div>
  );
}
