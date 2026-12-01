import { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useProducts } from '../../context/ProductsContext';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { cutoutImage, formatPrice } from '../../utils/helpers';
import { gsap, useGsapContext } from '../../hooks/animationHooks';
import './ProductStory.css';

// Fabric weight scale shown on the meter (grams per square metre).
const GSM_MIN = 120;
const GSM_MAX = 560;

const FIT_STEPS = ['Fitted', 'Regular', 'Relaxed', 'Oversized'];

/** Map the admin's free-text silhouette onto the four-step fit scale. */
function fitIndex(silhouette = '') {
  const s = silhouette.toLowerCase();
  if (/(oversized|boxy|wide)/.test(s)) return 3;
  if (/(relaxed|loose|baggy)/.test(s)) return 2;
  if (/(fitted|slim|skinny|streamlined|tailored)/.test(s)) return 0;
  return 1;
}

function fitAdvice(fit = '') {
  const f = fit.toLowerCase();
  if (f.includes('relaxed')) return 'Cut with room to move. Take your usual size, or size down for a closer fit.';
  if (f.includes('tailored') || f.includes('slim')) return "Cut close to the body. If you're between sizes, size up.";
  if (f.includes('small')) return 'Runs a little small. We recommend one size up.';
  if (f.includes('large') || f.includes('big')) return 'Runs a little large. We recommend one size down.';
  return 'Fits true to size. Take your usual size.';
}

function weightWords(gsm) {
  if (gsm >= 400) return { tier: 'Heavyweight', feel: 'Dense and structured. Holds its shape and gets better with every wash.' };
  if (gsm >= 250) return { tier: 'Midweight', feel: 'Substantial without the bulk. An all-season weight.' };
  return { tier: 'Lightweight', feel: 'Soft and breathable. Made for warm days and easy layering.' };
}

/** A simple tee outline whose body widens from fitted to oversized. */
function FitShape({ step }) {
  const w = [30, 36, 42, 50][step];
  const x = 50 - w / 2;
  const sleeve = 10 + step * 2;
  return (
    <svg viewBox="0 0 100 90" aria-hidden="true">
      <path
        d={`M${x} 18 L${x - sleeve} 30 L${x - sleeve + 6} 44 L${x} 38 L${x} 84 L${x + w} 84 L${x + w} 38 L${x + w + sleeve - 6} 44 L${x + w + sleeve} 30 L${x + w} 18 Q50 28 ${x} 18 Z`}
      />
    </svg>
  );
}

/**
 * Below the product hero: the piece told as three short chapters (fabric,
 * fit, and what to wear it with) rather than a spec sheet.
 */
export default function ProductStory({ product }) {
  const sectionRef = useRef(null);
  const { products } = useProducts();
  const { addItem } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [added, setAdded] = useState({});

  const isAccessory = product.category === 'Accessories';
  const material = product.details?.[0];
  const gsm = product.weightGsm;
  const weight = gsm ? weightWords(gsm) : null;
  const meter = gsm ? Math.min(100, Math.max(0, ((gsm - GSM_MIN) / (GSM_MAX - GSM_MIN)) * 100)) : 0;
  const fitStep = fitIndex(product.silhouette);

  // Pieces from other categories that suit the same person and mood.
  const pairings = useMemo(() => {
    const gender = product.gender || 'men';
    const moods = new Set(product.moodTags || []);
    return products
      .filter((p) => p.id !== product.id && p.category !== product.category)
      .filter((p) => {
        const g = p.gender || 'men';
        return g === gender || g === 'unisex' || gender === 'unisex';
      })
      .map((p) => ({ p, score: (p.moodTags || []).filter((t) => moods.has(t)).length }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ p }) => p);
  }, [products, product]);

  const lookTotal = pairings.reduce((sum, p) => sum + p.price, 0);

  const addPiece = (piece) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    addItem(piece, { size: piece.sizes?.[0] || '', color: piece.colors?.[0] || '', quantity: 1 });
    setAdded((prev) => ({ ...prev, [piece.id]: true }));
  };

  const addAll = () => pairings.forEach((piece) => !added[piece.id] && addPiece(piece));

  useGsapContext(
    () => {
      gsap.utils.toArray('.story-chapter').forEach((chapter) => {
        gsap.from(chapter.querySelectorAll('.story-reveal'), {
          opacity: 0,
          y: 28,
          duration: 0.9,
          stagger: 0.1,
          ease: 'power2.out',
          scrollTrigger: { trigger: chapter, start: 'top 80%' },
        });
      });
      const fill = sectionRef.current?.querySelector('.story-meter-fill');
      if (fill) {
        gsap.from(fill, {
          scaleX: 0,
          duration: 1.4,
          ease: 'power3.out',
          scrollTrigger: { trigger: fill, start: 'top 85%' },
        });
      }
    },
    [product.id, pairings.length],
    sectionRef
  );

  let chapterNo = 0;
  const nextNo = () => String(++chapterNo).padStart(2, '0');

  return (
    <section className="story" ref={sectionRef} aria-label="About this piece">
      {(material || weight) && (
        <article className="story-chapter">
          <header className="story-label story-reveal">
            <span className="story-no">{nextNo()}</span>
            <h2 className="serif">The Fabric</h2>
          </header>
          <div className="story-body">
            {material && <p className="story-lead serif story-reveal">{material}</p>}
            {weight && (
              <>
                <div className="story-meter story-reveal">
                  <div className="story-meter-track">
                    <span className="story-meter-fill" style={{ width: `${meter}%` }} />
                    <span className="story-meter-dot" style={{ left: `${meter}%` }}>
                      <span>{gsm} GSM</span>
                    </span>
                  </div>
                  <div className="story-meter-scale">
                    <span>Light</span>
                    <span>Mid</span>
                    <span>Heavy</span>
                  </div>
                </div>
                <p className="story-text story-reveal">
                  <strong>{weight.tier}.</strong> {weight.feel}
                </p>
              </>
            )}
            {product.details?.length > 1 && (
              <ul className="story-facts story-reveal">
                {product.details.slice(1).map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        </article>
      )}

      {!isAccessory && (
        <article className="story-chapter">
          <header className="story-label story-reveal">
            <span className="story-no">{nextNo()}</span>
            <h2 className="serif">The Fit</h2>
          </header>
          <div className="story-body">
            <div className="story-fit story-reveal" role="img" aria-label={`Fit: ${FIT_STEPS[fitStep]}`}>
              {FIT_STEPS.map((label, i) => (
                <div key={label} className={`story-fit-step ${i === fitStep ? 'is-active' : ''}`}>
                  <FitShape step={i} />
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <p className="story-text story-reveal">
              <strong>{FIT_STEPS[fitStep]} fit.</strong> {fitAdvice(product.fit)}
            </p>
          </div>
        </article>
      )}

      {pairings.length > 0 && (
        <article className="story-chapter">
          <header className="story-label story-reveal">
            <span className="story-no">{nextNo()}</span>
            <h2 className="serif">Wear it with</h2>
          </header>
          <div className="story-body">
            <div className="story-pairs">
              {pairings.map((piece) => (
                <div key={piece.id} className="story-pair story-reveal">
                  <Link to={`/product/${piece.slug}`} className="story-pair-media">
                    <img src={cutoutImage(piece.images?.[0], 400)} alt={piece.name} loading="lazy" decoding="async" />
                  </Link>
                  <div className="story-pair-info">
                    <Link to={`/product/${piece.slug}`} className="serif">
                      {piece.name}
                    </Link>
                    <span>{formatPrice(piece.price, piece.currency)}</span>
                  </div>
                  <button
                    type="button"
                    className={`story-pair-add ${added[piece.id] ? 'is-added' : ''}`}
                    onClick={() => addPiece(piece)}
                    disabled={added[piece.id]}
                  >
                    {added[piece.id] ? 'Added ✓' : '+ Add'}
                  </button>
                </div>
              ))}
            </div>
            {pairings.length > 1 && (
              <button type="button" className="story-addall story-reveal" onClick={addAll}>
                Add the full look · {formatPrice(lookTotal, product.currency)}
              </button>
            )}
          </div>
        </article>
      )}
    </section>
  );
}
