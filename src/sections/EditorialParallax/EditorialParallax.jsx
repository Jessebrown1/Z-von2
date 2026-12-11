import { useRef } from 'react';
import { Button } from '../../components/UI';
import BrandLogo from '../../components/BrandLogo/BrandLogo';
import { gsap, useGsapContext } from '../../hooks/animationHooks';
import './EditorialParallax.css';

const PHOTO = '/brand/her';

/**
 * Editorial moment on the home page: the campaign photo (model in the
 * burgundy Jesse Brown tee) unveiled from the bottom as it scrolls in, with
 * a slow parallax inside the frame, beside a short caption and links into
 * the women's collection. Side by side on wide screens, stacked on phones.
 */
export default function EditorialParallax() {
  const sectionRef = useRef(null);
  const frameRef = useRef(null);

  useGsapContext(
    () => {
      // the frame opens upward like a curtain as it enters view
      gsap.fromTo(
        frameRef.current,
        { clipPath: 'inset(18% 0% 0% 0% round 28px)' },
        {
          clipPath: 'inset(0% 0% 0% 0% round 28px)',
          ease: 'none',
          scrollTrigger: { trigger: frameRef.current, start: 'top 95%', end: 'top 40%', scrub: true },
        }
      );

      // slow drift of the photo inside its frame
      gsap.fromTo(
        '.editorial-photo-img',
        { yPercent: -6, scale: 1.12 },
        {
          yPercent: 6,
          scale: 1.04,
          ease: 'none',
          scrollTrigger: { trigger: frameRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
        }
      );

      gsap.fromTo(
        '.editorial-reveal',
        { opacity: 0, y: 36 },
        {
          opacity: 1,
          y: 0,
          ease: 'none',
          stagger: 0.08,
          scrollTrigger: { trigger: sectionRef.current, start: 'top 80%', end: 'top 35%', scrub: true },
        }
      );
    },
    [],
    sectionRef
  );

  return (
    <section className="section editorial-parallax" ref={sectionRef}>
      <div className="editorial-split">
        <figure className="editorial-photo" ref={frameRef}>
          <picture>
            <source
              type="image/webp"
              srcSet={`${PHOTO}-640.webp 640w, ${PHOTO}-1080.webp 1080w, ${PHOTO}-1200.webp 1200w`}
              sizes="(max-width: 900px) 92vw, 46vw"
            />
            <img
              className="editorial-photo-img"
              src={`${PHOTO}-1080.jpg`}
              srcSet={`${PHOTO}-640.jpg 640w, ${PHOTO}-1080.jpg 1080w, ${PHOTO}-1200.jpg 1200w`}
              sizes="(max-width: 900px) 92vw, 46vw"
              alt="Model wearing the burgundy Jesse Brown signature tee"
              loading="lazy"
              decoding="async"
            />
          </picture>
          <span className="editorial-photo-tag">
            <BrandLogo decorative />
          </span>
        </figure>

        <div className="editorial-copy">
          <p className="eyebrow editorial-reveal">New season</p>
          <h2 className="serif editorial-reveal">
            Signed,
            <br />
            <em>Jesse Brown.</em>
          </h2>
          <p className="editorial-copy-text editorial-reveal">
            The Jesse Brown signature, written across the chest. Everyday pieces cut to be lived in, styled your way.
          </p>
          <div className="editorial-actions editorial-reveal">
            <Button to="/collection?for=women" variant="solid">
              Shop women
            </Button>
            <Button to="/collection" variant="outline">
              The collection
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
