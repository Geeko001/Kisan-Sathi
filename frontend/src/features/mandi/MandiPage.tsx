import { useState } from 'react';

import { Card, EmptyState, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { MandiResponse } from '../../types/api';

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ok'; data: MandiResponse }
  | { kind: 'not-configured'; message: string }
  | { kind: 'error'; message: string };

export function MandiPage() {
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [commodity, setCommodity] = useState('');
  const [load, setLoad] = useState<Load>({ kind: 'idle' });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoad({ kind: 'loading' });
    try {
      const data = await api.mandi({
        state: state.trim(),
        district: district.trim(),
        commodity: commodity.trim(),
        limit: 50,
      });
      setLoad({ kind: 'ok', data });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'NOT_CONFIGURED') {
        setLoad({ kind: 'not-configured', message: err.message });
      } else {
        setLoad({ kind: 'error', message: err instanceof ApiError ? err.message : 'मंडी डेटा नहीं मिला' });
      }
    }
  }

  return (
    <Page title="मंडी भाव · Mandi" subtitle="सरकारी मंडी कीमतें · AGMARKNET / data.gov.in">
      <form className="card" onSubmit={onSubmit}>
        <div className="field">
          <label className="field-label" htmlFor="st">राज्य · State</label>
          <input id="st" className="input" value={state} onChange={(e) => setState(e.target.value)} placeholder="जैसे: Uttar Pradesh" maxLength={100} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="di">ज़िला · District</label>
          <input id="di" className="input" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="जैसे: Agra" maxLength={100} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="cm">फसल / माल · Commodity</label>
          <input id="cm" className="input" value={commodity} onChange={(e) => setCommodity(e.target.value)} placeholder="जैसे: Wheat" maxLength={100} />
        </div>
        <button type="submit" className="btn">भाव देखें</button>
      </form>

      {load.kind === 'loading' ? <Loading label="मंडी भाव लाए जा रहे हैं…" /> : null}

      {load.kind === 'not-configured' ? (
        <Card>
          <h3 className="card-title">मंडी डेटा उपलब्ध नहीं · not configured</h3>
          <p>{load.message}</p>
          <p className="muted small">
            कोई नकली भाव नहीं दिखाया जाता। data.gov.in से मुफ़्त की को सर्वर पर सेट करने पर असली सरकारी कीमतें आएँगी।
          </p>
        </Card>
      ) : null}

      {load.kind === 'error' ? <ErrorState message={load.message} /> : null}

      {load.kind === 'ok' ? (
        <Card>
          <h3 className="card-title">ताज़ा भाव · Fresh prices</h3>
          <p className="muted small">{load.data.note_hi}</p>
          {load.data.records.length === 0 ? (
            <EmptyState message="इस फ़िल्टर पर कोई रिकॉर्ड नहीं।" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>माल</th><th>मंडी</th><th>ज़िला/राज्य</th><th>न्यूनतम</th><th>अधिकतम</th><th>मॉडल</th><th>तारीख</th>
                  </tr>
                </thead>
                <tbody>
                  {load.data.records.map((r, i) => (
                    <tr key={i}>
                      <td>{r.commodity ?? '—'}{r.variety ? ` (${r.variety})` : ''}</td>
                      <td>{r.market ?? '—'}</td>
                      <td>{[r.district, r.state].filter(Boolean).join(', ') || '—'}</td>
                      <td>{r.min_price_inr ?? '—'}</td>
                      <td>{r.max_price_inr ?? '—'}</td>
                      <td>{r.modal_price_inr ?? '—'}</td>
                      <td>{r.arrival_date ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small">
            स्रोत: {load.data.source.attribution} · प्राप्त: {new Date(load.data.source.retrieved_at).toLocaleString('hi-IN')} · इकाई ₹/क्विंटल
          </p>
        </Card>
      ) : null}
    </Page>
  );
}
