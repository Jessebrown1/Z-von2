import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../context/ProductsContext';
import { cutoutImage, formatPrice } from '../../utils/helpers';
import { gsap, useGsapContext, useIsMobile } from '../../hooks/animationHooks';
import './CollectionShowcase.css';

// The previous "Spotlight stage" design is kept in SpotlightStage.jsx — swap
// it back in via this folder's index.js if you want to return to it.

const MAX_ITEMS = 8;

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

/**
 * New Arrivals — horizontal scroll gallery.
 * Desktop: the section pins and vertical scrolling slides a row of tall
 * product panels sideways, with each garment and its big outlined number
 * drifting at different speeds for depth. Mobile / reduced motion: a native
 * swipeable row with snap points.
 */
export default function CollectionShowcase() {
  const sectionRef = useRef(null);
  const pinRef = useRef(null);
  const trackRef = useRef(null);
  const progressRef = useRef(null);
  const counterRef = useRef(null);
  const { products } = useProducts();
  const isMobile = useIsMobile(900);

  const items = useMemo(() => {
    const withPhotos = products.filter(hasRealPhoto);
    return (withPhotos.length >= 3 ? withPhotos : products).slice(0, MAX_ITEMS);
  }, [products]);

  const count = items.length;

  useGsapContext(
    () => {
      if (count === 0) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      gsap.from('.hgallery-head > *', {
        opacity: 0,
        y: 24,
        duration: 0.9,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 75%' },
      });

      if (isMobile || reduceMotion) return;

      const track = trackRef.current;
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);

      const slide = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: pinRef.current,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.8,
          refreshPriority: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (progressRef.current) progressRef.current.style.transform = `scaleX(${self.progress})`;
            if (counterRef.current) {
              const n = Math.min(count, Math.max(1, Math.round(self.progress * (count - 1)) + 1));
              counterRef.current.textContent = pad(n);
            }
          },
        },
      });

      // Depth: garments drift one way, numerals the other, as each panel
      // crosses the screen.
      gsap.utils.toArray('.hgallery-panel').forEach((panel) => {
        const scrollTrigger = {
          trigger: panel,
          containerAnimation: slide,
          start: 'left right',
          end: 'right left',
          scrub: true,
        };
        gsap.fromTo(panel.querySelector('.hgallery-media img'), { xPercent: -10 }, { xPercent: 10, ease: 'none', scrollTrigger });
        gsap.fromTo(panel.querySelector('.hgallery-numeral'), { xPercent: 30 }, { xPercent: -30, ease: 'none', scrollTrigger });
      });
    },
    [count, isMobile],
    sectionRef
  );

  if (count === 0) return null;

  return (
    <section id="collection-showcase" className="hgallery" ref={sectionRef} aria-label="New arrivals">
      {/* Shaves ~1px off each cut-out's outline, removing the faint white
          fringe left from the photo's studio background (visible on dark). */}
      <svg className="hgallery-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="cutout-clean" colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="erode" radius="1" result="trimmed" />
          <feComposite in="SourceGraphic" in2="trimmed" operator="in" />
        </filter>
      </svg>
      <div className="hgallery-pin" ref={pinRef}>
        <header className="hgallery-head">
          <p className="eyebrow">New Arrivals</p>
          <p className="hgallery-counter" aria-hidden="true">
            <span ref={counterRef}>01</span> / {pad(count)}
          </p>
        </header>

        <div className="hgallery-viewport">
          <div className="hgallery-track" ref={trackRef}>
            <div className="hgallery-intro">
              <h2 className="serif">
                The New
                <br />
                <em>Season.</em>
              </h2>
              <p>Fresh pieces, made for every day. Scroll through the latest drop and find your next favourite.</p>
              <span className="hgallery-hint" aria-hidden="true">
                {isMobile ? 'Swipe' : 'Scroll'} <span>&rarr;</span>
              </span>
            </div>

            {items.map((product, i) => (
              <Link key={product.id} to={`/product/${product.slug}`} className="hgallery-panel">
                <span className="hgallery-numeral" aria-hidden="true">
                  {pad(i + 1)}
                </span>
                <div className="hgallery-media">
                  <img
                    src={cutoutImage(product.images[0], 900)}
                    alt={displayName(product.name)}
                    loading={i < 2 ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable="false"
                  />
                </div>
                <div className="hgallery-meta">
                  <p className="hgallery-category">{product.category}</p>
                  <h3 className="serif">{displayName(product.name)}</h3>
                  <div className="hgallery-meta-row">
                    <span className="hgallery-price">{formatPrice(product.price, product.currency)}</span>
                    <span className="hgallery-view">View &rarr;</span>
                  </div>
                </div>
              </Link>
            ))}

            <Link to="/collection" className="hgallery-end">
              <span className="serif">
                View the
                <br />
                <em>full collection</em>
              </span>
              <span className="hgallery-end-arrow" aria-hidden="true">
                &rarr;
              </span>
            </Link>
          </div>
        </div>

        <div className="hgallery-progress" aria-hidden="true">
          <span ref={progressRef} />
        </div>
      </div>
    </section>
  );
}
