import { useCallback, useEffect, useState } from 'react';

import { Card, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { Scheme } from '../../types/api';

type Load =
  | { kind: 'loading' }
  | { kind: 'ok'; schemes: Scheme[] }
  | { kind: 'error'; message: string };

export function SchemesPage() {
  const [q, setQ] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [load, setLoad] = useState<Load>({ kind: 'loading' });

  const fetchSchemes = useCallback((query: string) => {
    setLoad({ kind: 'loading' });
    api
      .schemes(query || undefined)
      .then((res) => setLoad({ kind: 'ok', schemes: res.schemes }))
      .catch((err: unknown) =>
        setLoad({ kind: 'error', message: err instanceof ApiError ? err.message : 'योजनाएँ नहीं मिल पाईं' }),
      );
  }, []);

  useEffect(() => fetchSchemes(appliedQ), [appliedQ, fetchSchemes]);

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    setAppliedQ(q.trim());
  }

  return (
    <Page title="सरकारी योजनाएँ · Schemes" subtitle="किसानों के लिए क्यूरेटेड · आधिकारिक स्रोत">
      <form className="card" onSubmit={onSearch} role="search">
        <label className="field-label" htmlFor="sq">
          योजना खोजें
        </label>
        <div className="row">
          <input
            id="sq"
            className="input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="जैसे: फसल बीमा, कर्ज़, पानी…"
            maxLength={200}
          />
          <button type="submit" className="btn">
            खोजें
          </button>
        </div>
      </form>

      {load.kind === 'loading' ? <Loading /> : null}
      {load.kind === 'error' ? <ErrorState message={load.message} onRetry={() => fetchSchemes(appliedQ)} /> : null}

      {load.kind === 'ok'
        ? load.schemes.map((s) => <SchemeCard key={s.id} s={s} />)
        : null}

      <p className="muted small">
        कोई भी पात्रता गारंटी नहीं है — हमेशा आधिकारिक पोर्टल पर जाँच करें। हर एंट्री पर सत्यापन तारीख है।
      </p>
    </Page>
  );
}

function SchemeCard({ s }: { s: Scheme }) {
  return (
    <Card>
      <h3 className="card-title">
        {s.name_hi} <span className="muted small">· {s.name}</span>
      </h3>
      <p className="muted small">
        {s.level} · {s.applicable_region} · {s.category}
      </p>
      <p>{s.summary_hi}</p>
      <p className="muted">{s.summary}</p>
      <p className="small">
        <strong>पात्रता:</strong> {s.eligibility_summary}
      </p>
      <p className="small">
        <strong>लाभ:</strong> {s.benefits.join(' · ')}
      </p>
      <p className="small">
        <strong>आवेदन:</strong> {s.application_process.join(' · ')}
      </p>
      <p className="small">
        <a href={s.official_url} target="_blank" rel="noreferrer noopener">
          आधिकारिक पोर्टल ↗
        </a>{' '}
        · सत्यापित: {s.verified_at}
      </p>
    </Card>
  );
}
