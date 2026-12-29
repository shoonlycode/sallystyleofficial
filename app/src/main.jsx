import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

const root = document.getElementById('root');
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// 公開用のページには、トップの文章が先に入っている（scripts/prerender.mjs）ので、それを引き継ぐ。
// npm run dev のときや、トップ以外のURLでは空なので、はじめから作る
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
