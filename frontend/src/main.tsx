import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './style.css';
import './supabase/supabase-demo.css';
import './supabase/community-features.css';

const FullStackApp = lazy(() => import('./App'));
const SupabaseDemo = lazy(() => import('./supabase/SupabaseDemo'));
const Root = import.meta.env.VITE_COMMUNITY_MODE === 'creative-spring' ? SupabaseDemo : FullStackApp;
const queryClient = new QueryClient();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined));
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<main className="loading-card">Opening Focal Media…</main>}>
          <Root />
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
