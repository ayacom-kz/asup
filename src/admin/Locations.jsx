import { useState } from 'react';
import { IconSearch, IconChevronRight, IconPlus, IconPencil, IconCloudOff, IconAlertTriangle, IconMapPin } from '@tabler/icons-react';
import { MAIN_MEALS, EXTRAS, TIMEZONES, STATUS_LABEL, DEMO_DATE, can, dateLabel, mealLabel } from '../data.js';
import { dayOf, timeOf, validateSchedule, scheduleText } from '../logic.js';
import * as S from '../store.js';
import { go } from '../router.js';
import { Avatar, Badge, Button, Checkbox, Modal, Spinner, Empty } from '../ui.jsx';
import { PageHead, NotFound } from './AdminApp.jsx';

export const DEV_STATUS = { online: ['Онлайн', 'green'], offline: ['Офлайн', 'red'], connecting: ['Подключается', 'blue'] };
export const CANTEEN_STATE = {
  ok: ['Оборудование онлайн', 'green'], warning: ['Терминал офлайн', 'yellow'], offline: ['Мини-ПК офлайн', 'red'],
  nopc: ['Мини-ПК не привязан', 'grey'], inactive: ['—', 'grey'],
};

export function Locations({ query }) {
  const s = S.useStore();
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState(query.get('location') || 'all');
  const [status, setStatus] = useState('all');
  const [editLoc, setEditLoc] = useState(query.get('add') === 'location' ? 'new' : query.get('edit') ? s.locations.find((l) => l.id === query.get('edit')) : null); // null | 'new' | location
  const edit = can(s.admin.role, 'locations', 'edit');
  const live = S.liveCanteens(s);
  const shown = s.locations.filter((l) => loc === 'all' || l.id === loc);
  const filterC = (c) => (status === 'all' || c.status === status) && `${c.name} ${c.address}`.toLowerCase().includes(q.toLowerCase());
  return (
    <>
      <PageHead title="Локации и столовые">
        {edit && <><Button icon={IconMapPin} onClick={() => setEditLoc('new')}>Добавить локацию</Button>
          <Button kind="primary" icon={IconPlus} onClick={() => go(`/admin/canteens/new${loc !== 'all' ? `?location=${loc}` : ''}`)}>Добавить столовую</Button></>}
      </PageHead>
      <div className="toolbar">
        <label className="search"><IconSearch size={19} /><input placeholder="Столовая или адрес" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск столовой" /></label>
        <select className="select" value={loc} onChange={(e) => setLoc(e.target.value)} aria-label="Локация"><option value="all">Все локации</option>{s.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Статус"><option value="all">Любой статус</option><option value="active">Работает</option><option value="inactive">Не работает</option></select>
        <span className="spacer" /><span className="muted">{s.locations.length} {S.plural(s.locations.length, 'локация', 'локации', 'локаций')} · {s.canteens.length} {S.plural(s.canteens.length, 'столовая', 'столовые', 'столовых')}</span>
      </div>
      {shown.map((l) => {
        const list = live.filter((c) => c.locationId === l.id && filterC(c));
        const total = s.canteens.filter((c) => c.locationId === l.id).length;
        if (!list.length && (q || status !== 'all')) return null;
        return (
          <section key={l.id} className="panel loc-panel">
            <header className="loc-head">
              <div><h2>{l.name}</h2><p className="muted">{l.region || 'Регион не указан'} · {total} {S.plural(total, 'столовая', 'столовые', 'столовых')}</p></div>
              {edit && <div className="row-gap">
                <Button size="sm" icon={IconPencil} onClick={() => setEditLoc(l)}>Изменить</Button>
                <Button size="sm" icon={IconPlus} onClick={() => go(`/admin/canteens/new?location=${l.id}`)}>Столовая</Button>
              </div>}
            </header>
            {list.length ? (
              <div className="table-wrap">
                <table className="tbl rows-link">
                  <thead><tr><th>Столовая</th><th>Часовой пояс</th><th>Расписание питания</th><th>Оборудование</th><th>Статус</th><th aria-label="Открыть" /></tr></thead>
                  <tbody>
                    {list.map((c) => (
                      <tr key={c.id} onClick={() => go(`/admin/canteens/${c.id}`)}>
                        <td><b>{c.name}</b><small>{c.address}</small></td>
                        <td>{c.tz}</td>
                        <td className="small">{scheduleText(c.schedule)}</td>
                        <td>{c.state === 'inactive' ? <span className="muted">—</span> : <Badge tone={CANTEEN_STATE[c.state][1]}>{CANTEEN_STATE[c.state][0]}</Badge>}</td>
                        <td><Badge tone={STATUS_LABEL[c.status][1]}>{STATUS_LABEL[c.status][0]}</Badge></td>
                        <td><button type="button" className="row-btn" aria-label={`Открыть ${c.name}`}><IconChevronRight size={18} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted pad">В локации пока нет столовых.</p>}
          </section>
        );
      })}
      {editLoc && <LocationForm loc={editLoc === 'new' ? null : editLoc} onClose={() => setEditLoc(null)} />}
    </>
  );
}

function LocationForm({ loc, onClose }) {
  const [form, setForm] = useState({ name: loc?.name ?? '', region: loc?.region ?? '' });
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState(false);
  const save = () => {
    const r = S.saveLocation(loc?.id ?? null, form);
    if (r.error) { setSaveError(true); return; }
    if (r.errors) { setErrors(r.errors); return; }
    onClose();
  };
  return (
    <Modal title={loc ? 'Изменить локацию' : 'Новая локация'} onClose={onClose} width={520} actions={<span />}>
      {saveError && <div className="note red row"><IconCloudOff size={20} /><span>Не удалось сохранить: центр не ответил.</span></div>}
      <label className="field"><span>Название</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={errors.name ? 'invalid' : ''} placeholder="Например: Жанаталап" autoFocus />{errors.name && <em className="field-error">{errors.name}</em>}</label>
      <label className="field"><span>Район, область</span><input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></label>
      <div className="modal-actions"><Button onClick={onClose}>Отмена</Button><Button kind="primary" onClick={save}>{loc ? 'Сохранить' : 'Добавить локацию'}</Button></div>
    </Modal>
  );
}

// ---------- Карточка столовой ----------
export function Canteen({ id, mode, query }) {
  const s = S.useStore();
  const edit = can(s.admin.role, 'locations', 'edit');
  if (id === 'new') return edit ? <CanteenForm c={null} locationId={query.get('location')} /> : <NotFound />;
  const c = S.liveCanteens(s).find((x) => x.id === Number(id));
  if (!c) return <NotFound />;
  if (mode === 'edit' && edit) return <CanteenForm c={c} demo={query.get('demo')} />;
  return <CanteenView c={c} tab={mode} edit={edit} />;
}

function CanteenView({ c, tab, edit }) {
  const s = S.useStore();
  const devEdit = can(s.admin.role, 'devices', 'edit');
  const extras = EXTRAS.filter((e) => c.extras[e.id]);
  return (
    <>
      <PageHead title={c.name} sub={`${c.location?.name ?? ''} · ${c.address}`} back={['#/admin/locations', 'Локации и столовые']}>
        {edit && <Button kind="primary" icon={IconPencil} onClick={() => go(`/admin/canteens/${c.id}/edit`)}>Изменить</Button>}
      </PageHead>
      <div className="tabs">
        <a href={`#/admin/canteens/${c.id}`} className={!tab ? 'on' : ''}>Карточка</a>
        <a href={`#/admin/canteens/${c.id}/journal`} className={tab === 'journal' ? 'on' : ''}>Журнал столовой</a>
      </div>
      {tab === 'journal' ? <CanteenJournal id={c.id} /> : (
        <>
          <div className="detail-grid">
            <section className="panel">
              <h3>Сведения</h3>
              <dl className="kv">
                <div><dt>Локация</dt><dd>{c.location?.name}</dd></div>
                <div><dt>Адрес</dt><dd>{c.address}</dd></div>
                <div><dt>Часовой пояс</dt><dd>{c.tz}</dd></div>
                <div><dt>Статус</dt><dd><Badge tone={STATUS_LABEL[c.status][1]}>{STATUS_LABEL[c.status][0]}</Badge></dd></div>
              </dl>
            </section>
            <section className="panel">
              <h3>Расписание питания</h3>
              <table className="tbl compact sched">
                <thead><tr><th>Приём пищи</th><th>Начало</th><th>Окончание</th></tr></thead>
                <tbody>{MAIN_MEALS.map((m) => <tr key={m.id}><td><b>{m.label}</b></td><td>{c.schedule[m.id].start}</td><td>{c.schedule[m.id].end}</td></tr>)}</tbody>
              </table>
              <p className="muted">Дополнительное питание: {extras.length ? extras.map((e) => e.label.toLowerCase()).join(', ') : 'не выдаётся'}</p>
            </section>
          </div>
          <section className="panel equip">
            <div className="sec-head">
              <h3>Оборудование</h3>
              {devEdit && <Button size="sm" onClick={() => go(`/admin/devices?canteen=${c.id}`)}>Подключить устройство</Button>}
            </div>
            {c.state === 'offline' && <div className="note red">Мини-ПК не выходит на связь с {c.pc.lastSeen}. Статус терминалов центру неизвестен.</div>}
            {!c.pc && <div className="note">Мини-ПК не привязан: данные столовой не поступают в центр.</div>}
            {(c.pc || c.terminals.length > 0) && (
              <div className="table-wrap">
                <table className="tbl compact rows-link">
                  <thead><tr><th>Устройство</th><th>Модель</th><th>Серийный номер</th><th>IP-адрес</th><th>Статус</th><th>Последняя связь</th></tr></thead>
                  <tbody>
                    {[c.pc, ...c.terminals].filter(Boolean).map((d) => (
                      <tr key={d.id} onClick={() => go(`/admin/devices?open=${d.id}`)}>
                        <td><b>{d.type === 'pc' ? 'Мини-ПК' : d.name}</b></td>
                        <td>{d.model}</td>
                        <td className="mono">{d.serial}</td>
                        <td className="mono">{d.ip || '—'}</td>
                        <td><Badge tone={DEV_STATUS[d.status][1]}>{d.status === 'connecting' && <Spinner size={10} />} {DEV_STATUS[d.status][0]}</Badge></td>
                        <td>{d.lastSeen || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}

function CanteenJournal({ id }) {
  const s = S.useStore();
  const records = s.center.filter((r) => r.pointId === id && dayOf(r.occurredAt) === DEMO_DATE);
  return (
    <div className="panel table-wrap">
      <table className="tbl rows-link">
        <thead><tr><th>Время</th><th>Сотрудник</th><th>Источник</th><th>Результат</th></tr></thead>
        <tbody>
          {records.map((r) => { const per = S.person(s, r.employeeId); return (
            <tr key={r.eventId} onClick={() => go(`/admin/journal/${r.eventId}`)}>
              <td><b>{timeOf(r.occurredAt)}</b><small>{dateLabel(dayOf(r.occurredAt))}</small></td>
              <td>{per ? <span className="who"><Avatar person={per} size={34} /><b>{per.short}</b></span> : <span className="muted">Не определён</span>}</td>
              <td>{r.kind === 'correction' ? 'Корректировка' : r.source === 'manual' ? 'Вручную' : `Терминал ${r.terminal}`}</td>
              <td>{r.kind === 'meal' ? <><Badge tone={r.result === 'issued' ? 'green' : 'yellow'}>{r.result === 'issued' ? 'Выдано' : 'Отказано'}</Badge><small>{r.meal ? mealLabel(r.meal) : 'Вне расписания'}{r.reason && ` · ${r.reason}`}</small></>
                : r.kind === 'terminal' ? (r.result === 'unrecognized' ? <Badge tone="red">Лицо не распознано</Badge> : 'Лицо распознано') : 'Корректировка создана'}</td>
            </tr>); })}
        </tbody>
      </table>
      {!records.length && <Empty title="За сегодня записей нет" />}
    </div>
  );
}

function CanteenForm({ c, locationId, demo }) {
  const s = S.useStore();
  const isNew = !c;
  const init = isNew
    ? { name: '', locationId: locationId || s.locations[0]?.id || '', address: '', tz: TIMEZONES[0], status: 'active', schedule: structuredClone(s.settings.system.schedule), extras: { ...s.settings.system.extras } }
    : { name: c.name, locationId: c.locationId, address: c.address, tz: c.tz, status: c.status, schedule: structuredClone(c.schedule), extras: { ...c.extras } };
  if (demo === 'overlap') init.schedule.lunch.end = '18:30';
  const [form, setForm] = useState(init);
  const [errors, setErrors] = useState(demo === 'overlap' ? validateSchedule(init.schedule) : {});
  const [summary, setSummary] = useState(demo === 'overlap' ? 'Не сохранено: время «Обед» и «Ужин» пересекается.' : '');
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const up = (patch) => { setForm((f) => ({ ...f, ...patch })); setSummary(''); };
  const setTime = (meal, key, value) => {
    const schedule = { ...form.schedule, [meal]: { ...form.schedule[meal], [key]: value } };
    up({ schedule });
    if (errors[meal] || Object.keys(errors).some((k) => MAIN_MEALS.some((m) => m.id === k))) {
      const live = validateSchedule(schedule);
      setErrors((e) => { const next = { ...e }; MAIN_MEALS.forEach((m) => { if (live[m.id]) next[m.id] = live[m.id]; else delete next[m.id]; }); return next; });
    }
  };
  const back = () => go(isNew ? '/admin/locations' : `/admin/canteens/${c.id}`);
  const save = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      const r = S.saveCanteen(c?.id ?? null, form);
      if (r.error) { setSaveError(true); return; }
      setSaveError(false);
      if (r.errors) { setErrors(r.errors); setSummary(r.summary); return; }
      go(`/admin/canteens/${r.id}`);
    }, 500);
  };
  return (
    <>
      <PageHead title={isNew ? 'Новая столовая' : `${c.name} · изменение`} back={isNew ? ['#/admin/locations', 'Локации и столовые'] : [`#/admin/canteens/${c.id}`, c.name]} />
      {summary && <div className="note red row"><IconAlertTriangle size={20} /><span>{summary}</span></div>}
      {saveError && <div className="note red row"><IconCloudOff size={20} /><span>Не удалось сохранить: центр не ответил. Значения остались в форме — повторите сохранение.</span></div>}
      <div className="detail-grid">
        <section className="panel form-panel">
          <h3>Сведения</h3>
          <label className="field"><span>Название</span><input value={form.name} onChange={(e) => up({ name: e.target.value })} className={errors.name ? 'invalid' : ''} placeholder="Например: Столовая №33" autoFocus={isNew} />{errors.name && <em className="field-error">{errors.name}</em>}</label>
          <label className="field"><span>Локация</span><select value={form.locationId} onChange={(e) => up({ locationId: e.target.value })} className={errors.locationId ? 'invalid' : ''}>{s.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
          <label className="field"><span>Адрес</span><input value={form.address} onChange={(e) => up({ address: e.target.value })} className={errors.address ? 'invalid' : ''} placeholder="Посёлок, корпус или улица, дом" />{errors.address && <em className="field-error">{errors.address}</em>}</label>
          <div className="form-grid">
            <label className="field"><span>Часовой пояс</span><select value={form.tz} onChange={(e) => up({ tz: e.target.value })}>{TIMEZONES.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label className="field"><span>Статус</span><select value={form.status} onChange={(e) => up({ status: e.target.value })}><option value="active">Работает</option><option value="inactive">Не работает</option></select></label>
          </div>
        </section>
        <section className="panel form-panel">
          <h3>Расписание питания</h3>
          {MAIN_MEALS.map((m) => (
            <div className={`win-row ${errors[m.id] ? 'has-err' : ''}`} key={m.id}>
              <b>{m.label}</b>
              <label className="field"><span>Начало</span><input type="time" value={form.schedule[m.id].start} className={errors[m.id] ? 'invalid' : ''} onChange={(e) => setTime(m.id, 'start', e.target.value)} /></label>
              <label className="field"><span>Окончание</span><input type="time" value={form.schedule[m.id].end} className={errors[m.id] ? 'invalid' : ''} onChange={(e) => setTime(m.id, 'end', e.target.value)} /></label>
              {errors[m.id] && <em className="field-error">{errors[m.id]}</em>}
            </div>
          ))}
          <h4>Дополнительное питание</h4>
          <div className="row-gap wrap">{EXTRAS.map((e) => <Checkbox key={e.id} checked={!!form.extras[e.id]} disabled={!s.settings.system.extras[e.id]} onChange={(v) => up({ extras: { ...form.extras, [e.id]: v } })}>{e.label}</Checkbox>)}</div>
        </section>
      </div>
      <div className="page-foot">
        <Button onClick={back}>Отмена</Button>
        <Button kind="primary" onClick={save} disabled={saving}>{saving ? <><Spinner /> Сохраняем</> : saveError ? 'Повторить сохранение' : isNew ? 'Добавить столовую' : 'Сохранить'}</Button>
      </div>
    </>
  );
}
