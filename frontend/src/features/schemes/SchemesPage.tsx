import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Landmark, Search } from 'lucide-react';

import { Card, EmptyState, ErrorState, Page, SkeletonList } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { Scheme } from '../../types/api';
import { useLang, useT } from '../../i18n/Language';
import { bilingual } from '../../i18n/Language';

type Load =
  | { kind: 'loading' }
  | { kind: 'ok'; schemes: Scheme[] }
  | { kind: 'error'; message: string };

export function SchemesPage() {
  const t = useT();
  const { lang } = useLang();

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
    <Page title={t('schemes.title')} subtitle={t('schemes.subtitle')}>
      <form className="card" onSubmit={onSearch} role="search">
        <label className="field-label" htmlFor="sq">
          {t('schemes.search')}
        </label>
        <div className="row">
          <input
            id="sq"
            name="scheme"
            type="search"
            className="input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('schemes.placeholder')}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="search"
          />
          <button type="submit" className="btn">
            <Search aria-hidden="true" className="icon icon-sm" /> {t('form.search')}
          </button>
        </div>
      </form>

      {load.kind === 'loading' ? <SkeletonList rows={3} /> : null}
      {load.kind === 'error' ? <ErrorState message={load.message} onRetry={() => fetchSchemes(appliedQ)} /> : null}

      {load.kind === 'ok' ? (
        load.schemes.length ? (
          load.schemes.map((s) => <SchemeCard key={s.id} s={s} lang={lang} t={t} />)
        ) : (
          <EmptyState message={t('schemes.none')} />
        )
      ) : null}

      <p className="muted small">{t('schemes.disclaimer')}</p>
    </Page>
  );
}

function SchemeCard({ s, lang, t }: { s: Scheme; lang: 'hi' | 'en'; t: ReturnType<typeof useT> }) {
  return (
    <Card>
      <h3 className="card-title">
        <Landmark aria-hidden="true" className="icon icon-sm" /> {bilingual(lang, s.name_hi, s.name)}
      </h3>
      <p className="muted small">
        {s.level} · {s.applicable_region} · {s.category}
      </p>
      <p>{bilingual(lang, s.summary_hi, s.summary)}</p>
      <p className="small">
        <strong>{t('schemes.eligibility')}:</strong> {s.eligibility_summary}
      </p>
      <p className="small">
        <strong>{t('schemes.benefits')}:</strong> {s.benefits.join(' · ')}
      </p>
      <p className="small">
        <strong>{t('schemes.apply')}:</strong> {s.application_process.join(' · ')}
      </p>
      <p className="small">
        <a href={s.official_url} target="_blank" rel="noreferrer noopener">
          {t('schemes.portal')} <ExternalLink aria-hidden="true" className="icon icon-sm" />
        </a>{' '}
        · {t('schemes.verified')}: {s.verified_at}
      </p>
    </Card>
  );
}
