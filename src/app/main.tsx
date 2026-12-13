import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppDataProvider } from './AppDataProvider';
import { SettingsProvider } from '../features/settings/SettingsProvider';
import { FocusProvider } from '../features/focus/FocusProvider';
import { registerServiceWorker } from './registerServiceWorker';
import './theme.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <AppDataProvider>
        <FocusProvider>
          <App />
        </FocusProvider>
      </AppDataProvider>
    </SettingsProvider>
  </StrictMode>,
);

registerServiceWorker();
