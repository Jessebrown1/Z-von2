import './LoadState.css';

/** Shown while products load (the API can take a few seconds to wake up). */
export function LoadingState({ label = 'Loading the collection…' }) {
  return (
    <div className="load-state" role="status" aria-live="polite">
      <span className="load-state-spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

/** Shown when products couldn't be loaded after retrying. */
export function LoadErrorState({ onRetry }) {
  return (
    <div className="load-state" role="alert">
      <p className="load-state-title serif">We couldn't load the collection.</p>
      <p>Check your connection and try again.</p>
      {onRetry && (
        <button type="button" className="load-state-retry" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
