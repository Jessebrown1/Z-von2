import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useProducts } from '../../context/ProductsContext';
import { formatPrice, tryOnImage } from '../../utils/helpers';
import {
  canTryOn,
  computeFit,
  createFitSmoother,
  drawForearmsOnTop,
  drawGarment,
  lightFactor,
  profileFor,
  sceneBrightness,
} from './poseFit';
import { useScrollLock } from '../../hooks/animationHooks';
import './TryOn.css';

// Google's free MediaPipe body tracking. Runs entirely in the shopper's
// browser: photos and camera frames never leave their device.
const MP_VERSION = '0.10.21';
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
// Live camera uses the fast "lite" model; photos use the more accurate "full"
// model, since there's only one frame to read and accuracy matters more.
const MODEL_URLS = {
  VIDEO: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  IMAGE: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
};
const MAX_PHOTO_SIDE = 1400;

async function createLandmarker(runningMode) {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL_URLS[runningMode], delegate },
    runningMode,
    numPoses: 1,
    minPoseDetectionConfidence: 0.55,
    minPosePresenceConfidence: 0.55,
    minTrackingConfidence: 0.5,
  });
  try {
    return await PoseLandmarker.createFromOptions(fileset, options('GPU'));
  } catch {
    return PoseLandmarker.createFromOptions(fileset, options('CPU'));
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Full-screen "Try it on" mirror. Shoppers use their camera (live) or upload
 * a photo; the garment is placed on their body from their shoulders/hips,
 * then they can fine-tune size and position by hand and save a picture.
 */
export default function TryOn({ product, onClose }) {
  const { products } = useProducts();
  const [mode, setMode] = useState('choose'); // choose | camera | photo
  const [status, setStatus] = useState('idle'); // idle | loading | ready | nobody | error
  const [error, setError] = useState('');
  const [pieceId, setPieceId] = useState(product.id);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ dx: 0, dy: 0 });
  const [facing, setFacing] = useState('user');
  const [photo, setPhoto] = useState(null);
  const [comparing, setComparing] = useState(false);

  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const fileRef = useRef(null);
  // one landmarker per mode: { VIDEO, IMAGE } (built on first use)
  const landmarkerRef = useRef({});
  const landmarkerPromiseRef = useRef({});
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const garmentRef = useRef(null);
  const fitRef = useRef(null);
  const landmarksRef = useRef(null);
  const smootherRef = useRef(createFitSmoother());
  const lightRef = useRef(1);
  const lastSeenRef = useRef(0);
  const tweaksRef = useRef({ scale: 1, dx: 0, dy: 0 });
  const comparingRef = useRef(false);
  const dragRef = useRef(null);
  const pointersRef = useRef(new Map());
  const pinchRef = useRef(null);

  const pieces = useMemo(() => {
    const tryable = products.filter(canTryOn);
    const current = tryable.find((p) => p.id === product.id) || product;
    return [current, ...tryable.filter((p) => p.id !== current.id)];
  }, [products, product]);

  useScrollLock(true);

  const piece = pieces.find((p) => p.id === pieceId) || pieces[0];
  const profile = profileFor(piece);

  tweaksRef.current = { scale, dx: offset.dx, dy: offset.dy };
  comparingRef.current = comparing;
  // the live camera loop reads the current piece's fit profile from here,
  // so switching pieces doesn't restart the camera
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // ---- body tracking model (loaded once, on first use) ----
  const ensureLandmarker = useCallback((runningMode = 'VIDEO', { quiet = false } = {}) => {
    if (landmarkerRef.current[runningMode]) return Promise.resolve(landmarkerRef.current[runningMode]);
    if (!quiet) setStatus('loading');
    if (!landmarkerPromiseRef.current[runningMode]) {
      landmarkerPromiseRef.current[runningMode] = createLandmarker(runningMode)
        .then((lm) => {
          landmarkerRef.current[runningMode] = lm;
          return lm;
        })
        .catch((err) => {
          landmarkerPromiseRef.current[runningMode] = null; // allow a retry
          throw err;
        });
    }
    return landmarkerPromiseRef.current[runningMode];
  }, []);

  const garmentAspect = () => {
    const img = garmentRef.current;
    return img ? img.naturalHeight / img.naturalWidth : 1.2;
  };

  // ---- garment image for the selected piece ----
  useEffect(() => {
    let cancelled = false;
    garmentRef.current = null;
    loadImage(tryOnImage(piece.images[0]))
      .then((img) => {
        if (!cancelled) {
          garmentRef.current = img;
          if (mode === 'photo') renderPhoto();
        }
      })
      .catch(() => !cancelled && setError("We couldn't load this piece's photo."));
    setScale(1);
    setOffset({ dx: 0, dy: 0 });
    fitRef.current = null;
    smootherRef.current.reset();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [piece.id]);

  // ---- photo mode: detect once, redraw whenever tweaks change ----
  const renderPhoto = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !photo) return;
    const ctx = canvas.getContext('2d');
    const paint = (c) => c.drawImage(photo.img, 0, 0, canvas.width, canvas.height);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paint(ctx);
    if (comparingRef.current) return;
    const fit = computeFit(photo.landmarks, profileFor(piece), canvas.width, canvas.height, false, garmentAspect());
    if (!fit) return;
    const light = lightFactor(sceneBrightness(canvas, fit));
    drawGarment(ctx, garmentRef.current, fit, tweaksRef.current, light);
    drawForearmsOnTop(ctx, photo.landmarks, canvas.width, canvas.height, false, fit, paint);
  }, [photo, piece]);

  useEffect(() => {
    if (mode === 'photo') renderPhoto();
  }, [mode, renderPhoto, scale, offset, comparing]);

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    stopCamera();
    setMode('photo');
    try {
      const url = URL.createObjectURL(file);
      const img = await loadImage(url);
      // Prefer the accurate photo model; if it's still downloading after a
      // few seconds, read the photo with the camera model instead of waiting.
      let lm = landmarkerRef.current.IMAGE;
      let borrowed = null;
      if (!lm) {
        setStatus('loading');
        lm = await Promise.race([
          ensureLandmarker('IMAGE', { quiet: true }).catch(() => null),
          new Promise((r) => setTimeout(() => r(null), 3500)),
        ]);
      }
      if (!lm) {
        borrowed = await ensureLandmarker('VIDEO');
        await borrowed.setOptions({ runningMode: 'IMAGE' });
        lm = borrowed;
      }
      const ratio = Math.min(1, MAX_PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = canvasRef.current;
      canvas.width = Math.round(img.naturalWidth * ratio);
      canvas.height = Math.round(img.naturalHeight * ratio);
      const result = lm.detect(img);
      const landmarks = result.landmarks?.[0] || null;
      if (borrowed) await borrowed.setOptions({ runningMode: 'VIDEO' });
      setPhoto({ img, landmarks, url });
      setStatus(landmarks ? 'ready' : 'nobody');
    } catch {
      setStatus('error');
      setError("Something went wrong reading that photo. Try another one.");
    }
  };

  // ---- camera mode: live loop ----
  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(
    async (facingMode = facing) => {
      setError('');
      setPhoto(null);
      setMode('camera');
      stopCamera();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        const lm = await ensureLandmarker('VIDEO');
        setStatus('ready');
        fitRef.current = null;
        smootherRef.current.reset();
        let frame = 0;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const mirror = facingMode === 'user';
        let lastTime = -1;

        const loop = () => {
          if (!streamRef.current) return;
          const W = video.videoWidth;
          const H = video.videoHeight;
          if (W && H) {
            if (canvas.width !== W || canvas.height !== H) {
              canvas.width = W;
              canvas.height = H;
            }
            const paint = (c) => {
              c.save();
              if (mirror) {
                c.translate(W, 0);
                c.scale(-1, 1);
              }
              c.drawImage(video, 0, 0, W, H);
              c.restore();
            };
            paint(ctx);

            const now = performance.now();
            if (video.currentTime !== lastTime) {
              lastTime = video.currentTime;
              const result = lm.detectForVideo(video, now);
              const landmarks = result.landmarks?.[0];
              const target = computeFit(landmarks, profileRef.current, W, H, mirror, garmentAspect());
              if (target) {
                fitRef.current = smootherRef.current.smooth(target, now);
                landmarksRef.current = landmarks;
                lastSeenRef.current = now;
              }
            }
            const visible = now - lastSeenRef.current < 600;
            setStatus((s) => (visible ? (s === 'nobody' ? 'ready' : s) : s === 'ready' ? 'nobody' : s));
            if (visible && !comparingRef.current) {
              // re-read the room's light a few times a second, eased so it never flickers
              if (frame++ % 8 === 0) {
                const target = lightFactor(sceneBrightness(canvas, fitRef.current));
                lightRef.current += (target - lightRef.current) * 0.3;
              }
              drawGarment(ctx, garmentRef.current, fitRef.current, tweaksRef.current, lightRef.current);
              drawForearmsOnTop(ctx, landmarksRef.current, W, H, mirror, fitRef.current, paint);
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };
        loop();
      } catch (err) {
        stopCamera();
        setStatus('error');
        setError(
          err?.name === 'NotAllowedError'
            ? 'Camera access was blocked. Allow it in your browser settings, or upload a photo instead.'
            : err?.name === 'NotFoundError'
              ? "We couldn't find a camera on this device. Upload a photo instead."
              : "The camera couldn't start. Try again, or upload a photo instead."
        );
      }
    },
    [facing, ensureLandmarker, stopCamera]
  );

  // Start downloading body tracking as soon as the mirror opens, while the
  // shopper is still choosing camera or photo, so it's ready sooner.
  useEffect(() => {
    ensureLandmarker('VIDEO')
      .then(() => {
        setStatus((s) => (s === 'loading' ? 'idle' : s));
        // then fetch the photo model quietly, so a photo upload is quick too
        ensureLandmarker('IMAGE', { quiet: true }).catch(() => {});
      })
      .catch(() => {});
  }, [ensureLandmarker]);

  // ---- open/close housekeeping ----
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopCamera();
      Object.values(landmarkerRef.current).forEach((lm) => lm?.close?.());
      landmarkerRef.current = {};
      landmarkerPromiseRef.current = {};
    };
  }, [onClose, stopCamera]);

  useEffect(() => () => photo?.url && URL.revokeObjectURL(photo.url), [photo]);

  // ---- drag to move, pinch with two fingers to resize ----
  const bodyRef = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return mode === 'camera'
      ? fitRef.current?.ref
      : computeFit(photo?.landmarks, profile, canvas.width, canvas.height, false, garmentAspect())?.ref;
  };

  const onPointerDown = (e) => {
    if (mode === 'choose') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = { d: Math.hypot(a.x - b.x, a.y - b.y), scale };
      dragRef.current = null;
    } else {
      dragRef.current = { x: e.clientX, y: e.clientY, start: { ...offset } };
    }
  };

  const onPointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchRef.current && pointersRef.current.size >= 2) {
      const [a, b] = [...pointersRef.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const next = pinchRef.current.scale * (d / (pinchRef.current.d || d));
      setScale(Math.min(1.4, Math.max(0.7, next)));
      return;
    }
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    const ref = bodyRef();
    if (!drag || !canvas || !ref) return;
    const rect = canvas.getBoundingClientRect();
    const k = canvas.width / rect.width / ref;
    setOffset({ dx: drag.start.dx + (e.clientX - drag.x) * k, dy: drag.start.dy + (e.clientY - drag.y) * k });
  };

  const onPointerUp = (e) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 0) dragRef.current = null;
  };

  const startCompare = () => setComparing(true);
  const endCompare = () => setComparing(false);

  // ---- save / share ----
  const savePicture = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `jesse-brown-try-on-${piece.slug}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `${piece.name} on me` });
          return;
        } catch {
          /* cancelled: fall back to download */
        }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  };

  const flipCamera = () => {
    const next = facing === 'user' ? 'environment' : 'user';
    setFacing(next);
    startCamera(next);
  };

  const showStage = mode !== 'choose';

  return createPortal(
    <div className="tryon" role="dialog" aria-modal="true" aria-label="Try it on" data-lenis-prevent>
      <header className="tryon-bar">
        <div>
          <p className="tryon-eyebrow">Try it on</p>
          <p className="tryon-title serif">{piece.name}</p>
        </div>
        <button type="button" className="tryon-close" onClick={onClose} aria-label="Close try on">
          &times;
        </button>
      </header>

      <div className="tryon-main">
        {!showStage && (
          <div className="tryon-start">
            <h2 className="serif">
              See it on <em>you.</em>
            </h2>
            <p>Stand back so your shoulders and hips are in the frame. Good light helps.</p>
            <div className="tryon-start-buttons">
              <button type="button" className="tryon-big" onClick={() => startCamera()}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 8h3l2-3h8l2 3h3v11H3z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                Use camera
              </button>
              <button type="button" className="tryon-big" onClick={() => fileRef.current?.click()}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <circle cx="9" cy="10" r="2" />
                  <path d="m21 16-5-5-9 9" />
                </svg>
                Upload a photo
              </button>
            </div>
            <p className="tryon-privacy">Your camera and photos stay on your device. Nothing is uploaded.</p>
          </div>
        )}

        <div className={`tryon-stage ${showStage ? 'is-on' : ''}`}>
          <video ref={videoRef} className="tryon-video" playsInline muted />
          <canvas
            ref={canvasRef}
            className="tryon-canvas"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
          {showStage && status === 'loading' && <p className="tryon-chip">Getting the mirror ready…</p>}
          {showStage && status === 'nobody' && (
            <p className="tryon-chip">
              {profile?.anchor === 'hips'
                ? 'Step back so we can see your hips.'
                : 'Step back so we can see your shoulders.'}
            </p>
          )}
        </div>

        {error && <p className="tryon-error">{error}</p>}
      </div>

      {showStage && (
        <div className="tryon-controls">
          <label className="tryon-size">
            <span>Size</span>
            <input
              type="range"
              min="0.7"
              max="1.4"
              step="0.01"
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
            />
          </label>
          <p className="tryon-hint">Drag to move · pinch to resize</p>
          <div className="tryon-actions">
            <button
              type="button"
              className="tryon-btn"
              onClick={() => {
                setScale(1);
                setOffset({ dx: 0, dy: 0 });
              }}
            >
              Reset
            </button>
            {mode === 'camera' ? (
              <button type="button" className="tryon-btn" onClick={flipCamera}>
                Flip camera
              </button>
            ) : (
              <button type="button" className="tryon-btn" onClick={() => fileRef.current?.click()}>
                New photo
              </button>
            )}
            <button
              type="button"
              className="tryon-btn"
              onClick={() => (mode === 'camera' ? fileRef.current?.click() : startCamera())}
            >
              {mode === 'camera' ? 'Use a photo' : 'Use camera'}
            </button>
            <button
              type="button"
              className={`tryon-btn ${comparing ? 'is-on' : ''}`}
              onPointerDown={startCompare}
              onPointerUp={endCompare}
              onPointerLeave={endCompare}
              onPointerCancel={endCompare}
              onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && startCompare()}
              onKeyUp={endCompare}
              aria-pressed={comparing}
            >
              Hold to compare
            </button>
            <button type="button" className="tryon-btn tryon-btn--gold" onClick={savePicture} disabled={status !== 'ready'}>
              Save picture
            </button>
          </div>
        </div>
      )}

      {pieces.length > 1 && (
        <div className="tryon-pieces" role="tablist" aria-label="Choose a piece">
          {pieces.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === piece.id}
              className={`tryon-piece ${p.id === piece.id ? 'is-active' : ''}`}
              onClick={() => setPieceId(p.id)}
              title={`${p.name} · ${formatPrice(p.price, p.currency)}`}
            >
              <img src={tryOnImage(p.images[0], 160)} alt={p.name} loading="lazy" />
            </button>
          ))}
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>,
    document.body
  );
}
