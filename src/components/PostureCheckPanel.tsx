import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { IconUpload } from './Icons';

interface PostureCheckPanelProps {
  currentHint?: number;
  onApplyScore: (score: number) => void;
}

function isPostureCheckSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof WebAssembly === 'undefined') return false;
  const hasCanvas = typeof document !== 'undefined' && !!document.createElement('canvas').getContext;
  return hasCanvas && (typeof FileReader !== 'undefined' || !!navigator.mediaDevices?.getUserMedia);
}

function scoreFromLandmarks(
  landmarks: { x: number; y: number; visibility?: number }[],
): { score: number; summary: string } {
  // MediaPipe Pose indices: 7/8 = ears, 11/12 = shoulders, 23/24 = hips
  const leftEar = landmarks[7];
  const rightEar = landmarks[8];
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];
  const leftHip = landmarks[23];
  const rightHip = landmarks[24];

  if (!leftShoulder || !rightShoulder || !leftEar || !rightEar) {
    return { score: 74, summary: 'Partial landmarks detected; estimated neutral alignment.' };
  }

  const earX = (leftEar.x + rightEar.x) / 2;
  const earY = (leftEar.y + rightEar.y) / 2;
  const shX = (leftShoulder.x + rightShoulder.x) / 2;
  const shY = (leftShoulder.y + rightShoulder.y) / 2;

  // Shoulder tilt & forward-head offset normalized by torso scale
  const torsoHeight =
    leftHip && rightHip ? Math.max(0.1, Math.abs((leftHip.y + rightHip.y) / 2 - shY)) : 0.35;
  const shoulderLevelDiff = Math.abs(leftShoulder.y - rightShoulder.y) / torsoHeight;
  const headOffset = Math.abs(earX - shX) / Math.max(0.08, Math.abs(shY - earY));

  const penalty = shoulderLevelDiff * 48 + Math.max(0, headOffset - 0.14) * 44;
  const score = Math.round(Math.max(30, Math.min(98, 94 - penalty)));

  return {
    score,
    summary: `Shoulder level diff ${(shoulderLevelDiff * 100).toFixed(0)}%, head-over-shoulder offset ${(headOffset * 100).toFixed(0)}% -> score ${score}/100.`,
  };
}

export function PostureCheckPanel({ currentHint, onApplyScore }: PostureCheckPanelProps) {
  const supported = isPostureCheckSupported();
  const hasCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resultText, setResultText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (!supported) {
    return null;
  }

  const analyzeImageSource = async (source: HTMLImageElement | HTMLVideoElement, w: number, h: number) => {
    setBusy(true);
    setErrorText(null);
    setResultText(null);
    try {
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm',
      );
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          delegate: 'GPU',
        },
        runningMode: 'IMAGE',
        numPoses: 1,
      });

      const res = landmarker.detect(source);
      const pose = res.landmarks?.[0];
      landmarker.close();

      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = Math.min(480, w);
        canvas.height = Math.round((canvas.width / Math.max(1, w)) * h);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
          if (pose) {
            ctx.fillStyle = '#1FA89A';
            for (const pt of pose) {
              ctx.beginPath();
              ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      if (!pose || pose.length === 0) {
        setErrorText('No pose landmarks detected. Use a clear upper-body photo facing the camera.');
        return;
      }

      const { score, summary } = scoreFromLandmarks(pose);
      setResultText(summary);
      onApplyScore(score);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? `On-device pose check could not initialize (${err.message}). Check network access for initial WASM/model fetch or continue logging manually.`
          : 'On-device pose check unavailable in this environment.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      void analyzeImageSource(img, img.naturalWidth, img.naturalHeight).finally(() =>
        URL.revokeObjectURL(url),
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorText('Could not decode selected image.');
    };
    img.src = url;
    e.target.value = '';
  };

  const openWebcam = async () => {
    setErrorText(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setErrorText('Camera permission denied or unavailable. You can upload a local photo instead.');
    }
  };

  const captureWebcam = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    await analyzeImageSource(video, video.videoWidth, video.videoHeight);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  return (
    <div
      style={{
        padding: '0.75rem',
        borderRadius: 'var(--radius-md)',
        background: 'var(--bg-paper)',
        border: '1px solid var(--border-hairline)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
            Optional on-device posture check (never uploaded)
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-subtle)' }}>
            Runs pose landmarks locally in your browser{currentHint !== undefined ? ` · Current hint: ${currentHint}/100` : ''}.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <label className="icon-btn" style={{ cursor: 'pointer' }}>
            <IconUpload size={16} />
            <span>Analyze photo</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={handlePhotoUpload}
              disabled={busy}
            />
          </label>
          {hasCamera && !cameraOpen ? (
            <button type="button" className="icon-btn" onClick={() => void openWebcam()} disabled={busy}>
              Use camera
            </button>
          ) : null}
        </div>
      </div>

      {cameraOpen ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <video ref={videoRef} playsInline muted style={{ width: '100%', maxWidth: '320px', borderRadius: '6px' }} />
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn-primary" onClick={() => void captureWebcam()} disabled={busy}>
              {busy ? 'Analyzing...' : 'Capture & score posture'}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                streamRef.current?.getTracks().forEach((t) => t.stop());
                setCameraOpen(false);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <canvas
        ref={canvasRef}
        style={{
          display: resultText ? 'block' : 'none',
          maxWidth: '280px',
          borderRadius: '6px',
          border: '1px solid var(--border-hairline)',
        }}
      />

      {resultText ? (
        <div role="status" style={{ fontSize: '0.82rem', color: 'var(--signal-teal-ink)' }}>
          {resultText} Applied to today&apos;s draft.
        </div>
      ) : null}

      {errorText ? (
        <div role="alert" style={{ fontSize: '0.82rem', color: 'var(--signal-red-ink)' }}>
          {errorText}
        </div>
      ) : null}
    </div>
  );
}
