import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  CloudSun,
  Landmark,
  Mic,
  NotebookPen,
  Server,
  Sprout,
  Store,
  Wallet,
  Wheat,
} from 'lucide-react';

import { Card, ErrorState, Loading, OkState, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import { useT } from '../../i18n/Language';

type HealthState =
  | { kind: 'loading' }
  | { kind: 'ok' }
  | { kind: 'error'; message: string };

/**
 * Home / dashboard. Voice-first: prominent "Ask Kisan Sathi" hero, quick
 * shortcuts, live backend health. Real data; nothing fabricated. Vector icons.
 */
export function HomePage() {
  const t = useT();
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });

  const check = useCallback(() => {
    setHealth({ kind: 'loading' });
    api
      .health()
      .then(() => setHealth({ kind: 'ok' }))
      .catch((err: unknown) =>
        setHealth({
          kind: 'error',
          message: err instanceof ApiError ? `${t('home.server.problem')}: ${err.message}` : `${t('home.server.problem')}`,
        }),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(check, [check]);

  return (
    <Page title={t('home.hello')} subtitle={t('home.subtitle')}>
      {/* CENTER HERO — voice-first */}
      <Link to="/ask" className="voice-hero" aria-label={`${t('home.ask')} · Kisan Sathi`}>
        <span className="voice-badge">
          <Sprout aria-hidden="true" className="icon icon-sm" /> {t('app.ai24')}
        </span>
        <span className="mic-stage" aria-hidden="true">
          <span className="mic-ring mic-ring-1" />
          <span className="mic-ring mic-ring-2" />
          <span className="mic-btn">
            <Mic />
          </span>
        </span>
        <span className="voice-title">
          {t('home.ask')} <span className="muted">· Kisan Sathi</span>
        </span>
        <span className="voice-hint">{t('home.ask.hint')}</span>
        <span className="chips">
          <span className="chip">
            <CloudSun aria-hidden="true" className="icon icon-sm" /> {t('home.chip.weather')}
          </span>
          <span className="chip">
            <Store aria-hidden="true" className="icon icon-sm" /> {t('home.chip.mandi')}
          </span>
          <span className="chip">
            <Landmark aria-hidden="true" className="icon icon-sm" /> {t('home.chip.schemes')}
          </span>
          <span className="chip">
            <Wheat aria-hidden="true" className="icon icon-sm" /> {t('home.chip.advice')}
          </span>
        </span>
      </Link>

      {/* Quick shortcuts */}
      <div className="grid-4" role="navigation" aria-label={t('home.shortcuts')}>
        <Link className="grid-tile" to="/weather">
          <span className="tile-icon">
            <CloudSun aria-hidden="true" />
          </span>
          <span className="tile-label">{t('home.weather')}</span>
        </Link>
        <Link className="grid-tile" to="/mandi">
          <span className="tile-icon">
            <Store aria-hidden="true" />
          </span>
          <span className="tile-label">{t('home.prices')}</span>
        </Link>
        <Link className="grid-tile" to="/schemes">
          <span className="tile-icon">
            <Landmark aria-hidden="true" />
          </span>
          <span className="tile-label">{t('home.schemes')}</span>
        </Link>
        <Link className="grid-tile" to="/farm">
          <span className="tile-icon">
            <Wheat aria-hidden="true" />
          </span>
          <span className="tile-label">{t('home.farm')}</span>
        </Link>
      </div>

      {/* Honest live backend health */}
      <Card>
        <h3 className="card-title">
          <Server aria-hidden="true" className="icon icon-sm" /> {t('home.backend')}
        </h3>
        {health.kind === 'loading' ? <Loading label={t('state.checking')} /> : null}
        {health.kind === 'ok' ? <OkState message={t('state.connected')} /> : null}
        {health.kind === 'error' ? <ErrorState message={health.message} onRetry={check} /> : null}
      </Card>

      <Card>
        <h3 className="card-title">{t('home.more')}</h3>
        <ul className="shortcut-list">
          <li>
            <Link to="/weather">
              <CloudSun aria-hidden="true" className="icon" /> {t('home.live.weather')}
            </Link>
          </li>
          <li>
            <Link to="/calendar">
              <CalendarDays aria-hidden="true" className="icon" /> {t('home.calendar')}
            </Link>
          </li>
          <li>
            <Link to="/diary">
              <NotebookPen aria-hidden="true" className="icon" /> {t('home.diary')}
            </Link>
          </li>
          <li>
            <Link to="/farm">
              <Wallet aria-hidden="true" className="icon" /> {t('home.expenses')}
            </Link>
          </li>
        </ul>
      </Card>
    </Page>
  );
}
