import { useState } from 'react';
import { IconFaceId, IconAlertTriangle, IconCircleCheck, IconCircleX, IconUserQuestion, IconCloudUpload, IconX, IconList, IconLogout } from '@tabler/icons-react';
import { MAIN_MEALS, EXTRAS, mealLabel, dateLabel, DEMO_DATE } from '../data.js';
import { hhmm, dayOf, mealWindows } from '../logic.js';
import * as S from '../store.js';
import { Button, Badge, Avatar, Modal, Logo, downloadSheet, Spinner } from '../ui.jsx';
import { Manual } from './Manual.jsx';

export function Tablet() {
  const s = S.useStore();
  if (!s.operator) return <div className="tab-screen"><TabLogin /></div>;
  return (
    <div className="tab-screen">
      <TabHeader />
      <TabBanner />
      {s.manual ? <Manual /> : <ServeCard />}
      {s.journalOpen && !s.manual && <JournalDrawer />}
      {s.report && <Report />}
    </div>
  );
}

function TabLogin() {
  const s = S.useStore();
  const [login, setLogin] = useState('operator');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = (e) => { e.preventDefault(); const r = S.operatorLogin(login, password); setError(r ? 'Неверный логин или пароль' : ''); };
  return (
    <div className="tab-login">
      <form className="login-card" onSubmit={submit}>
        <Logo height={44} />
        <h1>Вход оператора</h1>
        <p className="muted">{S.pointName(S.HERE)} · {S.pointSite(S.HERE)}</p>
        {s.link === 'off' && <div className="note blue">Центр недоступен. Вход проверяется на мини-ПК столовой.</div>}
        {error && <div className="note red" role="alert">{error}</div>}
        <label className="field"><span>Логин</span><input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" /></label>
        <label className="field"><span>Пароль</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="demo" /></label>
        <Button kind="primary" size="lg" type="submit">Войти</Button>
      </form>
    </div>
  );
}

function TabHeader() {
  const s = S.useStore();
  const pending = S.pendingCount(s);
  const sending = s.local.some((r) => r.syncStatus === 'sending');
  let chip;
  if (s.link === 'off') chip = { cls: 'bad', label: 'Нет связи с центром', value: `Последняя синхронизация ${s.lastSync}` };
  else {
    const label = s.link === 'sim' ? 'Резервный канал SIM · ping 84 мс' : 'Связь LAN · ping 12 мс';
    const value = sending ? `Отправляется ${pending} ${S.plural(pending, 'запись', 'записи', 'записей')}` : `Синхронизация ${s.lastSync}${s.syncNote ? ` · ${s.syncNote}` : ''}`;
    chip = { cls: sending ? 'info' : s.link === 'sim' ? 'warn' : '', label, value };
  }
  return (
    <header className="tab-head">
      <Logo height={40} />
      <div className="tab-clock" title="Время задаётся в демо-пульте">{s.time}</div>
      <Button size="lg" icon={IconList} onClick={() => S.setJournalOpen(!s.journalOpen)} disabled={!!s.manual} aria-pressed={s.journalOpen}>Журнал</Button>
      <Button size="lg" onClick={S.manualOpen} disabled={!!s.manual}>Ручная операция</Button>
      <Button size="lg" kind="primary" onClick={() => S.setReport(true)}>Отчёт</Button>
      <button type="button" className={`chip ${chip.cls}`} onClick={S.syncNow} title="Синхронизировать сейчас">
        <small>{chip.label}</small><b>{sending && <Spinner size={12} />} {chip.value}</b>
      </button>
      <Button size="lg" icon={IconLogout} onClick={S.operatorLogout} title={s.operator.name}>Выйти</Button>
    </header>
  );
}

function TabBanner() {
  const s = S.useStore();
  if (s.link === 'off') return <div className="banner red">Нет связи с центром. Выдача продолжается: записи сохраняются на точке и ждут отправки.</div>;
  if (s.recovering) return <div className="banner blue"><Spinner size={14} /> Связь восстановлена. Отправляем сохранённые записи.</div>;
  if (s.sentBanner) return <div className="banner green">Центр подтвердил приём: {s.sentBanner} {S.plural(s.sentBanner, 'запись', 'записи', 'записей')}. Ожидающих нет.</div>;
  if (s.link === 'sim') return <div className="banner yellow">Основной канал LAN недоступен. Связь с центром идёт через резервный SIM.</div>;
  return null;
}

// ---------- Раздача питания: одна карточка на всю ширину ----------
const lastResult = (sc) => sc?.extra ?? sc?.main ?? null;

function ServeCard() {
  const s = S.useStore();
  const sc = s.scan;
  const main = S.mainMealNow(s);
  const extras = S.extrasHere(s);
  const res = lastResult(sc);
  let tone = '';
  if (sc?.phase === 'pending') tone = 'blue';
  else if (sc?.phase === 'done') tone = sc.unknown ? 'grey' : sc.pass ? 'blue' : res ? (res.ok ? 'green' : 'red') : 'blue';
  const canPick = sc?.phase === 'done' && sc.employeeId && !sc.pass && !sc.extra;
  return (
    <section className={`panel serve ${tone && 'ring-' + tone}`} aria-label="Раздача питания">
      <header className="serve-head">
        <h2>Раздача питания</h2>
        <span className="muted">{S.pointName(S.HERE)} · {S.pointSite(S.HERE)}</span>
      </header>
      {main ? (
        <div className="serve-slot"><small>Основное питание</small><b>{main.label} · {main.start}–{main.end}</b></div>
      ) : (
        <div className="serve-slot off"><small>Основной приём не идёт</small><b>{mealWindows(S.here(s).schedule).map((m) => `${m.label} ${m.start}–${m.end}`).join(' · ')}</b></div>
      )}
      <div className="serve-extras" role="group" aria-label="Дополнительное питание">
        {extras.map((e) => (
          <button type="button" key={e.id} className={`extra ${s.extra === e.id ? 'on' : ''} ${canPick ? 'ready' : ''}`} aria-pressed={s.extra === e.id} onClick={() => S.pickExtra(e.id)} disabled={!canPick}>{e.label}</button>
        ))}
      </div>
      <div className="serve-zone" aria-live="polite"><ScanState sc={sc} /></div>
    </section>
  );
}

function ScanState({ sc }) {
  const s = S.useStore();
  if (!sc) return (
    <div className="idle">
      <span className="scan"><IconFaceId size={64} stroke={1.4} /></span>
      <h3>Ожидание сканирования</h3>
    </div>
  );
  const p = sc.employeeId ? S.person(s, sc.employeeId) : null;
  if (sc.phase === 'pending') return (
    <div className="scan-result">
      {p ? <img className="photo ring-blue pulse" src={p.photo} alt="" /> : <span className="photo unknown pulse"><IconUserQuestion size={70} stroke={1.3} /></span>}
      <div className="scan-info"><Badge tone="blue"><Spinner size={11} /> Распознавание</Badge><h3 className="r-title">Проверка сотрудника</h3></div>
    </div>
  );
  if (sc.unknown) return (
    <div className="scan-result">
      <span className="photo unknown ring-grey"><IconUserQuestion size={80} stroke={1.3} /></span>
      <div className="scan-info">
        <div className="verdict grey"><IconUserQuestion size={26} />Лицо не распознано</div>
        <p className="r-detail-text">Попросите сотрудника посмотреть в камеру ещё раз. Если не получается — оформите ручную операцию.</p>
        <div className="row-gap"><Button size="lg" onClick={S.manualOpen}>Ручная операция</Button><Button size="lg" kind="ghost" onClick={S.finishScan}>Завершить</Button></div>
      </div>
    </div>
  );
  const res = lastResult(sc);
  const ring = sc.pass ? 'blue' : res ? (res.ok ? 'green' : 'red') : 'blue';
  return (
    <div className="scan-result">
      <img className={`photo ring-${ring}`} src={p.photo} alt={`Фото: ${p.short}`} />
      <div className="scan-info">
        <div className="r-name">{p.name}</div>
        <div className="r-id">Табельный ID {p.id} · {p.org}</div>
        {sc.pass && <div className="verdict blue"><IconCircleCheck size={26} />Лицо распознано · событие терминала</div>}
        {sc.main && <Verdict r={sc.main} />}
        {!sc.pass && !sc.main && !sc.extra && <div className="verdict blue">Выберите дополнительное питание</div>}
        {sc.extra && <Verdict r={sc.extra} />}
        {sc.offline && res?.ok && <p className="r-detail-text blue">Нет связи: запись сохранена на точке и уйдёт в центр позже.</p>}
        <div className="row-gap"><Button size="lg" onClick={S.finishScan}>Завершить</Button></div>
      </div>
    </div>
  );
}

function Verdict({ r }) {
  return (
    <div className="verdict-wrap">
      <div className={`verdict ${r.ok ? 'green' : 'red'}`}>
        {r.ok ? <IconCircleCheck size={28} /> : <IconCircleX size={28} />}
        {r.ok ? 'Разрешено' : 'Отказано'}<span>· {mealLabel(r.meal)}</span>
      </div>
      {!r.ok && <p className="r-detail-text red">{r.reason}. {r.detail}</p>}
    </div>
  );
}

// ---------- Локальный журнал (выезжает справа) ----------
const SYNC_LABEL = { local: ['Ожидает отправки', 'blue'], sending: ['Отправляется', 'blue'], accepted: null };

function JournalDrawer() {
  const s = S.useStore();
  const filter = s.journalFilter;
  const setFilter = (journalFilter) => S.set({ journalFilter });
  const rows = s.local.filter((r) => dayOf(r.occurredAt) === DEMO_DATE && r.kind === 'meal' && (filter === 'all' || r.result === 'refused'));
  const pending = S.pendingCount(s);
  return (
    <aside className="panel journal drawer" aria-label="Журнал смены">
      <header>
        <div className="drawer-title"><h2>Журнал смены</h2><button type="button" className="icon-btn" aria-label="Закрыть журнал" onClick={() => S.setJournalOpen(false)}><IconX size={22} /></button></div>
        <p className="muted">{S.pointName(S.HERE)} · сегодня</p>
        <div className="seg">
          <button type="button" className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Все</button>
          <button type="button" className={filter === 'ref' ? 'on' : ''} onClick={() => setFilter('ref')}>Отказы</button>
        </div>
      </header>
      <ol className="j-list">
        {rows.map((r) => {
          const p = S.person(s, r.employeeId);
          const sync = SYNC_LABEL[r.syncStatus];
          return (
            <li key={r.eventId} className={r.result === 'refused' ? 'refused' : ''}>
              <Avatar person={p} size={38} />
              <div>
                <b>{p?.short}</b>
                <small>{hhmm(r.occurredAt)} · {r.source === 'manual' ? 'вручную' : 'терминал'} · {r.meal ? mealLabel(r.meal) : 'вне расписания'}</small>
                {r.result === 'refused' && <em>{r.reason}</em>}
                <span className="j-badges">
                  <Badge tone={r.result === 'refused' ? 'red' : 'green'}>{r.result === 'refused' ? 'Отказано' : 'Выдано'}</Badge>
                  {sync && <Badge tone={sync[1]}>{sync[0]}</Badge>}
                </span>
              </div>
            </li>
          );
        })}
        {!rows.length && <li className="j-empty">{filter === 'ref' ? 'Отказов сегодня нет' : 'Записей пока нет'}</li>}
      </ol>
      <footer>
        <div><b>{s.operator.name}</b><small className="muted">{pending ? `Ожидают отправки: ${pending}` : 'Все записи отправлены'}</small></div>
      </footer>
    </aside>
  );
}

function Report() {
  const s = S.useStore();
  const rows = s.local.filter((r) => dayOf(r.occurredAt) === DEMO_DATE && r.kind === 'meal');
  const issued = rows.filter((r) => r.result === 'issued');
  const byMeal = [...MAIN_MEALS, ...EXTRAS].map((m) => ({
    ...m, type: MAIN_MEALS.includes(m) ? 'Основное' : 'Дополнительное',
    issued: issued.filter((r) => r.meal === m.id).length,
    refused: rows.filter((r) => r.result === 'refused' && r.meal === m.id).length,
  }));
  const outside = rows.filter((r) => r.result === 'refused' && !r.meal).length;
  const exportXls = () => downloadSheet(rows.map((r) => {
    const p = S.person(s, r.employeeId);
    return { 'Время': hhmm(r.occurredAt), 'Источник': r.source === 'manual' ? 'Вручную' : 'Терминал', 'Табельный ID': r.employeeId, 'Сотрудник': p?.name, 'Организация': p?.org, 'Питание': r.meal ? mealLabel(r.meal) : 'Вне расписания', 'Результат': r.result === 'issued' ? 'Выдано' : 'Отказано', 'Причина': r.reason, 'Доставка': r.syncStatus === 'accepted' ? 'Принято центром' : 'Ожидает отправки', 'eventId': r.eventId };
  }), `Отчёт_${S.pointName(S.HERE).replace(/\s|№/g, '')}_ДЕМО`);
  return (
    <Modal title="Отчёт за день" onClose={() => S.setReport(false)} width={620}>
      <p className="muted">{S.pointName(S.HERE)} · {S.pointSite(S.HERE)} · {dateLabel(DEMO_DATE)}</p>
      <div className="stats3">
        <div><small>Выдано</small><b>{issued.length}</b></div>
        <div className="warn"><small>Отказано</small><b>{rows.length - issued.length}</b></div>
        <div><small>Ожидают отправки</small><b>{S.pendingCount(s)}</b></div>
      </div>
      <table className="tbl compact">
        <thead><tr><th>Вид питания</th><th>Тип</th><th>Выдано</th><th>Отказано</th></tr></thead>
        <tbody>
          {byMeal.map((m) => <tr key={m.id}><td><b>{m.label}</b></td><td>{m.type}</td><td>{m.issued}</td><td>{m.refused}</td></tr>)}
          {outside > 0 && <tr><td><b>Вне расписания</b></td><td>—</td><td>0</td><td>{outside}</td></tr>}
        </tbody>
      </table>
      <div className="modal-actions"><Button onClick={() => S.setReport(false)}>Закрыть</Button><Button kind="primary" icon={IconCloudUpload} onClick={exportXls}>Скачать Excel</Button></div>
    </Modal>
  );
}
