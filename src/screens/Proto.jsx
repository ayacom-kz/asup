import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconArrowLeft, IconHandClick, IconListCheck, IconLayoutGrid, IconX } from '@tabler/icons-react';
import { SECTIONS, SCREENS, byKey, byId, STARTS, isAction, ACTION_LABEL } from './registry.js';
import { ScreenHost, applyHots, uncovered } from './ScreenHost.jsx';
import { Logo } from '../ui.jsx';
import * as S from '../store.js';

const HIST = 'asup-proto-history';
const readHist = () => { try { return JSON.parse(sessionStorage.getItem(HIST)) || []; } catch { return []; } };
const writeHist = (h) => sessionStorage.setItem(HIST, JSON.stringify(h.slice(-50)));

// Прототип по экранам: слева все экраны, справа — экран; переходы по карте из registry.js
export default function Proto({ id }) {
  const screen = byId[id] ?? SCREENS[0];
  const [readyKey, setReadyKey] = useState(null);
  const [showHot, setShowHot] = useState(false);
  const [toast, setToast] = useState('');
  const [report, setReport] = useState(null);
  const waiter = useRef(null);
  const stage = useRef(null);
  const [k, setK] = useState(1);

  useLayoutEffect(() => { S.enterScreenMode(); return () => S.exitScreenMode(); }, []);
  // Подготовить состояние экрана до отрисовки
  useLayoutEffect(() => { setReadyKey(null); screen.setup(); setReadyKey(screen.key); }, [screen]);
  useEffect(() => { if (!byId[id]) window.location.replace(`#/proto/${SCREENS[0].id}`); }, [id]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setK(Math.min(1, (e.contentRect.width - 32) / (screen.device === 'admin' ? 1440 : 1280))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [screen.device]);

  const go = (key, push = true) => {
    const target = byKey[key];
    if (!target) return;
    if (push) writeHist([...readHist(), screen.key]);
    window.location.hash = `#/proto/${target.id}`;
  };
  const navigate = (to) => {
    if (isAction(to)) { setToast(`Действие без перехода: ${ACTION_LABEL[to]}`); setTimeout(() => setToast(''), 1600); return; }
    if (to === 'back' || to === 'close') {
      const h = readHist();
      let prev = h.pop();
      // «Закрыть» снимает все открытые подряд шторки
      if (to === 'close') while (prev && byKey[prev]?.sheet && h.length) prev = h.pop();
      writeHist(h);
      go(prev ?? SCREENS.find((s) => s.section === screen.section).key, false);
      return;
    }
    go(to);
  };

  // Проверка: открыть каждый экран, найти все переходы и активные элементы без переходов
  const check = async () => {
    setReport({ running: true });
    const errors = [];
    const onErr = (e) => errors.push(String(e?.message ?? e));
    const origErr = console.error;
    console.error = (...a) => { errors.push(a.map(String).join(' ')); origErr(...a); };
    window.addEventListener('error', onErr);
    const rows = [];
    for (const sc of SCREENS) {
      const root = await new Promise((resolve) => { waiter.current = { key: sc.key, resolve }; window.location.hash = `#/proto/${sc.id}`; });
      const found = applyHots(root, sc);
      rows.push({
        id: sc.id, name: sc.name,
        missing: sc.links.filter((l, i) => !found[i] && !l.optional).map((l) => `${l.sel}${l.text ? ` «${l.text}»` : ''}`),
        broken: sc.links.filter((l) => !isAction(l.to) && l.to !== 'back' && l.to !== 'close' && !byKey[l.to]).map((l) => l.to),
        dead: uncovered(root),
        hot: root.querySelectorAll('[data-hot]').length,
        errors: errors.splice(0),
      });
    }
    console.error = origErr;
    window.removeEventListener('error', onErr);
    // Достижимость по кликам от точек входа
    const seen = new Set(STARTS.map(([k2]) => k2));
    const queue = [...seen];
    while (queue.length) {
      const sc = byKey[queue.shift()];
      sc.links.forEach((l) => { if (byKey[l.to] && !seen.has(l.to)) { seen.add(l.to); queue.push(l.to); } });
    }
    const unreachable = SCREENS.filter((s) => !seen.has(s.key)).map((s) => `${s.id} ${s.name}`);
    const res = { rows, unreachable, total: SCREENS.length };
    window.__protoReport = res;
    setReport(res);
    window.location.hash = `#/proto/${SCREENS[0].id}`;
  };

  const onReady = (root) => {
    if (waiter.current?.key === screen.key) { const w = waiter.current; waiter.current = null; w.resolve(root); }
  };

  return (
    <div className="proto">
      <aside className="proto-side">
        <a href="#/" className="proto-logo"><Logo height={30} /></a>
        <div className="proto-tools">
          <a className="btn sm" href="#/canvas"><IconLayoutGrid size={16} /> Канва</a>
          <button type="button" className="btn sm" onClick={check}><IconListCheck size={16} /> Проверить всё</button>
        </div>
        <nav className="proto-list">
          {SECTIONS.map((sec, i) => (
            <div key={sec.id}>
              {(i === 0 || SECTIONS[i - 1].group !== sec.group) && <h3>{sec.group}</h3>}
              <h4>{sec.title}</h4>
              {SCREENS.filter((s) => s.section === sec.id).map((s) => (
                <a key={s.id} href={`#/proto/${s.id}`} className={s.id === screen.id ? 'on' : ''} onClick={() => writeHist([...readHist(), screen.key])}>{s.name}</a>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <main className="proto-main">
        <header className="proto-bar">
          <button type="button" className="btn sm" onClick={() => navigate('back')}><IconArrowLeft size={16} /> Назад</button>
          <div><small>{screen.id}</small><b>{screen.name}</b></div>
          <label className="pult-check"><input type="checkbox" checked={showHot} onChange={(e) => setShowHot(e.target.checked)} /><IconHandClick size={16} /> Кликабельные зоны</label>
        </header>
        <div className="proto-stage" ref={stage}>
          <div className="proto-scale" style={{ zoom: k, width: screen.device === 'admin' ? 1440 : 1280 }}>
            {readyKey === screen.key && <ScreenHost key={screen.id} screen={screen} live showHot={showHot} onNavigate={navigate} onReady={onReady} />}
          </div>
        </div>
        {toast && <div className="toast">{toast}</div>}
      </main>
      {report && <Report report={report} onClose={() => setReport(null)} />}
    </div>
  );
}

function Report({ report, onClose }) {
  if (report.running) return <div className="proto-report"><b>Проверяю экраны…</b></div>;
  const bad = report.rows.filter((r) => r.missing.length || r.broken.length || r.errors.length);
  const dead = report.rows.filter((r) => r.dead.length);
  return (
    <div className="proto-report">
      <header><b>Проверка прототипа</b><button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть"><IconX size={18} /></button></header>
      <p>Экранов: {report.total}. Переходов: {report.rows.reduce((n, r) => n + r.hot, 0)}.</p>
      <p>Ошибки и битые переходы: {bad.length ? bad.map((r) => `${r.id}: ${[...r.missing, ...r.broken, ...r.errors].join('; ')}`).join(' | ') : 'нет'}</p>
      <p>Активные элементы без перехода: {dead.length ? dead.map((r) => `${r.id}: ${r.dead.join(', ')}`).join(' | ') : 'нет'}</p>
      <p>Недостижимы кликами от точек входа: {report.unreachable.length ? report.unreachable.join(', ') : 'нет'}</p>
    </div>
  );
}
