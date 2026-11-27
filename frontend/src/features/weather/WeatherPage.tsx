import { useCallback, useEffect, useState } from 'react';

import { Card, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { WeatherResponse } from '../../types/api';

// Honest, clearly-labelled fallback when no location is given and the browser
// can't provide one. Never used silently — shown in the UI.
const DEFAULT_LOCATION = { name: 'Delhi (डिफ़ॉल्ट)', lat: 28.6139, lon: 77.209 };

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ok'; data: WeatherResponse }
  | { kind: 'error'; message: string };

export function WeatherPage() {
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
          setPlaceLabel('आपका इलाक़ा · your location');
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
  }, [loadWeather]);

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      const geo = await api.weatherGeocode(q, 'hi', 5);
      const first = geo.results[0];
      if (!first) {
        setLoad({ kind: 'error', message: `"${q}" नहीं मिला। दूसरा नाम आज़माएँ।` });
        return;
      }
      const label = [first.name, first.admin1, first.country].filter(Boolean).join(', ');
      setPlaceLabel(label);
      setLoc({ lat: first.latitude, lon: first.longitude });
      loadWeather(first.latitude, first.longitude);
    } catch (err) {
      setLoad({ kind: 'error', message: err instanceof ApiError ? err.message : 'खोज में समस्या' });
    } finally {
      setSearching(false);
    }
  }

  return (
    <Page title="मौसम · Weather" subtitle="लाइव मौसम और सलाह · Open-Meteo">
      <form className="card" onSubmit={onSearch} role="search">
        <label className="field-label" htmlFor="wq">
          अपना इलाक़ा / शहर खोजें
        </label>
        <div className="row">
          <input
            id="wq"
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="जैसे: लखनऊ, जयपुर…"
            maxLength={200}
          />
          <button type="submit" className="btn" disabled={searching}>
            {searching ? '…' : 'खोजें'}
          </button>
        </div>
      </form>

      <p className="state" role="status">
        📍 {placeLabel}
      </p>

      {load.kind === 'loading' ? <Loading label="मौसम लाया जा रहा है…" /> : null}
      {load.kind === 'error' ? (
        <ErrorState message={load.message} onRetry={() => loadWeather(loc.lat, loc.lon)} />
      ) : null}

      {load.kind === 'ok' ? <WeatherDetail data={load.data} /> : null}
    </Page>
  );
}

function WeatherDetail({ data }: { data: WeatherResponse }) {
  const cur = data.current;
  return (
    <>
      <Card>
        <h3 className="card-title">अभी · Now</h3>
        {cur ? (
          <>
            <p className="temp-big">
              {cur.temperature_c ?? '—'}
              <span className="temp-unit">°C</span>
            </p>
            <p>
              {cur.label_hi} · {cur.label_en}
            </p>
            <p className="muted">
              नमी {cur.humidity_pct ?? '—'}% · हवा {cur.wind_kmh ?? '—'} km/h · {cur.time}
            </p>
          </>
        ) : (
          <p>अभी का मौसम उपलब्ध नहीं।</p>
        )}
      </Card>

      <Card>
        <h3 className="card-title">सलाह · Advisory</h3>
        <ul className="shortcut-list">
          {data.advisory_hi.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
        <p className="muted small">{data.advisory_disclaimer_hi}</p>
      </Card>

      {data.daily.length ? (
        <Card>
          <h3 className="card-title">अगले दिन · Next days</h3>
          <ul className="daily-list">
            {data.daily.map((d) => (
              <li key={d.date} className="daily-row">
                <span className="daily-date">{d.date}</span>
                <span>
                  {d.label_hi}
                  {d.temp_min_c != null && d.temp_max_c != null
                    ? ` · ${d.temp_min_c}–${d.temp_max_c}°C`
                    : ''}
                  {d.precipitation_probability_max_pct != null
                    ? ` · बारिश ${d.precipitation_probability_max_pct}%`
                    : ''}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <p className="muted small">
        स्रोत: {data.source.attribution} · प्राप्त: {new Date(data.source.retrieved_at).toLocaleString('hi-IN')}
      </p>
    </>
  );
}

