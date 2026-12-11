import { useMemo, useRef } from 'react';
import { gsap, useGsapContext } from '../../hooks/animationHooks';
import { useCart } from '../../context/CartContext';
import { useZevonAI } from '../../context/ZevonAIContext';
import DNAMetric from './DNAMetric';
import { buildInsights, knownSizeFromCart, materialLine } from './dnaInsights';
import './ProductDNA.css';

function capitalize(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/-/g, ' ');
}

/**
 * The product's "DNA": the facts (material, weight, fit, colour), then what
 * they mean for you: how it feels, when to wear it in Ghana's weather, which
 * size to take (using sizes you've already picked), and how to care for it.
 */
export default function ProductDNA({ product }) {
  const sectionRef = useRef(null);
  const { items } = useCart();
  const { openWithMessage } = useZevonAI();

  const isAccessory = product.category === 'Accessories';
  const knownSize = useMemo(() => knownSizeFromCart(items, product), [items, product]);
  const insights = useMemo(() => buildInsights(product, { knownSize }), [product, knownSize]);

  const metrics = [
    { label: 'Material', value: materialLine(product) },
    { label: 'Weight', value: product.weightGsm ? `${product.weightGsm} GSM` : null },
    !isAccessory && { label: 'Fit', value: insights.fitLabel },
    !isAccessory &&
      product.silhouette &&
      capitalize(product.silhouette).toLowerCase() !== insights.fitLabel.toLowerCase() && {
        label: 'Silhouette',
        value: capitalize(product.silhouette),
      },
    { label: product.colors?.length > 1 ? 'Colours' : 'Colour', value: product.colors?.join(', ') },
  ].filter((metric) => metric && metric.value);

  useGsapContext(
    () => {
      const trigger = { trigger: sectionRef.current, start: 'top 80%' };
      gsap.from('.dna-metric', { opacity: 0, y: 24, duration: 0.6, stagger: 0.08, ease: 'power2.out', scrollTrigger: trigger });
      gsap.from('.dna-metric-line', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.8,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: trigger,
      });
      gsap.from('.dna-meter-fill', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 1.1,
        stagger: 0.1,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.dna-feel', start: 'top 85%' },
      });
      gsap.from('.dna-card', {
        opacity: 0,
        y: 20,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: { trigger: '.dna-cards', start: 'top 85%' },
      });
    },
    [product.id],
    sectionRef
  );

  if (metrics.length === 0) return null;

  const shortName = product.name.replace(/^(ZÉVON|Jesse Brown)\s+/i, '');

  return (
    <section className="product-dna" ref={sectionRef}>
      <div className="product-dna-header">
        <p className="eyebrow">Product DNA</p>
        <p className="product-dna-code">JB / {String(product.dropNumber || 1).padStart(3, '0')}</p>
      </div>

      <div className="dna-metrics-grid">
        {metrics.map((metric) => (
          <DNAMetric key={metric.label} label={metric.label} value={metric.value} />
        ))}
      </div>

      {insights.meters.length > 0 && (
        <div className="dna-feel">
          <p className="dna-sub">How it feels</p>
          <ul className="dna-meters">
            {insights.meters.map((m) => (
              <li key={m.key} className="dna-meter">
                <div className="dna-meter-head">
                  <span>{m.label}</span>
                  <span className="dna-meter-ends">
                    {m.value < 40 ? m.low : m.value > 60 ? m.high : 'Balanced'}
                  </span>
                </div>
                <div
                  className="dna-meter-track"
                  role="meter"
                  aria-label={m.label}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={m.value}
                  aria-valuetext={`${m.value < 40 ? m.low : m.value > 60 ? m.high : 'Balanced'}`}
                >
                  <span className="dna-meter-fill" style={{ width: `${m.value}%` }} />
                </div>
                <div className="dna-meter-scale" aria-hidden="true">
                  <span>{m.low}</span>
                  <span>{m.high}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="dna-cards">
        {insights.climate && (
          <article className="dna-card">
            <p className="dna-card-label">When to wear it</p>
            <p className="dna-card-tag serif">{insights.climate.tag}</p>
            <p>{insights.climate.text}</p>
            {insights.climate.season && <p className="dna-card-note">{insights.climate.season}</p>}
          </article>
        )}

        {insights.size && (
          <article className="dna-card">
            <p className="dna-card-label">Your size</p>
            <p className="dna-card-tag serif">{insights.fitLabel}</p>
            {insights.size.personal && <p className="dna-card-note is-personal">{insights.size.personal}</p>}
            <p>{insights.size.text}</p>
          </article>
        )}

        {insights.care && (
          <article className="dna-card">
            <p className="dna-card-label">Care</p>
            <ul className="dna-care">
              {insights.care.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        )}
      </div>

      <button
        type="button"
        className="dna-ask"
        onClick={() => openWithMessage(`How should I style the ${shortName}, and what size should I take?`)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.5c.6 3.2 1.4 5.3 2.6 6.4 1.1 1.2 3.2 2 6.4 2.6-3.2.6-5.3 1.4-6.4 2.6-1.2 1.1-2 3.2-2.6 6.4-.6-3.2-1.4-5.3-2.6-6.4-1.1-1.2-3.2-2-6.4-2.6 3.2-.6 5.3-1.4 6.4-2.6 1.2-1.1 2-3.2 2.6-6.4z" />
        </svg>
        Ask JB Stylist how to wear it
      </button>
    </section>
  );
}
