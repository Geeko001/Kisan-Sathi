import { useCallback, useEffect, useState } from 'react';

import { Card, EmptyState, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { CalendarTask, CropTemplate } from '../../types/api';

const today = () => new Date().toISOString().slice(0, 10);

export function CalendarPage() {
  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const [templates, setTemplates] = useState<CropTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // new task form
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(today());
  const [crop, setCrop] = useState('');

  // template form
  const [cropId, setCropId] = useState('wheat');
  const [planting, setPlanting] = useState(today());
  const [applying, setApplying] = useState(false);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .calendarTasks({})
      .then((r) => setTasks(r.tasks))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : 'कार्य नहीं मिले'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    refresh();
    api.cropTemplates().then((r) => setTemplates(r.templates)).catch(() => undefined);
  }, [refresh]);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await api.createTask({ title: title.trim(), due_date: due, crop_id: crop.trim() || undefined });
      setTitle('');
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'जोड़ने में समस्या');
    }
  }

  async function applyTemplate(e: React.FormEvent) {
    e.preventDefault();
    setApplying(true);
    setError(null);
    try {
      await api.applyCropTemplate(cropId, planting);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'टेम्पलेट लागू नहीं हुआ');
    } finally {
      setApplying(false);
    }
  }

  async function toggle(task: CalendarTask) {
    await api.completeTask(task.id, task.completed === 0).catch(() => undefined);
    refresh();
  }

  async function remove(id: number) {
    await api.deleteTask(id).catch(() => undefined);
    refresh();
  }

  const pending = tasks.filter((t) => t.completed === 0);
  const done = tasks.filter((t) => t.completed === 1);

  return (
    <Page title="कैलेंडर · Calendar" subtitle="फसल कैलेंडर + कार्य · टेम्पलेट सामान्य अनुमान हैं">
      <Card>
        <h3 className="card-title">फसल टेम्पलेट लगाएँ · Apply crop template</h3>
        <form onSubmit={applyTemplate} className="field">
          <label className="field-label" htmlFor="cropId">फसल</label>
          <select id="cropId" className="input" value={cropId} onChange={(e) => setCropId(e.target.value)}>
            {(templates.length ? templates : [{ crop_id: 'wheat', name: 'Wheat', name_hi: 'गेहूँ' } as CropTemplate]).map((t) => (
              <option key={t.crop_id} value={t.crop_id}>{t.name_hi} · {t.name}</option>
            ))}
          </select>
          <label className="field-label" htmlFor="planting">बुवाई/रोपाई तारीख · Planting date</label>
          <input id="planting" type="date" className="input" value={planting} onChange={(e) => setPlanting(e.target.value)} />
          <button type="submit" className="btn" disabled={applying} style={{ marginTop: '0.5rem' }}>
            {applying ? '…' : 'कार्य बनाएँ'}
          </button>
        </form>
        <p className="muted small">टेम्पलेट से बने कार्य आंचलिक सामान्य अनुमान हैं — ज़रूरत अनुसार बदलें।</p>
      </Card>

      <Card>
        <h3 className="card-title">अपना कार्य जोड़ें</h3>
        <form onSubmit={addTask} className="field">
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="कार्य" maxLength={200} />
          <input type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} />
          <input className="input" value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="फसल (वैकल्पिक)" maxLength={100} />
          <button type="submit" className="btn" style={{ marginTop: '0.5rem' }}>जोड़ें</button>
        </form>
      </Card>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}
      {loading ? <Loading /> : null}

      {!loading && !error ? (
        <Card>
          <h3 className="card-title">बाक़ी कार्य · {pending.length}</h3>
          {pending.length === 0 ? <EmptyState message="कोई बाक़ी कार्य नहीं।" /> : (
            <ul className="task-list">
              {pending.map((t) => (
                <li key={t.id} className="task-row">
                  <button type="button" className="check" onClick={() => toggle(t)} aria-label="पूरा करें">☐</button>
                  <span className="task-title">{t.title}</span>
                  <span className="muted small">{t.due_date}{t.crop_id ? ` · ${t.crop_id}` : ''}</span>
                  <button type="button" className="btn btn-small" onClick={() => remove(t.id)}>हटाएँ</button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {done.length ? (
        <Card>
          <h3 className="card-title">पूरे हुए · {done.length}</h3>
          <ul className="task-list">
            {done.map((t) => (
              <li key={t.id} className="task-row task-done">
                <button type="button" className="check" onClick={() => toggle(t)} aria-label="अपूरा करें">☑</button>
                <span className="task-title">{t.title}</span>
                <span className="muted small">{t.due_date}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </Page>
  );
}
