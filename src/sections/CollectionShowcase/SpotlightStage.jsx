import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../context/ProductsContext';
import { cutoutImage, formatPrice } from '../../utils/helpers';
import { gsap, useGsapContext } from '../../hooks/animationHooks';
import './SpotlightStage.css';

const MAX_ITEMS = 8;
const AUTO_ADVANCE_MS = 6000;

const pad = (n) => String(n).padStart(2, '0');

function hasRealPhoto(product) {
  const src = product.images?.[0];
  return Boolean(src) && src.includes('res.cloudinary.com');
}

/** "Jesse Brown HEAVYWEIGHT HOODIE" -> "Heavyweight Hoodie" */
function displayName(name) {
  return name
    .replace(/^(ZÉVON|Jesse Brown)\s+/i, '')
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

function shortDescription(text = '') {
  const firstSentence = text.split(/(?<=\.)\s/)[0];
  return firstSentence.length > 150 ? `${firstSentence.slice(0, 147).trimEnd()}…` : firstSentence;
}

/**
 * New Arrivals — "the spotlight stage".
 * One piece floats centre-stage under a warm gold light; the rest wait in a
 * thumbnail strip. Pieces rotate on their own every few seconds (paused while
 * the visitor is interacting), and the floating piece leans gently toward
 * the cursor.
 */
export default function SpotlightStage() {
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const touchX = useRef(null);
  const { products } = useProducts();
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const items = useMemo(() => {
    const withPhotos = products.filter(hasRealPhoto);
    return (withPhotos.length >= 3 ? withPhotos : products).slice(0, MAX_ITEMS);
  }, [products]);

  const count = items.length;
  const current = items[Math.min(active, Math.max(count - 1, 0))];

  const go = useCallback(
    (index) => {
      const next = ((index % count) + count) % count;
      if (next === active) return;
      setPrevious(active);
      setActive(next);
    },
    [count, active]
  );

  // Only auto-advance while the section is actually on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [count]);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (count < 2 || isPaused || !isVisible || reduceMotion) return undefined;
    const id = setTimeout(() => go(active + 1), AUTO_ADVANCE_MS);
    return () => clearTimeout(id);
  }, [active, count, isPaused, isVisible, go]);

  useGsapContext(
    () => {
      if (count === 0) return;
      gsap.from('.spotlight-info > *, .spotlight-thumbs', {
        opacity: 0,
        y: 24,
        duration: 0.9,
        stagger: 0.07,
        ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 70%' },
      });
      gsap.from('.spotlight-stage', {
        opacity: 0,
        scale: 0.94,
        duration: 1.3,
        ease: 'power3.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 70%' },
      });
    },
    [count],
    sectionRef
  );

  // Lean toward the cursor — written straight to CSS variables, no re-render.
  const handlePointerMove = (e) => {
    const stage = stageRef.current;
    if (!stage || e.pointerType === 'touch') return;
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    stage.style.setProperty('--tilt-x', `${(-y * 8).toFixed(2)}deg`);
    stage.style.setProperty('--tilt-y', `${(x * 10).toFixed(2)}deg`);
  };

  const resetTilt = () => {
    stageRef.current?.style.setProperty('--tilt-x', '0deg');
    stageRef.current?.style.setProperty('--tilt-y', '0deg');
  };

  const handleTouchStart = (e) => {
    touchX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
  };

  if (count === 0) return null;

  const colorLine = current.colors?.[0] ? `in ${current.colors[0]}` : current.category;

  return (
    <section
      id="collection-showcase"
      className="spotlight"
      ref={sectionRef}
      aria-label="New arrivals"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div className="spotlight-inner">
        <div className="spotlight-info">
          <p className="eyebrow">New Arrivals</p>

          <div className="spotlight-copy" key={current.id} aria-live="polite">
            <p className="spotlight-count">
              {pad(active + 1)} <span>/ {pad(count)}</span>
            </p>
            <h2 className="spotlight-title serif">
              <span>{displayName(current.name)}</span>
              <em>{colorLine}</em>
            </h2>
            <span className="spotlight-rule" aria-hidden="true" />
            <p className="spotlight-desc">{shortDescription(current.description)}</p>
            <p className="spotlight-price">{formatPrice(current.price, current.currency)}</p>
          </div>

          <div className="spotlight-actions">
            <Link to={`/product/${current.slug}`} className="spotlight-cta">
              View piece
            </Link>
            <div className="spotlight-arrows">
              <button type="button" onClick={() => go(active - 1)} aria-label="Previous piece">
                &larr;
              </button>
              <button type="button" onClick={() => go(active + 1)} aria-label="Next piece">
                &rarr;
              </button>
            </div>
          </div>

          <div className="spotlight-thumbs" role="tablist" aria-label="Choose a piece">
            {items.map((product, i) => (
              <button
                key={product.id}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={displayName(product.name)}
                className={`spotlight-thumb ${i === active ? 'is-active' : ''}`}
                onClick={() => go(i)}
              >
                <img src={cutoutImage(product.images[0], 200)} alt="" loading="lazy" decoding="async" />
                {i === active && !isPaused && isVisible && (
                  <span
                    className="spotlight-thumb-timer"
                    key={`${active}-timer`}
                    style={{ animationDuration: `${AUTO_ADVANCE_MS}ms` }}
                    aria-hidden="true"
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        <div
          className="spotlight-stage"
          ref={stageRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={resetTilt}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <span className="spotlight-numeral" key={`n-${active}`} aria-hidden="true">
            {pad(active + 1)}
          </span>
          <span className="spotlight-beam" aria-hidden="true" />
          <span className="spotlight-floor" aria-hidden="true" />

          {items.map((product, i) => {
            const state = i === active ? 'is-active' : i === previous ? 'is-leaving' : '';
            return (
              <Link
                key={product.id}
                to={`/product/${product.slug}`}
                className={`spotlight-piece ${state}`}
                aria-hidden={i !== active}
                tabIndex={i === active ? 0 : -1}
              >
                <span className="spotlight-float">
                  <img
                    src={cutoutImage(product.images[0], 1000)}
                    alt={i === active ? displayName(product.name) : ''}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable="false"
                  />
                </span>
              </Link>
            );
          })}

          <span className="spotlight-shadow" aria-hidden="true" />
        </div>
      </div>

      <Link to="/collection" className="spotlight-all">
        View the full collection &rarr;
      </Link>
    </section>
  );
}
