import { Route, Routes } from 'react-router-dom';

import { BottomNav } from '../components/BottomNav';
import { HomePage } from '../features/home/HomePage';
import { AskPage } from '../features/assistant/AskPage';
import { WeatherPage } from '../features/weather/WeatherPage';
import { MandiPage } from '../features/mandi/MandiPage';
import { SchemesPage } from '../features/schemes/SchemesPage';
import { CalendarPage } from '../features/calendar/CalendarPage';
import { DiaryPage } from '../features/diary/DiaryPage';
import { FarmPage } from '../features/farm/FarmPage';

/**
 * App shell: fixed header + routed content + bottom navigation.
 * Mobile-first (PRODUCT_SPEC §4 + prototype design system).
 */
export function App() {
  return (
    <div className="app">
      <header className="app-header">
        <div className="app-brand">
          <span className="app-logo" aria-hidden="true">
            🌾
          </span>
          <div>
            <h1 className="app-title">किसान साथी</h1>
            <p className="app-subtitle">Kisan Sathi</p>
          </div>
        </div>
        <div className="app-header-actions">
          <span className="lang-chip" aria-label="भाषा · Language">
            <span aria-hidden="true">🌐</span> हिंदी / Eng
          </span>
          <span className="avatar" aria-hidden="true">
            👤
          </span>
        </div>
      </header>

      <main className="app-main">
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
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>

      <BottomNav />
    </div>
  );
}
