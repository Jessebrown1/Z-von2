import './BrandLogo.css';

/**
 * The Jesse Brown signature. Drawn as a mask, so it takes the colour of the
 * text around it (white on dark, black in light mode, dark over light
 * sections) or a moving gold finish with variant="gold".
 * Size it with width (or height) from the parent's CSS.
 */
export default function BrandLogo({ variant = 'plain', className = '', label = 'Jesse Brown', decorative = false }) {
  return (
    <span
      className={`brand-logo brand-logo--${variant} ${className}`.trim()}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
    />
  );
}
