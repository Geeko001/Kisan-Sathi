import { useCallback, useEffect, useState } from 'react';

import { Card, EmptyState, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { DiaryEntry } from '../../types/api';

const CATEGORIES = ['सिंचाई', 'बुवाई', 'उर्वरक', 'कीटनाशक', 'कटाई', 'बिक्री', 'खर्च', 'अन्य'];
const today = () => new Date().toISOString().slice(0, 10);

export function DiaryPage() {
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [crop, setCrop] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(today());
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .diary({ limit: 50 })
      .then((r) => setEntries(r.entries))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'डायरी नहीं मिली'))
      .finally(() => setLoading(false));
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

  return (
    <Page title="खेत डायरी · Diary" subtitle="असली गतिविधियाँ, आपके डिवाइस पर सेव">
      <Card>
        <h3 className="card-title">गतिविधि जोड़ें</h3>
        <form onSubmit={onAdd} className="field">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="श्रेणी">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input className="input" value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="फसल (वैकल्पिक)" maxLength={100} />
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="क्या हुआ?" maxLength={500} />
          <div className="row">
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label="तारीख" />
            <input className="input" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="मात्रा" inputMode="decimal" style={{ maxWidth: '6rem' }} />
            <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="इकाई" maxLength={30} style={{ maxWidth: '7rem' }} />
          </div>
          <button type="submit" className="btn" style={{ marginTop: '0.5rem' }}>जोड़ें</button>
        </form>
      </Card>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}
      {loading ? <Loading /> : null}

      {!loading && !error ? (
        <Card>
          {entries.length === 0 ? <EmptyState message="अभी कोई एंट्री नहीं।" /> : (
            <ul className="task-list">
              {entries.map((e) => (
                <li key={e.id} className="diary-row">
                  <div>
                    <strong>{e.category}</strong>
                    {e.crop ? <span className="muted"> · {e.crop}</span> : null}
                    <span className="muted small"> · {e.date}</span>
                    <p>{e.description}</p>
                    {e.quantity != null ? <p className="muted small">मात्रा: {e.quantity} {e.unit ?? ''}</p> : null}
                  </div>
                  <button type="button" className="btn btn-small" onClick={() => onDelete(e.id)}>हटाएँ</button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </Page>
  );
}
