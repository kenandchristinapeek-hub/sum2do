import { useState, useRef, useEffect, useCallback } from "react";
import { Camera, RefreshCw } from "lucide-react";

interface LiveCameraProps {
  onCapture: (blob: Blob, previewUrl: string) => void;
  hint?: string;
}

/**
 * Live camera capture using getUserMedia.
 * Intentionally does NOT allow camera roll / file picker.
 * Mirrors the video (selfie mode), crops to square.
 */
export default function LiveCamera({ onCapture, hint }: LiveCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    setReady(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (e: any) {
      const name = e?.name ?? "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError("Camera access denied. Allow camera access in your browser settings and try again.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setError("No camera found on this device.");
      } else {
        setError("Could not start camera. Try refreshing the page.");
      }
    }
  }, []);

  useEffect(() => {
    startCamera();
    return stopCamera;
  }, [startCamera, stopCamera]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !ready) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    // Crop to center square
    const size = Math.min(vw, vh);
    const sx = (vw - size) / 2;
    const sy = (vh - size) / 2;
    const outputSize = Math.min(size, 800);

    const canvas = document.createElement("canvas");
    canvas.width = outputSize;
    canvas.height = outputSize;
    const ctx = canvas.getContext("2d")!;

    // Un-mirror when saving (mirror was CSS only for preview)
    ctx.drawImage(video, sx, sy, size, size, 0, 0, outputSize, outputSize);

    stopCamera();
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        setCaptured(url);
        setCapturedBlob(blob);
      },
      "image/jpeg",
      0.88
    );
  };

  const handleRetake = () => {
    if (captured) URL.revokeObjectURL(captured);
    setCaptured(null);
    setCapturedBlob(null);
    startCamera();
  };

  const handleConfirm = () => {
    if (capturedBlob && captured) onCapture(capturedBlob, captured);
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 p-8 bg-secondary/50 rounded-2xl border border-border text-center min-h-[240px]">
        <Camera size={32} className="text-muted-foreground opacity-40" />
        <p className="text-sm text-muted-foreground max-w-xs">{error}</p>
        <button
          onClick={startCamera}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-colors"
        >
          <RefreshCw size={12} /> Try Again
        </button>
      </div>
    );
  }

  if (captured) {
    return (
      <div className="space-y-3">
        <div className="relative aspect-square rounded-2xl overflow-hidden bg-black border border-border">
          <img src={captured} alt="Captured" className="w-full h-full object-cover" />
        </div>
        {hint && <p className="text-xs text-muted-foreground text-center">{hint}</p>}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleRetake}
            className="flex items-center justify-center gap-2 py-3 rounded-xl border border-border bg-secondary text-foreground text-sm font-bold hover:bg-secondary/80 transition-colors"
          >
            <RefreshCw size={14} />
            Retake
          </button>
          <button
            onClick={handleConfirm}
            className="flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors"
          >
            Use Photo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-square rounded-2xl overflow-hidden bg-black border border-border">
        {/* Loading spinner while stream starts */}
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {/* Live video — CSS mirror for natural selfie feel */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={() => setReady(true)}
          className={`w-full h-full object-cover transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}
          style={{ transform: "scaleX(-1)" }}
        />
        {/* Face guide oval */}
        {ready && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              className="border-2 border-primary/70 border-dashed rounded-[50%]"
              style={{ width: "55%", height: "70%" }}
            />
          </div>
        )}
      </div>
      {hint && <p className="text-xs text-muted-foreground text-center">{hint}</p>}
      <button
        onClick={handleCapture}
        disabled={!ready}
        className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-40 hover:bg-primary/90 transition-colors"
      >
        <Camera size={18} />
        Take Photo
      </button>
    </div>
  );
}
