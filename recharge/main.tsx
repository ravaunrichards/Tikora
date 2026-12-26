import React from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles.css';
import '../src/feature-fullscreen.css';
import './recharge.css';
import RechargePortal from './RechargePortal';

const root = document.getElementById('root');
if (!root) throw new Error('Tikora Recharge root element is missing.');

createRoot(root).render(
  <React.StrictMode>
    <RechargePortal />
  </React.StrictMode>,
);
