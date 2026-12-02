import { useState } from 'react';
import { useInstallPrompt } from '../../pwa';
import './InstallApp.css';

/**
 * "Install app" button. Shows only when the app can actually be installed:
 * opens the browser's install prompt, or on iPhone/iPad explains
 * Share > Add to Home Screen (Safari has no prompt). Hidden once installed.
 */
export default function InstallApp({ className = '', label = 'Install app', onDone, children }) {
  const { canInstall, needsIOSSteps, install } = useInstallPrompt();
  const [showSteps, setShowSteps] = useState(false);

  if (!canInstall && !needsIOSSteps) return null;

  const handleClick = async () => {
    if (canInstall) {
      await install();
      onDone?.();
    } else {
      setShowSteps((s) => !s);
    }
  };

  return (
    <span className="install-app">
      <button type="button" className={className} onClick={handleClick} aria-expanded={needsIOSSteps ? showSteps : undefined}>
        {children}
        {label}
      </button>
      {showSteps && (
        <span className="install-app-steps" role="note">
          Tap <b>Share</b>{' '}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
          </svg>{' '}
          then <b>Add to Home Screen</b>.
        </span>
      )}
    </span>
  );
}
