import { Suspense, lazy, useEffect, useState } from 'react';

// The install sheet (icon choice) is only downloaded when someone asks to
// install; until then this just listens for the request.
const InstallSheet = lazy(() => import('./InstallSheet'));

export default function InstallSheetHost() {
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    if (requested) return undefined;
    const onOpen = () => setRequested(true);
    window.addEventListener('zevon:install', onOpen);
    return () => window.removeEventListener('zevon:install', onOpen);
  }, [requested]);

  if (!requested) return null;
  return (
    <Suspense fallback={null}>
      <InstallSheet startOpen />
    </Suspense>
  );
}
