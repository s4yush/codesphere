import { StrictMode, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { UIProvider } from './context/UIContext';
import './styles/base.css';
import './styles/shell.css';
import './styles/pages.css';
import './styles/workspace.css';

createRoot(document.getElementById('root')).render(
  createElement(StrictMode, null, createElement(BrowserRouter, null, createElement(AuthProvider, null, createElement(UIProvider, null, createElement(App)))))
);
