import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Circle, ListChecks, Plus, Sprout, Trash2 } from 'lucide-react';

import { Card, EmptyState, ErrorState, Loading, Page } from '../../components/ui';
import { ApiError, api } from '../../services/api';
import type { CalendarTask, CropTemplate } from '../../types/api';
import { todayLocal } from '../../lib/date';
import { useLang, useT, bilingual } from '../../i18n/Language';

export function CalendarPage() {
  const t = useT();
  const { lang } = useLang();

  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const [templates, setTemplates] = useState<CropTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // new task form
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(todayLocal());
  const [crop, setCrop] = useState('');

  // template form
  const [cropId, setCropId] = useState('wheat');
  const [planting, setPlanting] = useState(todayLocal());
  const [applying, setApplying] = useState(false);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .calendarTasks({})
      .then((r) => setTasks(r.tasks))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : t('cal.err')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const pending = tasks.filter((x) => x.completed === 0);
  const done = tasks.filter((x) => x.completed === 1);

  const tpls: CropTemplate[] = templates.length
    ? templates
    : [{ crop_id: 'wheat', name: 'Wheat', name_hi: 'गेहूँ', region_note: '', stages: [] }];

  return (
    <Page title={t('cal.title')} subtitle={t('cal.subtitle')}>
      <Card>
        <h3 className="card-title">
          <Sprout aria-hidden="true" className="icon icon-sm" /> {t('cal.template')}
        </h3>
        <form onSubmit={applyTemplate} className="field">
          <label className="field-label" htmlFor="cropId">
            {t('cal.crop')}
          </label>
          <select id="cropId" name="crop" className="input" value={cropId} onChange={(e) => setCropId(e.target.value)}>
            {tpls.map((x) => (
              <option key={x.crop_id} value={x.crop_id}>
                {bilingual(lang, x.name_hi, x.name)}
              </option>
            ))}
          </select>
          <label className="field-label" htmlFor="planting">
            {t('cal.planting')}
          </label>
          <input id="planting" name="planting" type="date" className="input" value={planting} onChange={(e) => setPlanting(e.target.value)} />
          <button type="submit" className="btn" disabled={applying} style={{ marginTop: '0.5rem' }}>
            {applying ? t('cal.making') : t('cal.make.tasks')}
          </button>
        </form>
        <p className="muted small">{t('cal.template.note')}</p>
      </Card>

      <Card>
        <h3 className="card-title">
          <CalendarDays aria-hidden="true" className="icon icon-sm" /> {t('cal.add.task')}
        </h3>
        <form onSubmit={addTask} className="field">
          <label className="sr-only" htmlFor="task-title">
            {t('cal.task.placeholder')}
          </label>
          <input id="task-title" name="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('cal.task.placeholder')} maxLength={200} />
          <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label={t('form.date')} />
          <input className="input" value={crop} onChange={(e) => setCrop(e.target.value)} placeholder={t('form.crop.optional')} maxLength={100} aria-label={t('form.crop')} />
          <button type="submit" className="btn" style={{ marginTop: '0.5rem' }}>
            <Plus aria-hidden="true" className="icon icon-sm" /> {t('form.add')}
          </button>
        </form>
      </Card>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}
      {loading ? <Loading /> : null}

      {!loading && !error ? (
        <Card>
          <h3 className="card-title">
            <ListChecks aria-hidden="true" className="icon icon-sm" /> {t('cal.pending')} · {pending.length}
          </h3>
          {pending.length === 0 ? (
            <EmptyState message={t('cal.no.pending')} />
          ) : (
            <ul className="task-list">
              {pending.map((x) => (
                <li key={x.id} className="task-row">
                  <button type="button" className="check" onClick={() => toggle(x)} aria-label={t('cal.mark.done')}>
                    <Circle aria-hidden="true" />
                  </button>
                  <span className="task-title">{x.title}</span>
                  <span className="muted small">
                    {x.due_date}
                    {x.crop_id ? ` · ${x.crop_id}` : ''}
                  </span>
                  <button type="button" className="btn btn-small" onClick={() => remove(x.id)}>
                    <Trash2 aria-hidden="true" className="icon icon-sm" /> {t('form.delete')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {done.length ? (
        <Card>
          <h3 className="card-title">
            <CheckCircle2 aria-hidden="true" className="icon icon-sm" /> {t('cal.done')} · {done.length}
          </h3>
          <ul className="task-list">
            {done.map((x) => (
              <li key={x.id} className="task-row task-done">
                <button type="button" className="check" onClick={() => toggle(x)} aria-label={t('cal.mark.undo')}>
                  <CheckCircle2 aria-hidden="true" />
                </button>
                <span className="task-title">{x.title}</span>
                <span className="muted small">{x.due_date}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </Page>
  );
}
