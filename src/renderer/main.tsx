import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './familiar.css';
import './workflows.css';
import './reference.css';
import './polish.css';
import './typography.css';

declare global {
  interface Window {
    simlabs: { windowsToolbar: boolean; invoke: (action: string, payload?: any) => Promise<any>; subscribe: (callback: (event: any) => void) => () => void };
  }
}

if (window.simlabs?.windowsToolbar) document.documentElement.classList.add('windows-toolbar');
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
