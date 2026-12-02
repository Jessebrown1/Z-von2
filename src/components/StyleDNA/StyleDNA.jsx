import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchStyleDna } from '../../utils/styleDnaApi';
import { getMoodByTag } from '../../data/moods';
import { CountUp } from '../UI/CountUp';
import ProductCard from '../ProductCard';
import './StyleDNA.css';

const RING_R = 92;
const RING_C = 2 * Math.PI * RING_R;
// gold tones from bright to deep, one per mood in the ring
const RING_TONES = ['#e8c98a', '#c9a961', '#a8884a', '#7a6537', '#5a4a2a'];

function MoodRing({ profile }) {
  let offset = 0;
  const arcs = profile.map((m, i) => {
    const len = (m.percent / 100) * RING_C;
    const arc = { ...m, len, offset, tone: RING_TONES[i % RING_TONES.length], i };
    offset += len;
    return arc;
  });
  const top = profile[0];

  return (
    <div className="dna-ring">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <circle className="dna-ring-track" cx="110" cy="110" r={RING_R} />
        {arcs.map((a) => (
          <circle
            key={a.mood}
            className="dna-ring-arc"
            cx="110"
            cy="110"
            r={RING_R}
            stroke={a.tone}
            strokeDasharray={`${Math.max(0, a.len - 3)} ${RING_C}`}
            strokeDashoffset={-a.offset}
            style={{ '--len': a.len, '--i': a.i }}
          />
        ))}
      </svg>
      <div className="dna-ring-center">
        <strong>
          <CountUp value={top.percent} format={(v) => `${Math.round(v)}%`} duration={1400} />
        </strong>
        <span>{top.label}</span>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="dna-page dna-page--loading" role="status">
      <span className="dna-loading-ring" aria-hidden="true" />
      <p>Reading your style…</p>
    </div>
  );
}

/** One line that sums the profile up, from the two strongest moods. */
function summaryLine(profile) {
  const [a, b] = profile.map((m) => getMoodByTag(m.mood) || { label: m.label, tagline: '' });
  if (!b) return a.tagline;
  return `Mostly ${a.label.toLowerCase()}, with a ${b.label.toLowerCase()} edge.`;
}

export default function StyleDNA() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = () => {
    setError(null);
    fetchStyleDna()
      .then(setData)
      .catch((err) => setError(err.message || 'Could not load your ZÉVON DNA.'));
  };
  useEffect(load, []);

  if (error) {
    return (
      <div className="dna-page dna-page--center">
        <p className="dna-error">{error}</p>
        <button type="button" className="dna-btn" onClick={load}>
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <Loading />;

  if (!data.hasSignal) {
    const steps = [
      { n: '01', title: 'Look around', text: 'Open the pieces that catch your eye.' },
      { n: '02', title: 'Save favourites', text: 'Add what you love to your wishlist.' },
      { n: '03', title: 'Pick a mood', text: 'Tell us how you want to feel today.' },
    ];
    return (
      <div className="dna-page">
        <section className="dna-hero dna-hero--empty">
          <p className="dna-eyebrow">Your ZÉVON DNA</p>
          <h1 className="dna-title">
            Your style is <em>still taking shape.</em>
          </h1>
          <p className="dna-lede">
            Your DNA builds itself from what you actually respond to. A few minutes of browsing is enough to read it.
          </p>
        </section>
        <ol className="dna-steps">
          {steps.map((s, i) => (
            <li key={s.n} style={{ '--i': i }}>
              <span>{s.n}</span>
              <strong className="serif">{s.title}</strong>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="dna-actions">
          <Link to="/mood" className="dna-btn">
            Shop by mood
          </Link>
          <Link to="/collection" className="dna-btn dna-btn--ghost">
            Browse the collection
          </Link>
        </div>
      </div>
    );
  }

  const profile = data.moodProfile;

  return (
    <div className="dna-page">
      <section className="dna-hero">
        <div className="dna-hero-copy">
          <p className="dna-eyebrow">Your ZÉVON DNA</p>
          <h1 className="dna-title">
            {user?.firstName ? `${user.firstName}, your` : 'Your'} style, <em>read back to you.</em>
          </h1>
          <p className="dna-lede">{summaryLine(profile)}</p>
          {data.signature.length > 0 && (
            <ul className="dna-signature" aria-label="Your signature">
              {data.signature.map((line, i) => (
                <li key={line} style={{ '--i': i }}>
                  {line.toLowerCase()}
                </li>
              ))}
            </ul>
          )}
        </div>
        <MoodRing profile={profile} />
      </section>

      <section className="dna-moods" aria-label="Your moods">
        {profile.map((m, i) => {
          const mood = getMoodByTag(m.mood);
          return (
            <article key={m.mood} className="dna-mood" style={{ '--i': i, '--glow': mood?.glow || 'rgba(201,169,97,0.18)' }}>
              <div className="dna-mood-head">
                <span className="dna-mood-rank">{String(i + 1).padStart(2, '0')}</span>
                <strong className="dna-mood-pct">
                  <CountUp value={m.percent} format={(v) => `${Math.round(v)}%`} duration={1100} />
                </strong>
              </div>
              <h3 className="serif">{m.label}</h3>
              {mood?.tagline && <p>{mood.tagline}</p>}
              <span className="dna-mood-bar" aria-hidden="true">
                <span style={{ width: `${m.percent}%` }} />
              </span>
            </article>
          );
        })}
      </section>

      {data.recommendations.length > 0 && (
        <section className="dna-section">
          <header className="dna-section-head">
            <p className="dna-eyebrow">Matched to your DNA</p>
            <h2 className="serif">We think you'll like</h2>
          </header>
          <div className="dna-grid">
            {data.recommendations.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {data.stretchPick && (
        <section className="dna-stretch">
          <div className="dna-stretch-copy">
            <p className="dna-eyebrow">One step outside</p>
            <h2 className="serif">Worth stepping outside your usual.</h2>
            <p>{data.stretchPick.reason}</p>
          </div>
          <div className="dna-stretch-card">
            <ProductCard product={data.stretchPick.product} />
          </div>
        </section>
      )}
    </div>
  );
}
