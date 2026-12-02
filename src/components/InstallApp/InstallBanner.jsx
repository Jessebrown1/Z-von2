import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useInstallPrompt } from '../../pwa';
import { InstallSteps } from './InstallApp';

const KEY = 'zevon_install_banner';
const SNOOZE_DAYS = 14;

function snoozed() {
  try {
    const until = Number(localStorage.getItem(KEY) || 0);
    return Date.now() < until;
  } catch {
    return false;
  }
}

function snooze(days = SNOOZE_DAYS) {
  try {
    localStorage.setItem(KEY, String(Date.now() + days * 86400000));
  } catch {
    /* private mode: it just shows again next time */
  }
}

/**
 * After someone signs in, offer the app once: a card that slides up from
 * the bottom. "Not now" hides it for two weeks; installing hides it for good.
 * Kept away from checkout so it never gets between a customer and paying.
 */
export default function InstallBanner() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { installed, canInstall, needsIOSSteps, steps, install } = useInstallPrompt();
  const [visible, setVisible] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  const blockedHere = pathname.startsWith('/checkout') || pathname.startsWith('/cart') || pathname.startsWith('/login') || pathname.startsWith('/signup');
  const isAdminApp = pathname.startsWith('/admin');

  useEffect(() => {
    if (!user || installed || blockedHere || snoozed()) {
      setVisible(false);
      return undefined;
    }
    const t = window.setTimeout(() => setVisible(true), 1800);
    return () => window.clearTimeout(t);
  }, [user, installed, blockedHere]);

  if (!visible) return null;

  const dismiss = () => {
    snooze();
    setVisible(false);
  };

  const handleInstall = async () => {
    if (canInstall) {
      const accepted = await install();
      if (accepted) snooze(3650);
      setVisible(false);
    } else {
      setShowSteps(true);
    }
  };

  return (
    <div className={`install-banner ${isAdminApp ? 'is-admin' : ''}`} role="dialog" aria-label="Install the ZÉVON app">
      <img
        src={isAdminApp ? '/icons/admin-192.png' : '/icons/zevon-192.png'}
        alt=""
        width="56"
        height="56"
        className="install-banner-icon"
      />
      <div className="install-banner-copy">
        <p className="install-banner-title">
          {user.firstName ? `${user.firstName}, get` : 'Get'} the {isAdminApp ? 'ZÉVON Admin' : 'ZÉVON'} app
        </p>
        <p className="install-banner-text">
          {showSteps ? (
            <InstallSteps needsIOSSteps={needsIOSSteps} steps={steps} />
          ) : isAdminApp ? (
            'Orders and products one tap from your home screen.'
          ) : (
            'Opens in a tap from your home screen, quick even on a slow connection.'
          )}
        </p>
      </div>
      <div className="install-banner-actions">
        {!showSteps && (
          <button type="button" className="install-banner-go" onClick={handleInstall}>
            Install
          </button>
        )}
        <button type="button" className="install-banner-later" onClick={dismiss}>
          {showSteps ? 'Got it' : 'Not now'}
        </button>
      </div>
    </div>
  );
}
