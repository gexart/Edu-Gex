import '@fontsource-variable/inter';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@edugex/ui/styles.css';
import './lib/i18n';
import { Toaster } from '@edugex/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ApiError, setSchoolHeader } from './lib/api';
import { router } from './router';

// On app./localhost, a ?school=<slug> query (or the remembered choice) selects the tenant.
try {
  const fromQuery = new URLSearchParams(location.search).get('school');
  if (fromQuery) localStorage.setItem('school', fromQuery);
  const slug = fromQuery ?? localStorage.getItem('school');
  if (slug) setSchoolHeader(slug);
} catch {
  /* storage unavailable */
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2,
      refetchOnWindowFocus: false,
    },
  },
});

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  </StrictMode>,
);
