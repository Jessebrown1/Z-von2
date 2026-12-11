import { useEffect, useState } from 'react';
import { useScrollLock } from '../../hooks/animationHooks';
import { ICON_OPTIONS, getIconChoice, setIconChoice, useInstallPrompt } from '../../pwa';
import { InstallSteps } from './InstallApp';
import { markInstallHandled } from './installNudgeState';

/**
 * Opened by any "Install app" button: the shopper picks their home-screen
 * icon, sees how it will look, then installs (or gets the steps for their
 * browser). Only opens when asked; never on its own.
 */
export default function InstallSheet({ startOpen = false }) {
  const [open, setOpen] = useState(startOpen);
  const [choice, setChoice] = useState(() => getIconChoice().id);
  const [showSteps, setShowSteps] = useState(false);
  const [busy, setBusy] = useState(false);
  const { installed, canInstall, needsIOSSteps, steps, install } = useInstallPrompt();

  useScrollLock(open);

  useEffect(() => {
    const onOpen = () => {
      setChoice(getIconChoice().id);
      setShowSteps(false);
      setOpen(true);
    };
    window.addEventListener('zevon:install', onOpen);
    return () => window.removeEventListener('zevon:install', onOpen);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open || installed) return null;

  const selected = ICON_OPTIONS.find((o) => o.id === choice) || ICON_OPTIONS[0];

  const pick = (id) => {
    setChoice(id);
    setIconChoice(id); // swap the manifest now so the browser has it before installing
  };

  const go = async () => {
    setIconChoice(choice);
    markInstallHandled();
    if (canInstall) {
      setBusy(true);
      // give the browser a moment to read the chosen icon's manifest
      await new Promise((r) => setTimeout(r, 500));
      await install();
      setBusy(false);
      setOpen(false);
    } else {
      setShowSteps(true);
    }
  };

  return (
    <div className="install-sheet-root" role="dialog" aria-modal="true" aria-label="Install the Jesse Brown app">
      <div className="install-sheet-backdrop" onClick={() => setOpen(false)} />
      <div className="install-sheet">
        <button type="button" className="install-sheet-close" onClick={() => setOpen(false)} aria-label="Close">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        <div className="install-sheet-phone" aria-hidden="true">
          <img key={selected.id} src={selected.preview} alt="" />
          <span>Jesse Brown</span>
        </div>

        <p className="install-sheet-eyebrow">The Jesse Brown app</p>
        <h2 className="install-sheet-title">On your home screen, one tap away.</h2>

        {!showSteps ? (
          <>
            <p className="install-sheet-label">Choose your icon</p>
            <div className="install-sheet-icons" role="radiogroup" aria-label="App icon">
              {ICON_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={choice === o.id}
                  className={`install-sheet-icon ${choice === o.id ? 'is-on' : ''}`}
                  onClick={() => pick(o.id)}
                >
                  <img src={o.preview} alt="" />
                  <span>{o.label}</span>
                </button>
              ))}
            </div>
            <button type="button" className="install-sheet-go" onClick={go} disabled={busy}>
              {busy ? 'Opening…' : canInstall ? 'Install app' : 'Show me how'}
            </button>
          </>
        ) : (
          <>
            <p className="install-sheet-steps">
              <InstallSteps needsIOSSteps={needsIOSSteps} steps={steps} />
            </p>
            <button type="button" className="install-sheet-go" onClick={() => setOpen(false)}>
              Done
            </button>
          </>
        )}
      </div>
    </div>
  );
}
