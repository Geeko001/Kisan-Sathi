import { useCallback, useEffect, useState } from 'react';
import { Bell, Circle, CheckCircle2, IndianRupee, Plus, Trash2, Wallet } from 'lucide-react';

import { Card, EmptyState, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { Expense, Reminder } from '../../types/api';
import { todayLocal } from '../../lib/date';
import { useLang, useT } from '../../i18n/Language';

// App-defined categories: stable Hindi VALUE (stored), bilingual LABEL shown.
const EXP_CATS: { value: string; hi: string; en: string }[] = [
  { value: 'बीज', hi: 'बीज', en: 'Seeds' },
  { value: 'खाद', hi: 'खाद', en: 'Fertilizer' },
  { value: 'कीटनाशक', hi: 'कीटनाशक', en: 'Pesticide' },
  { value: 'सिंचाई', hi: 'सिंचाई', en: 'Irrigation' },
  { value: 'श्रम', hi: 'श्रम', en: 'Labour' },
  { value: 'मशीनरी', hi: 'मशीनरी', en: 'Machinery' },
  { value: 'अन्य', hi: 'अन्य', en: 'Other' },
];

/** Farm management hub (P4): expenses + reminders. */
export function FarmPage() {
  const t = useT();
  return (
    <Page title={t('farm.title')} subtitle={t('farm.subtitle')}>
      <ExpensesCard />
      <RemindersCard />
    </Page>
  );
}

function ExpensesCard() {
  const t = useT();
  const { lang } = useLang();
  const locale = lang === 'en' ? 'en-IN' : 'hi-IN';

  const [entries, setEntries] = useState<Expense[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXP_CATS[0].value);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [crop, setCrop] = useState('');

  const refresh = useCallback(() => {
    setLoading(true);
    api
      .expenses({ limit: 50 })
      .then((r) => {
        setEntries(r.entries);
        setTotal(r.total_amount);
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : t('farm.err.expense')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(refresh, [refresh]);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!description.trim() || !Number.isFinite(amt) || amt < 0 || !amount.trim()) return;
    try {
      await api.createExpense({ amount: amt, category, description: description.trim(), date, crop: crop.trim() || undefined });
      setAmount('');
      setDescription('');
      setCrop('');
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'जोड़ने में समस्या');
    }
  }

  async function onDelete(id: number) {
    await api.deleteExpense(id).catch(() => undefined);
    refresh();
  }

  const catLabel = (v: string) => {
    const c = EXP_CATS.find((x) => x.value === v);
    return c ? (lang === 'en' ? c.en : c.hi) : v;
  };

  return (
    <Card>
      <h3 className="card-title">
        <Wallet aria-hidden="true" className="icon icon-sm" /> {t('farm.expenses')}
      </h3>
      <p className="temp-big" style={{ fontSize: '1.5rem' }}>
        <IndianRupee aria-hidden="true" className="icon" /> {total.toLocaleString(locale)}
        <span className="muted small"> {t('farm.total')}</span>
      </p>

      <form onSubmit={onAdd} className="field">
        <div className="row">
          <label className="sr-only" htmlFor="exp-amount">
            {t('farm.amount')}
          </label>
          <input
            id="exp-amount"
            name="amount"
            className="input"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={t('farm.amount.ph')}
            inputMode="decimal"
            style={{ maxWidth: '8rem' }}
            aria-label={t('farm.amount')}
          />
          <label className="sr-only" htmlFor="exp-cat">
            {t('farm.category')}
          </label>
          <select id="exp-cat" name="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t('farm.category')}>
            {EXP_CATS.map((c) => (
              <option key={c.value} value={c.value}>
                {lang === 'en' ? c.en : c.hi}
              </option>
            ))}
          </select>
        </div>
        <label className="sr-only" htmlFor="exp-desc">
          {t('farm.desc')}
        </label>
        <input id="exp-desc" name="description" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('farm.desc.ph')} maxLength={300} />
        <div className="row">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label={t('form.date')} />
          <input className="input" value={crop} onChange={(e) => setCrop(e.target.value)} placeholder={t('form.crop.optional')} maxLength={100} aria-label={t('form.crop')} />
        </div>
        <button type="submit" className="btn" style={{ marginTop: '0.5rem' }}>
          <Plus aria-hidden="true" className="icon icon-sm" /> {t('form.add')}
        </button>
      </form>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}
      {loading ? <Loading /> : null}
      {!loading && !error ? (
        entries.length === 0 ? (
          <EmptyState message={t('farm.no.expenses')} />
        ) : (
          <ul className="task-list">
            {entries.map((x) => (
              <li key={x.id} className="task-row">
                <span className="task-title">
                  <IndianRupee aria-hidden="true" className="icon icon-sm" /> {x.amount.toLocaleString(locale)} · {x.description}
                </span>
                <span className="muted small">
                  {catLabel(x.category)} · {x.date}
                </span>
                <button type="button" className="btn btn-small" onClick={() => onDelete(x.id)}>
                  <Trash2 aria-hidden="true" className="icon icon-sm" /> {t('form.delete')}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </Card>
  );
}

function RemindersCard() {
  const t = useT();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState(todayLocal());

  const refresh = useCallback(() => {
    setLoading(true);
    api
      .reminders(undefined)
      .then((r) => setReminders(r.reminders))
      .catch(() => undefined)
      .finally(() => setLoading(false));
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
      <h3 className="card-title">
        <Bell aria-hidden="true" className="icon icon-sm" /> {t('farm.reminders')}
      </h3>
      <p className="muted small">{t('farm.reminder.note')}</p>

      <form onSubmit={onAdd} className="field">
        <div className="row">
          <label className="sr-only" htmlFor="rem-title">
            {t('farm.reminders')}
          </label>
          <input id="rem-title" name="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('farm.reminder.ph')} maxLength={200} />
          <input type="date" className="input" value={dueAt} onChange={(e) => setDueAt(e.target.value)} aria-label={t('form.date')} style={{ maxWidth: '11rem' }} />
        </div>
        <button type="submit" className="btn" style={{ marginTop: '0.5rem' }}>
          <Plus aria-hidden="true" className="icon icon-sm" /> {t('form.add')}
        </button>
      </form>

      {loading ? <Loading /> : null}
      {!loading ? (
        reminders.length === 0 ? (
          <EmptyState message={t('farm.no.reminders')} />
        ) : (
          <ul className="task-list">
            {reminders.map((r) => (
              <li key={r.id} className={r.completed ? 'task-row task-done' : 'task-row'}>
                <button type="button" className="check" onClick={() => toggle(r)} aria-label={t('farm.toggle')} aria-pressed={r.completed === 1}>
                  {r.completed ? <CheckCircle2 aria-hidden="true" /> : <Circle aria-hidden="true" />}
                </button>
                <span className="task-title">{r.title}</span>
                <span className="muted small">{r.due_at}</span>
                <button type="button" className="btn btn-small" onClick={() => onDelete(r.id)}>
                  <Trash2 aria-hidden="true" className="icon icon-sm" /> {t('form.delete')}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </Card>
  );
}
