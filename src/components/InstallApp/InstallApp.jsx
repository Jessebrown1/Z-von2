import { useState } from 'react';
import { openInstallSheet, useInstallPrompt } from '../../pwa';
import './InstallApp.css';

/** Share icon as Safari draws it, for the iPhone steps. */
export const ShareIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);

export function InstallSteps({ needsIOSSteps, steps }) {
  if (needsIOSSteps) {
    return (
      <>
        Tap <b>Share</b> <ShareIcon /> in Safari, then <b>Add to Home Screen</b>.
      </>
    );
  }
  return steps;
}

/**
 * "Install app" button, always visible until the app is installed.
 * Opens the browser's own install prompt when there is one; otherwise it
 * shows the steps for that browser (iPhone Safari has no prompt at all).
 */
export default function InstallApp({ className = '', label = 'Install app', onDone, children, chooseIcon = true }) {
  const { installed, canInstall, needsIOSSteps, steps, install } = useInstallPrompt();
  const [showSteps, setShowSteps] = useState(false);

  if (installed) return null;

  const handleClick = async () => {
    // the shop lets people pick their icon first; the admin app has one icon
    if (chooseIcon) {
      onDone?.();
      openInstallSheet();
      return;
    }
    if (canInstall) {
      await install();
      onDone?.();
    } else {
      setShowSteps((s) => !s);
    }
  };

  return (
    <span className="install-app">
      <button type="button" className={className} onClick={handleClick} aria-expanded={canInstall ? undefined : showSteps}>
        {children}
        {label}
      </button>
      {showSteps && (needsIOSSteps || steps) && (
        <span className="install-app-steps" role="note">
          <InstallSteps needsIOSSteps={needsIOSSteps} steps={steps} />
        </span>
      )}
    </span>
  );
}
