import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cutoutImage, optimizeImage } from '../../utils/helpers';
import { useScrollLock } from '../../hooks/animationHooks';
import './ProductStage.css';

/**
 * Product page hero: the garment floats under a gold spotlight and leans a
 * little toward the cursor. Clicking it (or "View") opens a full-screen
 * viewer so shoppers can look at every photo properly.
 * Replaces the old flat photo gallery (ProductGallery is kept, unused).
 */
export default function ProductStage({ images = [], productName, onTryOn }) {
  const stageRef = useRef(null);
  const touchX = useRef(null);
  const [active, setActive] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);

  const count = images.length;
  const go = useCallback((i) => setActive(((i % count) + count) % count), [count]);

  // Viewer: keyboard controls + freeze the page behind it.
  useEffect(() => {
    if (!viewerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setViewerOpen(false);
      if (e.key === 'ArrowRight') go(active + 1);
      if (e.key === 'ArrowLeft') go(active - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewerOpen, active, go]);

  useScrollLock(viewerOpen);

  const src = images[active] || images[0];
  if (!src) return null;

  const setTilt = (x, y) => {
    stageRef.current?.style.setProperty('--tilt-x', `${x.toFixed(2)}deg`);
    stageRef.current?.style.setProperty('--tilt-y', `${y.toFixed(2)}deg`);
  };

  const handleStageMove = (e) => {
    if (e.pointerType === 'touch') return;
    const r = stageRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    setTilt(-y * 8, x * 10);
  };

  const handleTouchStart = (e) => {
    touchX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40 && count > 1) go(active + (dx < 0 ? 1 : -1));
  };

  const viewer =
    viewerOpen &&
    createPortal(
      <div
        className="pviewer"
        role="dialog"
        aria-modal="true"
        aria-label={`${productName} photos`}
        data-lenis-prevent
        onClick={() => setViewerOpen(false)}
      >
        <button type="button" className="pviewer-close" onClick={() => setViewerOpen(false)} aria-label="Close">
          &times;
        </button>

        <figure
          className="pviewer-figure"
          onClick={(e) => e.stopPropagation()}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <img key={src} src={optimizeImage(src, 2000)} alt={`${productName}, view ${active + 1}`} />
          {count > 1 && (
            <figcaption>
              {active + 1} / {count}
            </figcaption>
          )}
        </figure>

        {count > 1 && (
          <>
            <button
              type="button"
              className="pviewer-arrow pviewer-arrow--prev"
              onClick={(e) => {
                e.stopPropagation();
                go(active - 1);
              }}
              aria-label="Previous photo"
            >
              &larr;
            </button>
            <button
              type="button"
              className="pviewer-arrow pviewer-arrow--next"
              onClick={(e) => {
                e.stopPropagation();
                go(active + 1);
              }}
              aria-label="Next photo"
            >
              &rarr;
            </button>
            <div className="pviewer-thumbs" onClick={(e) => e.stopPropagation()}>
              {images.map((image, i) => (
                <button
                  key={`${image}-${i}`}
                  type="button"
                  className={`pviewer-thumb ${i === active ? 'is-active' : ''}`}
                  onClick={() => go(i)}
                  aria-label={`Photo ${i + 1}`}
                >
                  <img src={optimizeImage(image, 200)} alt="" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>,
      document.body
    );

  return (
    <div className="pstage">
      {/* Trims the faint white fringe left around cut-out photos */}
      <svg className="pstage-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="pstage-clean" colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="erode" radius="1" result="trimmed" />
          <feComposite in="SourceGraphic" in2="trimmed" operator="in" />
        </filter>
      </svg>

      <div
        className="pstage-stage"
        ref={stageRef}
        onPointerMove={handleStageMove}
        onPointerLeave={() => setTilt(0, 0)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <span className="pstage-beam" aria-hidden="true" />
        <span className="pstage-floor" aria-hidden="true" />
        <span className="pstage-shadow" aria-hidden="true" />

        <button
          type="button"
          className="pstage-piece"
          onClick={() => setViewerOpen(true)}
          aria-label={`View ${productName} full screen`}
        >
          <span className="pstage-float">
            <img
              key={src}
              src={cutoutImage(src, 1200)}
              alt={`${productName}, view ${active + 1}`}
              decoding="async"
              draggable="false"
            />
          </span>
        </button>

        {onTryOn && (
          <button type="button" className="pstage-tryon" onClick={onTryOn}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 4 4 6.5 2.5 11l3 1.2V20h13v-7.8l3-1.2L20 6.5 16 4a4 4 0 0 1-8 0Z" />
            </svg>
            Try it on
          </button>
        )}

        <button type="button" className="pstage-view" onClick={() => setViewerOpen(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
          View
        </button>

        {count > 1 && (
          <span className="pstage-count" aria-hidden="true">
            {active + 1} / {count}
          </span>
        )}
      </div>

      {count > 1 && (
        <div className="pstage-thumbs" role="tablist" aria-label="Product views">
          {images.map((image, i) => (
            <button
              key={`${image}-${i}`}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`View ${i + 1}`}
              className={`pstage-thumb ${i === active ? 'is-active' : ''}`}
              onClick={() => setActive(i)}
            >
              <img src={cutoutImage(image, 200)} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}

      {viewer}
    </div>
  );
}
