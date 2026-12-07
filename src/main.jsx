import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/reset.css';
import './styles/variables.css';
import './styles/global.css';
import './styles/documents/document-tokens.css';
import './styles/documents/corporate-blue.css';
import './styles/documents/minimal-monochrome.css';
import './styles/documents/modern-accent.css';
import './styles/documents/document-print.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
