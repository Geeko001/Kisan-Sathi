import { useCallback, useEffect, useState } from 'react';

import { Card, EmptyState, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { Expense, Reminder } from '../../types/api';

const today = () => new Date().toISOString().slice(0, 10);
const EXP_CATS = ['बीज', 'खाद', 'कीटनाशक', 'सिंचाई', 'श्रम', 'मशीनरी', 'अन्य'];

/** Farm management hub (P4): expenses + reminders. */
export function FarmPage() {
  return (
    <Page title="खेत प्रबंधन · Farm" subtitle="खर्च और याद-दिलाने वाले · आपके डिवाइस पर सेव">
      <ExpensesCard />
      <RemindersCard />
    </Page>
  );
}

function ExpensesCard() {
  const [entries, setEntries] = useState<Expense[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXP_CATS[0]);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(today());
  const [crop, setCrop] = useState('');

  const refresh = useCallback(() => {
    setLoading(true);
    api
      .expenses({ limit: 50 })
      .then((r) => { setEntries(r.entries); setTotal(r.total_amount); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'खर्च नहीं मिला'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(refresh, [refresh]);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!description.trim() || !Number.isFinite(amt) || amt < 0 || !amount.trim()) return;
    try {
      await api.createExpense({ amount: amt, category, description: description.trim(), date, crop: crop.trim() || undefined });
      setAmount(''); setDescription(''); setCrop('');
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'जोड़ने में समस्या');
    }
  }

  async function onDelete(id: number) {
    await api.deleteExpense(id).catch(() => undefined);
    refresh();
  }

  return (
    <Card>
      <h3 className="card-title">खर्च · Expenses</h3>
      <p className="temp-big" style={{ fontSize: '1.4rem' }}>₹ {total.toLocaleString('hi-IN')}<span className="muted small"> कुल</span></p>

      <form onSubmit={onAdd} className="field">
        <div className="row">
          <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="₹ राशि" inputMode="decimal" style={{ maxWidth: '7rem' }} aria-label="राशि" />
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="श्रेणी">
            {EXP_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="विवरण" maxLength={300} />
        <div className="row">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label="तारीख" />
          <input className="input" value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="फसल (वैकल्पिक)" maxLength={100} />
        </div>
        <button type="submit" className="btn" style={{ marginTop: '0.5rem' }}>जोड़ें</button>
      </form>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}
      {loading ? <Loading /> : null}
      {!loading && !error ? (
        entries.length === 0 ? <EmptyState message="कोई खर्च नहीं डाला।" /> : (
          <ul className="task-list">
            {entries.map((x) => (
              <li key={x.id} className="task-row">
                <span className="task-title">₹ {x.amount} · {x.description}</span>
                <span className="muted small">{x.category} · {x.date}</span>
                <button type="button" className="btn btn-small" onClick={() => onDelete(x.id)}>हटाएँ</button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </Card>
  );
}

function RemindersCard() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState(today());

  const refresh = useCallback(() => {
    setLoading(true);
    api.reminders(undefined).then((r) => setReminders(r.reminders)).catch(() => undefined).finally(() => setLoading(false));
  }, []);

  useEffect(refresh, [refresh]);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await api.createReminder({ title: title.trim(), due_at: dueAt }).catch(() => undefined);
    setTitle('');
    refresh();
  }

  async function toggle(r: Reminder) {
    await api.completeReminder(r.id, r.completed === 0).catch(() => undefined);
    refresh();
  }

  async function onDelete(id: number) {
    await api.deleteReminder(id).catch(() => undefined);
    refresh();
  }

  return (
    <Card>
      <h3 className="card-title">याद दिलाएँ · Reminders</h3>
      <p className="muted small">सिर्फ़ इस ऐप में दिखते हैं — पुश नोटिफ़िकेशन नहीं।</p>

      <form onSubmit={onAdd} className="field">
        <div className="row">
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="याद दिलाएँ…" maxLength={200} />
          <input type="date" className="input" value={dueAt} onChange={(e) => setDueAt(e.target.value)} aria-label="तारीख" style={{ maxWidth: '10rem' }} />
        </div>
        <button type="submit" className="btn" style={{ marginTop: '0.5rem' }}>जोड़ें</button>
      </form>

      {loading ? <Loading /> : null}
      {!loading ? (
        reminders.length === 0 ? <EmptyState message="कोई रिमाइंडर नहीं।" /> : (
          <ul className="task-list">
            {reminders.map((r) => (
              <li key={r.id} className={r.completed ? 'task-row task-done' : 'task-row'}>
                <button type="button" className="check" onClick={() => toggle(r)} aria-label="टॉगल">{r.completed ? '☑' : '☐'}</button>
                <span className="task-title">{r.title}</span>
                <span className="muted small">{r.due_at}</span>
                <button type="button" className="btn btn-small" onClick={() => onDelete(r.id)}>हटाएँ</button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </Card>
  );
}
