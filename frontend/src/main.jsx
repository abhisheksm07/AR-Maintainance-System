import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './styles/base.css';
import './styles/shell.css';
import './styles/pages.css';
import './styles/workflows.css';
import './styles/ar.css';
import './styles/responsive.css';
import './styles/fixes.css';
import './styles/cockpit.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// One-release cleanup trigger for browsers that still have the retired /assist PWA
// service worker installed. It only updates an existing registration; it never
// registers a new worker. The cleanup worker unregisters itself after activation.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => {
        if (registration) return registration.update();
        return undefined;
      })
      .catch(() => {});
  });
}
