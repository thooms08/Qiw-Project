import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  FlipHorizontal,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

const isPermissionError = (error) =>
  ["NotAllowedError", "PermissionDeniedError", "SecurityError"].includes(
    error?.name,
  );

const getCameraErrorMessage = (error) => {
  switch (error?.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Akses kamera ditolak. Periksa izin kamera untuk situs ini, lalu coba lagi.";
    case "SecurityError":
      return "Kamera hanya dapat digunakan melalui koneksi HTTPS yang aman.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "Kamera tidak ditemukan pada perangkat ini.";
    case "NotReadableError":
    case "TrackStartError":
      return "Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut, lalu coba lagi.";
    default:
      return "Kamera tidak dapat dibuka. Pastikan izin kamera aktif dan coba lagi.";
  }
};

const stopTracks = (stream) => {
  stream?.getTracks().forEach((track) => track.stop());
};

export default function CameraCapture({ onCapture, onCancel, hint }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const requestRef = useRef(0);
  const previewUrlRef = useRef(null);
  const [mode, setMode] = useState("loading");
  const [preview, setPreview] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [cameras, setCameras] = useState([]);
  const [activeCameraIdx, setActiveCameraIdx] = useState(0);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (videoRef.current?.srcObject === stream) {
      videoRef.current.srcObject = null;
    }
    stopTracks(stream);
  }, []);

  const initCamera = useCallback(
    async (deviceId, deviceIndex = 0) => {
      const requestId = ++requestRef.current;
      stopStream();
      setMode("loading");
      setErrorMsg("");

      if (window.isSecureContext === false) {
        setMode("fallback");
        setErrorMsg(getCameraErrorMessage({ name: "SecurityError" }));
        return;
      }

      const mediaDevices = navigator.mediaDevices;
      if (!mediaDevices?.getUserMedia) {
        setMode("fallback");
        setErrorMsg(
          "Browser ini tidak menyediakan akses kamera. Buka halaman ini lewat HTTPS menggunakan browser terbaru.",
        );
        return;
      }

      const videoOptions = {
        width: { ideal: 1280 },
        height: { ideal: 720 },
      };
      const constraints = deviceId
        ? [
            { deviceId: { exact: deviceId }, ...videoOptions },
            true,
          ]
        : [
            { facingMode: { ideal: "environment" }, ...videoOptions },
            true,
          ];

      let stream;
      let cameraError;
      for (const video of constraints) {
        try {
          stream = await mediaDevices.getUserMedia({ video, audio: false });
          break;
        } catch (error) {
          cameraError = error;
          if (isPermissionError(error)) break;
        }
      }

      if (requestId !== requestRef.current) {
        stopTracks(stream);
        return;
      }

      if (!stream) {
        setMode("fallback");
        setErrorMsg(getCameraErrorMessage(cameraError));
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopStream();
        setMode("fallback");
        setErrorMsg("Pratinjau kamera tidak dapat disiapkan. Coba buka kamera lagi.");
        return;
      }

      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        if (requestId !== requestRef.current) {
          stopTracks(stream);
          return;
        }
        stopStream();
        setMode("fallback");
        setErrorMsg(
          "Kamera sudah diizinkan, tetapi pratinjau tidak dapat diputar. Coba lagi atau tutup aplikasi lain yang menggunakan kamera.",
        );
        return;
      }

      if (requestId !== requestRef.current) {
        stopTracks(stream);
        return;
      }

      setMode("live");

      if (mediaDevices.enumerateDevices) {
        try {
          const devices = await mediaDevices.enumerateDevices();
          if (requestId === requestRef.current) {
            const videoDevices = devices.filter(
              (device) => device.kind === "videoinput",
            );
            setCameras(videoDevices);
            const activeDeviceId = stream
              .getVideoTracks()[0]
              ?.getSettings?.().deviceId;
            const detectedIndex = videoDevices.findIndex(
              (device) => device.deviceId === activeDeviceId,
            );
            setActiveCameraIdx(
              detectedIndex >= 0 ? detectedIndex : deviceIndex,
            );
          }
        } catch {
          if (requestId === requestRef.current) setCameras([]);
        }
      }
    },
    [stopStream],
  );

  useEffect(() => {
    const startupFrame = window.requestAnimationFrame(() => {
      void initCamera();
    });
    return () => {
      window.cancelAnimationFrame(startupFrame);
      requestRef.current += 1;
      stopStream();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, [initCamera, stopStream]);

  const flipCamera = () => {
    if (cameras.length <= 1) return;
    const nextIdx = (activeCameraIdx + 1) % cameras.length;
    setActiveCameraIdx(nextIdx);
    void initCamera(cameras[nextIdx].deviceId, nextIdx);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      setErrorMsg("Pratinjau kamera belum siap. Tunggu sebentar lalu coba lagi.");
      return;
    }

    const width = video.videoWidth;
    const height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setErrorMsg("Foto tidak dapat diproses. Coba buka kamera lagi.");
      return;
    }

    canvas.width = width;
    canvas.height = height;
    context.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setErrorMsg("Foto gagal diambil. Silakan coba lagi.");
          return;
        }

        const file = new File([blob], `photo-${Date.now()}.webp`, {
          type: "image/webp",
        });
        const url = URL.createObjectURL(blob);
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = url;
        setPreview(url);
        stopStream();
        setErrorMsg("");
        setMode("preview");
        onCapture(file);
      },
      "image/webp",
      0.85,
    );
  };

  const retake = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreview(null);
    void initCamera();
  };

  return (
    <div className="flex flex-col gap-4">
      {hint && <p className="text-sm text-ink-500">{hint}</p>}

      <div
        className="relative w-full overflow-hidden rounded-2xl bg-ink-900"
        style={{ minHeight: "240px", aspectRatio: "4/3" }}
      >
        {mode === "loading" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <Loader2
              size={32}
              className="animate-spin text-white"
              aria-hidden="true"
            />
            <p className="text-xs text-white/60">Membuka kamera...</p>
          </div>
        )}

        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover ${mode === "live" ? "" : "hidden"}`}
        />

        {mode === "preview" && preview && (
          <img
            src={preview}
            alt="Pratinjau foto"
            className="h-full w-full object-cover"
          />
        )}

        {mode === "fallback" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <Camera
              size={40}
              className="text-white/40"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="text-sm text-white/70">{errorMsg}</p>
          </div>
        )}

        {mode === "live" && cameras.length > 1 && (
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

      {mode === "live" && errorMsg && (
        <p className="text-sm text-danger" role="alert">
          {errorMsg}
        </p>
      )}

      <canvas ref={canvasRef} className="hidden" />

      <div className="flex gap-3">
        {mode === "live" && (
          <button
            type="button"
            onClick={capturePhoto}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover active:scale-95"
          >
            <Camera size={18} strokeWidth={2} aria-hidden="true" />
            Ambil Foto
          </button>
        )}

        {mode === "loading" && (
          <div className="flex h-12 flex-1 items-center justify-center rounded-btn bg-surface text-sm text-ink-500">
            Memuat kamera...
          </div>
        )}

        {mode === "preview" && (
          <button
            type="button"
            onClick={retake}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-btn bg-surface font-semibold text-ink-700 hover:bg-line active:scale-95"
          >
            <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
            Ambil Ulang
          </button>
        )}

        {mode === "fallback" && (
          <button
            type="button"
            onClick={() => void initCamera()}
            title="Coba buka kamera lagi"
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover active:scale-95"
            aria-label="Coba lagi"
          >
            <RefreshCw size={18} strokeWidth={2} aria-hidden="true" />
            Coba Lagi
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
    </div>
  );
}
