import { StrictMode, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import './styles/app.css';
import './styles/pages.css';

createRoot(document.getElementById('root')).render(
  createElement(StrictMode, null, createElement(BrowserRouter, null, createElement(AuthProvider, null, createElement(App))))
);
