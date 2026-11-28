import { useCallback, useEffect, useState } from 'react';
import { CloudSun, Droplet, MapPin, Search, Thermometer, Wind } from 'lucide-react';

import { Card, ErrorState, Loading, Page, SkeletonList } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { WeatherResponse } from '../../types/api';
import { useLang, useT } from '../../i18n/Language';

// Honest, clearly-labelled fallback when no location is given and the browser
// can't provide one. Never used silently — shown in the UI.
const DEFAULT_LOCATION = { name: 'Delhi (डिफ़ॉल्ट)', lat: 28.6139, lon: 77.209 };

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ok'; data: WeatherResponse }
  | { kind: 'error'; message: string };

export function WeatherPage() {
  const t = useT();
  const { lang } = useLang();
  const locale = lang === 'en' ? 'en-IN' : 'hi-IN';

  const [query, setQuery] = useState('');
  const [placeLabel, setPlaceLabel] = useState(DEFAULT_LOCATION.name);
  const [loc, setLoc] = useState({ lat: DEFAULT_LOCATION.lat, lon: DEFAULT_LOCATION.lon });
  const [load, setLoad] = useState<Load>({ kind: 'idle' });
  const [searching, setSearching] = useState(false);

  const loadWeather = useCallback((lat: number, lon: number) => {
    setLoad({ kind: 'loading' });
    api
      .weatherForecast(lat, lon, 7)
      .then((data) => setLoad({ kind: 'ok', data }))
      .catch((err: unknown) =>
        setLoad({
          kind: 'error',
          message: err instanceof ApiError ? err.message : 'मौसम नहीं मिल पाया',
        }),
      );
  }, []);

  // Initial load: prefer real browser location; fall back to clearly-labelled default.
  useEffect(() => {
    let cancelled = false;
    const useDefault = () => {
      if (!cancelled) loadWeather(DEFAULT_LOCATION.lat, DEFAULT_LOCATION.lon);
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (cancelled) return;
          setPlaceLabel(t('weather.your.loc'));
          setLoc({ lat: pos.coords.latitude, lon: pos.coords.longitude });
          loadWeather(pos.coords.latitude, pos.coords.longitude);
        },
        useDefault,
        { timeout: 8000, maximumAge: 600000 },
      );
    } else {
      useDefault();
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadWeather]);

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      const geo = await api.weatherGeocode(q, lang === 'en' ? 'en' : 'hi', 5);
      const first = geo.results[0];
      if (!first) {
        setLoad({ kind: 'error', message: `"${q}" ${t('weather.notfound')}` });
        return;
      }
      const label = [first.name, first.admin1, first.country].filter(Boolean).join(', ');
      setPlaceLabel(label);
      setLoc({ lat: first.latitude, lon: first.longitude });
      loadWeather(first.latitude, first.longitude);
    } catch (err) {
      setLoad({ kind: 'error', message: err instanceof ApiError ? err.message : t('weather.err') });
    } finally {
      setSearching(false);
    }
  }

  return (
    <Page title={t('weather.title')} subtitle={t('weather.subtitle')}>
      <form className="card" onSubmit={onSearch} role="search">
        <label className="field-label" htmlFor="wq">
          {t('weather.find.place')}
        </label>
        <div className="row">
          <input
            id="wq"
            name="location"
            className="input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('weather.placeholder')}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="search"
          />
          <button type="submit" className="btn" disabled={searching}>
            <Search aria-hidden="true" className="icon icon-sm" />
            {t('form.search')}
          </button>
        </div>
      </form>

      <p className="state" role="status">
        <MapPin aria-hidden="true" className="icon icon-sm" /> {placeLabel}
      </p>

      {load.kind === 'loading' ? (
        <>
          <Loading label={t('weather.loading')} />
          <SkeletonList rows={3} />
        </>
      ) : null}
      {load.kind === 'error' ? (
        <ErrorState message={load.message} onRetry={() => loadWeather(loc.lat, loc.lon)} />
      ) : null}

      {load.kind === 'ok' ? <WeatherDetail data={load.data} t={t} lang={lang} locale={locale} /> : null}
    </Page>
  );
}

function WeatherDetail({
  data,
  t,
  lang,
  locale,
}: {
  data: WeatherResponse;
  t: ReturnType<typeof useT>;
  lang: 'hi' | 'en';
  locale: string;
}) {
  const cur = data.current;
  const label = (l: { label_hi: string; label_en: string }) => (lang === 'en' ? l.label_en : l.label_hi);
  return (
    <>
      <Card>
        <h3 className="card-title">
          <CloudSun aria-hidden="true" className="icon icon-sm" /> {t('weather.now')}
        </h3>
        {cur ? (
          <>
            <p className="temp-big">
              {cur.temperature_c ?? '—'}
              <span className="temp-unit">°C</span>
            </p>
            <p>{label(cur)}</p>
            <p className="muted small">
              <Thermometer aria-hidden="true" className="icon icon-sm" />{' '}
              <Droplet aria-hidden="true" className="icon icon-sm" /> {t('weather.humidity')} {cur.humidity_pct ?? '—'}% ·{' '}
              <Wind aria-hidden="true" className="icon icon-sm" /> {t('weather.wind')} {cur.wind_kmh ?? '—'} km/h · {cur.time}
            </p>
          </>
        ) : (
          <p>{t('weather.no.current')}</p>
        )}
      </Card>

      <Card>
        <h3 className="card-title">{t('weather.advisory')}</h3>
        <ul className="shortcut-list">
          {/* advisory text is real backend source (Hindi); not invented. */}
          {data.advisory_hi.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <p className="muted small">{data.advisory_disclaimer_hi}</p>
      </Card>

      {data.daily.length ? (
        <Card>
          <h3 className="card-title">{t('weather.next')}</h3>
          <ul className="daily-list">
            {data.daily.map((d) => (
              <li key={d.date} className="daily-row">
                <span className="daily-date">{d.date}</span>
                <span>
                  {label(d)}
                  {d.temp_min_c != null && d.temp_max_c != null
                    ? ` · ${d.temp_min_c}–${d.temp_max_c}°C`
                    : ''}
                  {d.precipitation_probability_max_pct != null
                    ? ` · ${t('weather.rain')} ${d.precipitation_probability_max_pct}%`
                    : ''}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <p className="muted small">
        {t('weather.source')}: {data.source.attribution} · {t('weather.retrieved')}: {new Date(data.source.retrieved_at).toLocaleString(locale)}
      </p>
    </>
  );
}
