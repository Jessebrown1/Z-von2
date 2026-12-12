import { flushSync } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';

/**
 * Link between Sign In and Join that animates the switch with the browser's
 * View Transitions (the form slides across; see AuthLayout.css). Keeps the
 * "where to go after signing in" state, and replaces the history entry so
 * Back still leaves the sign-in screen. Plain navigation where unsupported.
 */
export default function AuthSwitchLink({ to, children, ...props }) {
  const navigate = useNavigate();
  const { pathname, state } = useLocation();

  const onClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (to === pathname) {
      e.preventDefault();
      return;
    }
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    document.documentElement.dataset.authDir = to === '/signup' ? 'forward' : 'back';
    document.startViewTransition(() => {
      flushSync(() => navigate(to, { replace: true, state }));
    });
  };

  return (
    <NavLink to={to} replace state={state} onClick={onClick} {...props}>
      {children}
    </NavLink>
  );
}
