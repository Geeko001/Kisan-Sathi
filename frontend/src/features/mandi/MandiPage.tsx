import { useState } from 'react';
import { LocateFixed, LocateOff, MapPin, Search, Store } from 'lucide-react';

import { Card, EmptyState, ErrorState, Loading, Page, SkeletonList } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { MandiResponse } from '../../types/api';
import { useLang, useT } from '../../i18n/Language';

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ok'; data: MandiResponse }
  | { kind: 'not-configured'; message: string }
  | { kind: 'error'; message: string };

type LocStatus = 'idle' | 'detecting' | 'ok' | 'denied' | 'unavailable' | 'error' | 'reverse-error';

const inr = (n: number | string | null | undefined) => {
  if (n == null || n === '') return '—';
  const v = Number(n);
  return Number.isFinite(v) ? `₹ ${v.toLocaleString('hi-IN')}` : '—';
};

export function MandiPage() {
  const t = useT();
  const { lang } = useLang();

  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [commodity, setCommodity] = useState('');
  const [load, setLoad] = useState<Load>({ kind: 'idle' });

  // device-location toggle
  const [useLoc, setUseLoc] = useState(false);
  const [locStatus, setLocStatus] = useState<LocStatus>('idle');
  const [nearby, setNearby] = useState<{ label: string | null; state: string | null; district: string | null } | null>(null);

  async function runQuery(params: { state?: string; district?: string; commodity?: string }) {
    setLoad({ kind: 'loading' });
    try {
      const data = await api.mandi({ ...params, limit: 50 });
      setLoad({ kind: 'ok', data });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'NOT_CONFIGURED') {
        setLoad({ kind: 'not-configured', message: err.message });
      } else {
        setLoad({ kind: 'error', message: err instanceof ApiError ? err.message : t('mandi.err') });
      }
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runQuery({ state: state.trim(), district: district.trim(), commodity: commodity.trim() });
  }

  async function detectNearby() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocStatus('unavailable');
      return;
    }
    setLocStatus('detecting');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const rev = await api.geocodeReverse(pos.coords.latitude, pos.coords.longitude, lang === 'en' ? 'en' : 'hi');
          const st = rev.state ?? null;
          const dt = rev.district ?? null;
          setNearby({ label: rev.label ?? null, state: st, district: dt });
          if (st) setState(st);
          if (dt) setDistrict(dt);
          // Honest: only query what we actually found; never invent a district.
          if (st || dt) {
            await runQuery({ state: st ?? undefined, district: dt ?? undefined, commodity: commodity.trim() || undefined });
          }
          setLocStatus('ok');
        } catch {
          setLocStatus('reverse-error');
        }
      },
      (err) => {
        setLocStatus(err.code === 1 ? 'denied' : err.code === 3 ? 'error' : 'unavailable');
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  }

  function onToggleLoc() {
    const next = !useLoc;
    setUseLoc(next);
    if (next) {
      void detectNearby();
    } else {
      setLocStatus('idle');
      setNearby(null);
    }
  }

  const locMsg =
    locStatus === 'detecting'
      ? t('mandi.loc.detecting')
      : locStatus === 'denied'
        ? t('mandi.loc.denied')
        : locStatus === 'unavailable'
          ? t('mandi.loc.unavailable')
          : locStatus === 'error'
            ? t('mandi.loc.error')
            : locStatus === 'reverse-error'
              ? t('mandi.loc.reverse.error')
              : null;

  return (
    <Page title={t('mandi.title')} subtitle={t('mandi.subtitle')}>
      <form className="card" onSubmit={onSubmit}>
        {/* Device-location toggle → nearby markets from your area */}
        <div className="loc-toggle-row">
          <button
            type="button"
            className={useLoc ? 'loc-toggle is-on' : 'loc-toggle'}
            role="switch"
            aria-checked={useLoc}
            aria-label={t('mandi.useloc.aria')}
            onClick={onToggleLoc}
            disabled={locStatus === 'detecting'}
          >
            <span className="loc-toggle-track" aria-hidden="true">
              <span className="loc-toggle-thumb" />
            </span>
            {useLoc ? <LocateFixed aria-hidden="true" className="icon icon-sm" /> : <LocateOff aria-hidden="true" className="icon icon-sm" />}
            <span className="loc-toggle-label">{t('mandi.useloc')}</span>
          </button>
        </div>

        {locMsg ? (
          <p className={locStatus === 'denied' || locStatus === 'error' || locStatus === 'unavailable' || locStatus === 'reverse-error' ? 'state state-error small' : 'state small'} role="status" aria-live="polite">
            <MapPin aria-hidden="true" className="icon icon-sm" /> {locMsg}
          </p>
        ) : null}

        {useLoc && locStatus === 'ok' && nearby ? (
          <p className="state state-ok small" role="status">
            <MapPin aria-hidden="true" className="icon icon-sm" />
            {t('mandi.loc.found')}: {[nearby.label, nearby.district, nearby.state].filter(Boolean).join(', ') || nearby.label || '—'}
            {' · '}
            {t('mandi.loc.filtered')}
            {!nearby.district ? ` · ${t('mandi.loc.nodistrict')}` : ''}
          </p>
        ) : null}

        <div className="field">
          <label className="field-label" htmlFor="st">
            {t('mandi.state')}
          </label>
          <input id="st" name="state" className="input" value={state} onChange={(e) => setState(e.target.value)} placeholder={useLoc ? t('mandi.loc.placeholder') : t('mandi.state.ph')} maxLength={100} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="di">
            {t('mandi.district')}
          </label>
          <input id="di" name="district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder={useLoc ? t('mandi.loc.placeholder') : t('mandi.district.ph')} maxLength={100} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="cm">
            {t('mandi.commodity')}
          </label>
          <input id="cm" name="commodity" className="input" value={commodity} onChange={(e) => setCommodity(e.target.value)} placeholder={t('mandi.commodity.ph')} maxLength={100} autoComplete="off" />
        </div>
        <button type="submit" className="btn" disabled={load.kind === 'loading'}>
          <Search aria-hidden="true" className="icon icon-sm" /> {t('mandi.see')}
        </button>
      </form>

      {load.kind === 'loading' ? (
        <>
          <Loading label={t('mandi.loading')} />
          <SkeletonList rows={4} />
        </>
      ) : null}

      {load.kind === 'not-configured' ? (
        <Card>
          <h3 className="card-title">
            <Store aria-hidden="true" className="icon icon-sm" /> {t('mandi.notconfigured')}
          </h3>
          <p>{load.message}</p>
          <p className="muted small">{t('mandi.notconfigured.note')}</p>
        </Card>
      ) : null}

      {load.kind === 'error' ? <ErrorState message={load.message} /> : null}

      {load.kind === 'ok' ? (
        <Card>
          <h3 className="card-title">{t('mandi.fresh')}</h3>
          {/* note_hi is real backend source text; not invented. */}
          {lang === 'hi' && load.data.note_hi ? <p className="muted small">{load.data.note_hi}</p> : null}
          {load.data.records.length === 0 ? (
            <EmptyState message={t('mandi.no.records')} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">
                  {t('mandi.fresh')} · {t('mandi.unit')}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{t('mandi.col.commodity')}</th>
                    <th scope="col">{t('mandi.col.market')}</th>
                    <th scope="col">{t('mandi.col.place')}</th>
                    <th scope="col">{t('mandi.col.min')}</th>
                    <th scope="col">{t('mandi.col.max')}</th>
                    <th scope="col">{t('mandi.col.modal')}</th>
                    <th scope="col">{t('mandi.col.date')}</th>
                  </tr>
                </thead>
                <tbody>
                  {load.data.records.map((r, i) => {
                    const key = [r.commodity, r.variety, r.market, r.district, r.state, r.arrival_date]
                      .map((x) => x ?? '')
                      .join('|');
                    return (
                      <tr key={`${key}#${i}`}>
                        <td>
                          {r.commodity ?? '—'}
                          {r.variety ? ` (${r.variety})` : ''}
                        </td>
                        <td>{r.market ?? '—'}</td>
                        <td>{[r.district, r.state].filter(Boolean).join(', ') || '—'}</td>
                        <td>{inr(r.min_price_inr)}</td>
                        <td>{inr(r.max_price_inr)}</td>
                        <td>{inr(r.modal_price_inr)}</td>
                        <td>{r.arrival_date ?? '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small">
            {t('mandi.source')}: {load.data.source.attribution} · {t('mandi.retrieved')}: {new Date(load.data.source.retrieved_at).toLocaleString(lang === 'en' ? 'en-IN' : 'hi-IN')} · {t('mandi.unit')}
          </p>
        </Card>
      ) : null}
    </Page>
  );
}
