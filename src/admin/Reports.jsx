import { useState } from 'react';
import { IconDownload, IconFilterOff } from '@tabler/icons-react';
import { DEMO_DATE, MAIN_MEALS, EXTRAS, MEALS, ORGANIZATIONS, can, dateLabel, mealLabel } from '../data.js';
import { dayOf, timeOf } from '../logic.js';
import * as S from '../store.js';
import { pointName, pointSite } from '../store.js';
import { go } from '../router.js';
import { Badge, Button, downloadBook } from '../ui.jsx';
import { PageHead } from './AdminApp.jsx';

const YESTERDAY = '2026-10-12';
const PERIODS = [['today', `Сегодня, ${dateLabel(DEMO_DATE)}`], ['yesterday', `Вчера, ${dateLabel(YESTERDAY)}`], ['all', 'Всё время']];
const INIT = { period: 'all', org: 'all', loc: 'all', canteen: 'all', result: 'all' };
const statusOf = (r) => (r.result === 'refused' ? 'refused' : r.cancelled ? 'cancelled' : 'issued');
const STATUS = { issued: ['Выдано', 'green'], refused: ['Отказано', 'yellow'], cancelled: ['Отменено', 'red'] };

// Отчёт по выдачам: фильтры, итоги по видам питания и по организациям, выгрузка в Excel
export function Reports({ demo }) {
  const s = S.useStore();
  const [f, setF] = useState(demo === 'empty' ? { ...INIT, period: 'today', org: ORGANIZATIONS[3], result: 'cancelled' } : INIT);
  const up = (patch) => setF((x) => ({ ...x, ...patch }));
  const canteens = s.canteens.filter((c) => f.loc === 'all' || c.locationId === f.loc);
  const rows = s.center.filter((r) => r.kind === 'meal').map((r) => ({ r, p: S.person(s, r.employeeId), c: S.canteen(s, r.pointId) })).filter(({ r, p, c }) =>
    (f.period === 'all' || dayOf(r.occurredAt) === (f.period === 'today' ? DEMO_DATE : YESTERDAY))
    && (f.org === 'all' || p?.org === f.org)
    && (f.loc === 'all' || c?.locationId === f.loc)
    && (f.canteen === 'all' || r.pointId === Number(f.canteen))
    && (f.result === 'all' || statusOf(r) === f.result));
  const issued = rows.filter(({ r }) => statusOf(r) === 'issued');
  const byMeal = MEALS.map((m) => ({ ...m, n: issued.filter(({ r }) => r.meal === m.id).length }));
  const byOrg = ORGANIZATIONS.map((org) => {
    const list = issued.filter(({ p }) => p?.org === org);
    return { org, ...Object.fromEntries(MEALS.map((m) => [m.id, list.filter(({ r }) => r.meal === m.id).length])), total: list.length };
  });
  const refused = rows.filter(({ r }) => r.result === 'refused').length;
  const dirty = JSON.stringify(f) !== JSON.stringify(INIT);
  const canExport = can(s.admin.role, 'reports', 'edit');

  const exportXls = () => {
    const filters = [
      ['Период', PERIODS.find(([id]) => id === f.period)[1]],
      ['Организация', f.org === 'all' ? 'Все' : f.org],
      ['Локация', f.loc === 'all' ? 'Все' : S.location(s, f.loc)?.name],
      ['Столовая', f.canteen === 'all' ? 'Все' : pointName(Number(f.canteen))],
      ['Результат', f.result === 'all' ? 'Все' : STATUS[f.result][0]],
    ].map(([k, v]) => ({ 'Параметр': k, 'Значение': v }));
    downloadBook([
      ['Итоги по видам питания', [...byMeal.map((m) => ({ 'Вид питания': m.label, 'Тип': MAIN_MEALS.includes(m) ? 'Основное' : 'Дополнительное', 'Выдано порций': m.n })), { 'Вид питания': 'Всего выдано', 'Тип': '', 'Выдано порций': issued.length }, { 'Вид питания': 'Отказано', 'Тип': '', 'Выдано порций': refused }]],
      ['По организациям', byOrg.map((o) => ({ 'Организация': o.org, ...Object.fromEntries(MEALS.map((m) => [m.label, o[m.id]])), 'Всего': o.total }))],
      ['Выдачи', rows.map(({ r, p, c }) => ({ 'Дата': dateLabel(dayOf(r.occurredAt)), 'Время': timeOf(r.occurredAt), 'Локация': S.location(s, c?.locationId)?.name, 'Столовая': c?.name, 'Источник': r.source === 'manual' ? 'Вручную' : `Терминал ${r.terminal}`, 'Табельный ID': r.employeeId, 'Сотрудник': p?.name, 'Организация': p?.org, 'Вид питания': r.meal ? mealLabel(r.meal) : 'Вне расписания', 'Результат': STATUS[statusOf(r)][0], 'Причина отказа': r.reason, 'eventId': r.eventId }))],
      ['Фильтры', filters],
    ], 'Отчёт_по_выдачам_ДЕМО');
  };

  return (
    <>
      <PageHead title="Отчёт по выдачам">
        {canExport && <Button kind="primary" icon={IconDownload} onClick={exportXls}>Выгрузить в Excel</Button>}
      </PageHead>
      <div className="panel filters">
        <label className="field"><span>Период</span><select value={f.period} onChange={(e) => up({ period: e.target.value })}>{PERIODS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
        <label className="field"><span>Организация</span><select value={f.org} onChange={(e) => up({ org: e.target.value })}><option value="all">Все организации</option>{ORGANIZATIONS.map((o) => <option key={o}>{o}</option>)}</select></label>
        <label className="field"><span>Локация</span><select value={f.loc} onChange={(e) => up({ loc: e.target.value, canteen: 'all' })}><option value="all">Все локации</option>{s.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
        <label className="field"><span>Столовая</span><select value={f.canteen} onChange={(e) => up({ canteen: e.target.value })}><option value="all">Все столовые</option>{canteens.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span>Результат выдачи</span><select value={f.result} onChange={(e) => up({ result: e.target.value })}><option value="all">Все</option><option value="issued">Выдано</option><option value="refused">Отказано</option><option value="cancelled">Отменено корректировкой</option></select></label>
        <Button icon={IconFilterOff} disabled={!dirty} onClick={() => setF(INIT)}>Сбросить</Button>
      </div>

      <div className="meal-totals">
        <div className="stat total"><small>Выдано порций</small><b>{issued.length}</b></div>
        {byMeal.map((m) => <div key={m.id} className={`stat ${EXTRAS.includes(m) ? 'extra-stat' : ''}`}><small>{m.label}</small><b>{m.n}</b></div>)}
        <div className="stat"><small>Отказано</small><b className="t-yellow">{refused}</b></div>
      </div>

      <section className="panel table-wrap">
        <h3 className="tbl-title">Итоги по организациям</h3>
        <table className="tbl compact">
          <thead><tr><th>Организация</th>{MEALS.map((m) => <th key={m.id}>{m.label}</th>)}<th>Всего</th></tr></thead>
          <tbody>{byOrg.map((o) => <tr key={o.org} className="static"><td><b>{o.org}</b></td>{MEALS.map((m) => <td key={m.id}>{o[m.id] || <span className="muted">0</span>}</td>)}<td><b>{o.total}</b></td></tr>)}</tbody>
        </table>
      </section>

      <section className="panel table-wrap">
        <h3 className="tbl-title">Выдачи · {rows.length} {S.plural(rows.length, 'запись', 'записи', 'записей')}</h3>
        <table className="tbl rows-link">
          <thead><tr><th>Дата и время</th><th>Столовая</th><th>Сотрудник</th><th>Организация</th><th>Вид питания</th><th>Результат</th></tr></thead>
          <tbody>
            {rows.map(({ r, p }) => (
              <tr key={r.eventId} onClick={() => can(s.admin.role, 'journal') && go(`/admin/journal/${r.eventId}`)} className={can(s.admin.role, 'journal') ? '' : 'static'}>
                <td><b>{dateLabel(dayOf(r.occurredAt))}</b><small>{timeOf(r.occurredAt)}</small></td>
                <td><b>{pointName(r.pointId)}</b><small>{pointSite(r.pointId)}</small></td>
                <td><b>{p?.name}</b><small>{r.employeeId}</small></td>
                <td>{p?.org}</td>
                <td>{r.meal ? mealLabel(r.meal) : '—'}</td>
                <td><Badge tone={STATUS[statusOf(r)][1]}>{STATUS[statusOf(r)][0]}</Badge>{r.reason && <small>{r.reason}</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="muted pad">Выдач по выбранным фильтрам нет</p>}
      </section>
    </>
  );
}
