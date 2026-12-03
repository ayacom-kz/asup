import { useState } from 'react';
import { IconCircleCheck, IconAlertTriangle, IconCloudOff } from '@tabler/icons-react';
import { EXTRAS, MAIN_MEALS, can } from '../data.js';
import { validateSchedule, scheduleSummaryError } from '../logic.js';
import * as S from '../store.js';
import { Button, Checkbox, Spinner } from '../ui.jsx';
import { PageHead } from './AdminApp.jsx';

// Общие настройки. Расписание каждой столовой задаётся в её карточке; здесь — значения для новых столовых и правила выдачи.
export function Settings({ demo }) {
  const s = S.useStore();
  return <SettingsForm key={JSON.stringify(s.settings.system)} demo={demo} />;
}

function SettingsForm({ demo }) {
  const s = S.useStore();
  const saved = s.settings.system;
  const init = structuredClone(saved);
  if (demo === 'overlap') init.schedule.lunch.end = '18:30';
  const [v, setV] = useState(init);
  const [errors, setErrors] = useState(demo === 'overlap' ? validateSchedule(init.schedule) : {});
  const [summary, setSummary] = useState(demo === 'overlap' ? scheduleSummaryError(validateSchedule(init.schedule)) : '');
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const editable = can(s.admin.role, 'settings', 'edit');
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const up = (patch) => { setV((x) => ({ ...x, ...patch })); setSummary(''); S.clearSavedNote(); };
  const setTime = (meal, key, value) => {
    const schedule = { ...v.schedule, [meal]: { ...v.schedule[meal], [key]: value } };
    up({ schedule });
    if (Object.keys(errors).length) setErrors(validateSchedule(schedule));
  };
  const save = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      const r = S.saveSettings(v);
      if (r.error) { setSaveError(true); return; }
      setSaveError(false);
      if (r.errors) { setErrors(r.errors); setSummary(r.summary); return; }
      setErrors({});
    }, 500);
  };
  return (
    <>
      <PageHead title="Общие настройки" />
      {summary && <div className="note red row"><IconAlertTriangle size={20} /><span>{summary}</span></div>}
      {saveError && <div className="note red row"><IconCloudOff size={20} /><span>Не удалось сохранить: центр не ответил. Значения остались в форме — повторите сохранение.</span></div>}
      {s.settings.savedNote && !dirty && <div className="note green row"><IconCircleCheck size={20} /><span>Настройки сохранены.</span></div>}
      {!editable && <div className="note blue">Ваша роль позволяет только просматривать настройки.</div>}
      <div className="settings-main">
        <section className="panel">
          <h3>Расписание для новых столовых</h3>
          {MAIN_MEALS.map((m) => (
            <div className={`win-row ${errors[m.id] ? 'has-err' : ''}`} key={m.id}>
              <b>{m.label}</b>
              <label className="field"><span>Начало</span><input type="time" value={v.schedule[m.id].start} disabled={!editable} className={errors[m.id] ? 'invalid' : ''} onChange={(e) => setTime(m.id, 'start', e.target.value)} /></label>
              <label className="field"><span>Окончание</span><input type="time" value={v.schedule[m.id].end} disabled={!editable} className={errors[m.id] ? 'invalid' : ''} onChange={(e) => setTime(m.id, 'end', e.target.value)} /></label>
              {errors[m.id] && <em className="field-error">{errors[m.id]}</em>}
            </div>
          ))}
        </section>
        <section className="panel">
          <h3>Дополнительное питание</h3>
          <div className="row-gap wrap">
            {EXTRAS.map((e) => <Checkbox key={e.id} disabled={!editable} checked={v.extras[e.id]} onChange={(c) => up({ extras: { ...v.extras, [e.id]: c } })}>{e.label}</Checkbox>)}
          </div>
          <Checkbox disabled={!editable} checked={v.dryReplacesLunch} onChange={(c) => up({ dryReplacesLunch: c })}>Сухой паёк заменяет обед</Checkbox>
        </section>
        {editable && (
          <div className="form-foot">
            <Button onClick={() => { setV(structuredClone(saved)); setErrors({}); setSummary(''); }} disabled={!dirty}>Отменить изменения</Button>
            <Button kind="primary" onClick={save} disabled={saving}>{saving ? <><Spinner /> Сохраняем</> : 'Сохранить'}</Button>
          </div>
        )}
      </div>
    </>
  );
}
