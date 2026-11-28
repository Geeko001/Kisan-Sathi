import { useCallback, useEffect, useState } from 'react';
import { NotebookPen, Plus, Trash2 } from 'lucide-react';

import { Card, EmptyState, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { DiaryEntry } from '../../types/api';
import { todayLocal } from '../../lib/date';
import { useLang, useT } from '../../i18n/Language';

// App-defined categories: stable Hindi VALUE (stored), bilingual LABEL shown.
const CATEGORIES: { value: string; hi: string; en: string }[] = [
  { value: 'सिंचाई', hi: 'सिंचाई', en: 'Irrigation' },
  { value: 'बुवाई', hi: 'बुवाई', en: 'Sowing' },
  { value: 'उर्वरक', hi: 'उर्वरक', en: 'Fertilizer' },
  { value: 'कीटनाशक', hi: 'कीटनाशक', en: 'Pesticide' },
  { value: 'कटाई', hi: 'कटाई', en: 'Harvest' },
  { value: 'बिक्री', hi: 'बिक्री', en: 'Sale' },
  { value: 'खर्च', hi: 'खर्च', en: 'Expense' },
  { value: 'अन्य', hi: 'अन्य', en: 'Other' },
];

export function DiaryPage() {
  const t = useT();
  const { lang } = useLang();

  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState(CATEGORIES[0].value);
  const [crop, setCrop] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .diary({ limit: 50 })
      .then((r) => setEntries(r.entries))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : t('diary.err')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(refresh, [refresh]);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim()) return;
    try {
      await api.createDiaryEntry({
        category,
        crop: crop.trim() || undefined,
        description: description.trim(),
        date,
        quantity: quantity.trim() ? Number(quantity) : undefined,
        unit: unit.trim() || undefined,
      });
      setDescription('');
      setQuantity('');
      setUnit('');
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'जोड़ने में समस्या');
    }
  }

  async function onDelete(id: number) {
    await api.deleteDiaryEntry(id).catch(() => undefined);
    refresh();
  }

  const catLabel = (v: string) => {
    const c = CATEGORIES.find((x) => x.value === v);
    return c ? (lang === 'en' ? c.en : c.hi) : v;
  };

  return (
    <Page title={t('diary.title')} subtitle={t('diary.subtitle')}>
      <Card>
        <h3 className="card-title">
          <NotebookPen aria-hidden="true" className="icon icon-sm" /> {t('diary.add')}
        </h3>
        <form onSubmit={onAdd} className="field">
          <label className="sr-only" htmlFor="diary-cat">
            {t('farm.category')}
          </label>
          <select id="diary-cat" name="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t('farm.category')}>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {lang === 'en' ? c.en : c.hi}
              </option>
            ))}
          </select>
          <input className="input" value={crop} onChange={(e) => setCrop(e.target.value)} placeholder={t('form.crop.optional')} maxLength={100} aria-label={t('form.crop')} />
          <label className="sr-only" htmlFor="diary-desc">
            {t('diary.desc.ph')}
          </label>
          <input id="diary-desc" name="description" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('diary.desc.ph')} maxLength={500} />
          <div className="row">
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label={t('form.date')} />
            <input className="input" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder={t('diary.qty')} inputMode="decimal" style={{ maxWidth: '7rem' }} aria-label={t('diary.qty')} />
            <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={t('diary.unit')} maxLength={30} style={{ maxWidth: '8rem' }} aria-label={t('diary.unit')} />
          </div>
          <button type="submit" className="btn" style={{ marginTop: '0.5rem' }}>
            <Plus aria-hidden="true" className="icon icon-sm" /> {t('form.add')}
          </button>
        </form>
      </Card>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}
      {loading ? <Loading /> : null}

      {!loading && !error ? (
        <Card>
          {entries.length === 0 ? (
            <EmptyState message={t('diary.no.entries')} />
          ) : (
            <ul className="task-list">
              {entries.map((e) => (
                <li key={e.id} className="diary-row">
                  <div>
                    <strong>{catLabel(e.category)}</strong>
                    {e.crop ? <span className="muted"> · {e.crop}</span> : null}
                    <span className="muted small"> · {e.date}</span>
                    <p>{e.description}</p>
                    {e.quantity != null ? (
                      <p className="muted small">
                        {t('diary.qty')}: {e.quantity} {e.unit ?? ''}
                      </p>
                    ) : null}
                  </div>
                  <button type="button" className="btn btn-small" onClick={() => onDelete(e.id)}>
                    <Trash2 aria-hidden="true" className="icon icon-sm" /> {t('form.delete')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </Page>
  );
}
