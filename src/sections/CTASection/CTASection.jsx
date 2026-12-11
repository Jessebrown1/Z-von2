import { useRef } from 'react';
import { gsap, useGsapContext } from '../../hooks/animationHooks';
import './CTASection.css';

/**
 * "Why Jesse Brown" — the store's promises, shown just before the footer.
 * (Replaces the old "Everyday Essentials" image panel; the file keeps its
 * CTASection name so the home page import stays the same.)
 */
const PROMISES = [
  {
    title: 'Free delivery in Ghana',
    detail: 'On orders over GHS 800. Arrives in 2 to 4 business days.',
    icon: (
      <>
        <path d="M3 6.5h11v9H3z" />
        <path d="M14 9.5h4l3 3v3h-7" />
        <circle cx="7" cy="17.5" r="1.8" />
        <circle cx="17.5" cy="17.5" r="1.8" />
      </>
    ),
  },
  {
    title: '14-day returns',
    detail: 'Changed your mind? Send unworn pieces back within 14 days.',
    icon: (
      <>
        <path d="M4 9h11a5 5 0 0 1 0 10H9" />
        <path d="M8 5 4 9l4 4" />
      </>
    ),
  },
  {
    title: 'Heavyweight cotton',
    detail: 'Premium fabrics, garment-dyed and made to last for years.',
    icon: (
      <>
        <path d="M8 4 4 6.5 2.5 11l3 1.2V20h13v-7.8l3-1.2L20 6.5 16 4a4 4 0 0 1-8 0Z" />
      </>
    ),
  },
  {
    title: 'Secure checkout',
    detail: 'Pay safely by card or mobile money, powered by Paystack.',
    icon: (
      <>
        <rect x="4.5" y="10.5" width="15" height="10" rx="1.5" />
        <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
        <path d="M12 14.5v2.5" />
      </>
    ),
  },
];

export default function CTASection() {
  const sectionRef = useRef(null);

  useGsapContext(
    () => {
      gsap.from('.promise-head > *', {
        opacity: 0,
        y: 24,
        stagger: 0.1,
        duration: 0.9,
        ease: 'power2.out',
        scrollTrigger: { trigger: sectionRef.current, start: 'top 75%' },
      });
      gsap.from('.promise-item', {
        opacity: 0,
        y: 30,
        stagger: 0.1,
        duration: 0.9,
        ease: 'power2.out',
        scrollTrigger: { trigger: '.promise-grid', start: 'top 85%' },
      });
    },
    [],
    sectionRef
  );

  return (
    <section id="why-zevon" className="promise-section" ref={sectionRef} aria-labelledby="why-zevon-title">
      <div className="promise-head">
        <p className="eyebrow">Why Jesse Brown</p>
        <h2 id="why-zevon-title" className="serif">
          Made right. <em>Delivered right.</em>
        </h2>
        <p className="promise-intro">
          Every piece is built to be worn hard and loved for years. Getting it to you should be just as easy.
        </p>
      </div>

      <ul className="promise-grid">
        {PROMISES.map((promise) => (
          <li key={promise.title} className="promise-item">
            <span className="promise-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">{promise.icon}</svg>
            </span>
            <h3 className="promise-title">{promise.title}</h3>
            <p className="promise-detail">{promise.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
