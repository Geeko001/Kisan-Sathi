import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Card, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';

type HealthState =
  | { kind: 'loading' }
  | { kind: 'ok' }
  | { kind: 'error'; message: string };

/**
 * Home / dashboard. Voice-first: prominent "Ask Kisan Sathi" hero, quick
 * 4-grid shortcuts, live backend health. Real data; nothing fabricated.
 */
export function HomePage() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });

  const check = useCallback(() => {
    setHealth({ kind: 'loading' });
    api
      .health()
      .then(() => setHealth({ kind: 'ok' }))
      .catch((err: unknown) =>
        setHealth({
          kind: 'error',
          message: err instanceof ApiError ? `सर्वर से समस्या: ${err.message}` : 'सर्वर से समस्या: अज्ञात त्रुटि',
        }),
      );
  }, []);

  useEffect(check, [check]);

  return (
    <Page title="नमस्ते! 🙏" subtitle="आज खेती के लिए क्या जानना है?">
      {/* CENTER HERO — voice-first */}
      <Link to="/ask" className="voice-hero" aria-label="बोलकर पूछें · Ask Kisan Sathi">
        <span className="voice-badge">
          <span aria-hidden="true">🎤</span> AI सहायक · 24x7
        </span>
        <span className="mic-stage">
          <span className="mic-ring mic-ring-1" aria-hidden="true" />
          <span className="mic-ring mic-ring-2" aria-hidden="true" />
          <span className="mic-btn" aria-hidden="true">
            🎤
          </span>
        </span>
        <span className="voice-title">
          बोलकर पूछें <span className="muted">· Ask Kisan Sathi</span>
        </span>
        <span className="voice-hint">
          सरल भाषा में बोलें, जैसे: <span className="voice-cta-hint">"आज मेरी फसल को क्या करना चाहिए?"</span>
        </span>
        <span className="chips">
          <span className="chip">🌤️ आज का मौसम</span>
          <span className="chip">🏪 मंडी भाव</span>
          <span className="chip">🏛️ सरकारी योजनाएँ</span>
          <span className="chip">🌾 खेती की सलाह</span>
        </span>
      </Link>

      {/* Quick 4-grid shortcuts */}
      <div className="grid-4">
        <Link className="grid-tile" to="/weather">
          <span className="tile-icon">⛅</span>
          <span className="tile-label">मौसम</span>
          <span className="tile-label-en">Weather</span>
        </Link>
        <Link className="grid-tile" to="/mandi">
          <span className="tile-icon">🏪</span>
          <span className="tile-label">मंडी भाव</span>
          <span className="tile-label-en">Prices</span>
        </Link>
        <Link className="grid-tile" to="/schemes">
          <span className="tile-icon">🏛️</span>
          <span className="tile-label">योजनाएँ</span>
          <span className="tile-label-en">Schemes</span>
        </Link>
        <Link className="grid-tile" to="/farm">
          <span className="tile-icon">🌾</span>
          <span className="tile-label">मेरा खेत</span>
          <span className="tile-label-en">My Farm</span>
        </Link>
      </div>

      {/* Honest live backend health */}
      <Card>
        <h3 className="card-title">सर्वर स्थिति · Backend</h3>
        {health.kind === 'loading' ? <Loading label="जाँच हो रही है…" /> : null}
        {health.kind === 'ok' ? (
          <p className="state state-ok" role="status">
            ✅ जुड़ा हुआ है · connected
          </p>
        ) : null}
        {health.kind === 'error' ? <ErrorState message={health.message} onRetry={check} /> : null}
      </Card>

      <Card>
        <h3 className="card-title">अन्य सुविधाएँ · More</h3>
        <ul className="shortcut-list">
          <li>
            <Link to="/weather">⛅ लाइव मौसम · Weather</Link>
          </li>
          <li>
            <Link to="/calendar">📅 फसल कैलेंडर · Calendar</Link>
          </li>
          <li>
            <Link to="/diary">📔 खेत डायरी · Diary</Link>
          </li>
          <li>
            <Link to="/farm">🧾 खर्च और रिमाइंडर · Expenses & reminders</Link>
          </li>
        </ul>
      </Card>
    </Page>
  );
}
