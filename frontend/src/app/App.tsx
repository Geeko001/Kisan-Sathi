import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Globe, Leaf, UserRound } from 'lucide-react';

import { BottomNav } from '../components/BottomNav';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { LangToggle } from '../components/LangToggle';
import { Loading } from '../components/ui';
import { HomePage } from '../features/home/HomePage';
import { useT } from '../i18n/Language';

// Route-level code splitting (Vercel `bundle-dynamic-imports`): home stays eager,
// secondary screens are split into their own chunks and loaded on demand.
const AskPage = lazy(() => import('../features/assistant/AskPage').then((m) => ({ default: m.AskPage })));
const WeatherPage = lazy(() => import('../features/weather/WeatherPage').then((m) => ({ default: m.WeatherPage })));
const MandiPage = lazy(() => import('../features/mandi/MandiPage').then((m) => ({ default: m.MandiPage })));
const SchemesPage = lazy(() => import('../features/schemes/SchemesPage').then((m) => ({ default: m.SchemesPage })));
const CalendarPage = lazy(() => import('../features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const DiaryPage = lazy(() => import('../features/diary/DiaryPage').then((m) => ({ default: m.DiaryPage })));
const FarmPage = lazy(() => import('../features/farm/FarmPage').then((m) => ({ default: m.FarmPage })));

/** Branded vector mark (no emoji / icon font). */
function BrandMark() {
  return (
    <span className="app-logo" aria-hidden="true">
      <Leaf />
    </span>
  );
}

/**
 * App shell: skip link + fixed header + routed content + bottom navigation.
 * Mobile-first; widens to a real app layout on larger screens. Hindi/English switch.
 */
export function App() {
  const t = useT();
  return (
    <ErrorBoundary>
      <div className="app">
        <a className="skip-link" href="#main">
          {t('app.skip')}
        </a>

        <header className="app-header">
          <div className="app-brand">
            <BrandMark />
            <div className="app-brand-text">
              <h1 className="app-title" translate="no">
                {t('app.title')}
              </h1>
              <p className="app-subtitle" translate="no">
                {t('app.subtitle')}
              </p>
            </div>
          </div>
          <div className="app-header-actions">
            <LangToggle />
            <span className="avatar" aria-hidden="true">
              <UserRound />
            </span>
            <span className="sr-only" aria-hidden="true">
              <Globe /> {t('app.lang')}
            </span>
          </div>
        </header>

        <main className="app-main" id="main" tabIndex={-1}>
          <ErrorBoundary>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/ask" element={<AskPage />} />
                <Route path="/weather" element={<WeatherPage />} />
                <Route path="/mandi" element={<MandiPage />} />
                <Route path="/schemes" element={<SchemesPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/diary" element={<DiaryPage />} />
                <Route path="/farm" element={<FarmPage />} />
                {/* Unknown paths land on home; backend 404s keep the JSON envelope. */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>

        <BottomNav />
      </div>
    </ErrorBoundary>
  );
}
