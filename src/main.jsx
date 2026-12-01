import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './styles/global.css';

// After a new deploy, an open tab may request route chunks whose hashed
// filenames no longer exist. Reload once to pick up the fresh build.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (sessionStorage.getItem('zevon_chunk_reload')) return;
  sessionStorage.setItem('zevon_chunk_reload', '1');
  window.location.reload();
});
window.addEventListener('load', () => sessionStorage.removeItem('zevon_chunk_reload'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
