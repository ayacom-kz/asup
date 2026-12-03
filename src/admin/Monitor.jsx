import { useState } from 'react';
import { IconChevronRight, IconCloudOff } from '@tabler/icons-react';
import * as S from '../store.js';
import { go } from '../router.js';
import { Badge, Button, Spinner } from '../ui.jsx';
import { PageHead } from './AdminApp.jsx';

// Мониторинг: только общее состояние столовой. Подробности по устройствам — в карточке столовой.
const STATE = {
  ok: ['Работает', 'green'], warning: ['Неполадка оборудования', 'yellow'], offline: ['Нет связи', 'red'], nopc: ['Не подключена', 'grey'],
};
const attention = (c) => c.state !== 'ok';

export function Monitor({ initialFilter }) {
  const s = S.useStore();
  const [filter, setFilter] = useState(initialFilter || 'all');
  const [loc, setLoc] = useState('all');
  const [busy, setBusy] = useState(false);
  const stale = s.faults.stale;
  const all = S.liveCanteens(s).filter((c) => c.status === 'active');
  const sorted = [...all].sort((a, b) => (attention(b) - attention(a)) || a.id - b.id);
  const list = sorted.filter((c) => (filter === 'all' || attention(c)) && (loc === 'all' || c.locationId === loc));
  const count = (f) => all.filter(f).length;
  const queue = all.reduce((n, c) => n + (c.pc?.queue ?? 0), 0);
  const refresh = () => { setBusy(true); setTimeout(() => { setBusy(false); if (!S.getState().faults.stale) S.refreshMonitor(); }, 600); };
  return (
    <>
      <PageHead title="Мониторинг столовых">
        <Button onClick={refresh} disabled={busy}>{busy ? <><Spinner /> Обновляем</> : 'Обновить'}</Button>
      </PageHead>
      {stale && <div className="note yellow row"><IconCloudOff size={20} /><span>Нет связи с сервером. Показаны данные на 13:05, они могли измениться.</span><Button size="sm" onClick={() => { S.setFault('stale', false); refresh(); }}>Повторить</Button></div>}
      {!stale && (
        <div className="stats5 four">
          <div className="stat"><small>Работают</small><b className="t-green">{count((c) => c.state === 'ok')} из {all.length}</b></div>
          <div className="stat"><small>Нет связи</small><b className="t-red">{count((c) => c.state === 'offline')}</b></div>
          <div className="stat"><small>Неполадка оборудования</small><b className="t-yellow">{count((c) => c.state === 'warning' || c.state === 'nopc')}</b></div>
          <div className="stat"><small>Не отправлено в центр</small><b>{queue}</b></div>
        </div>
      )}
      <div className="toolbar">
        <div className="seg big">
          {[['all', 'Все'], ['att', 'Требуют внимания']].map(([id, l]) => <button type="button" key={id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>{l}</button>)}
        </div>
        <select className="select" value={loc} onChange={(e) => setLoc(e.target.value)} aria-label="Локация"><option value="all">Все локации</option>{s.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
      </div>
      <div className={`panel table-wrap ${busy ? 'loading' : ''}`}>
        <table className="tbl rows-link">
          <thead><tr><th>Столовая</th><th>Состояние</th><th>Последний контакт</th><th>Не отправлено</th><th aria-label="Открыть" /></tr></thead>
          <tbody>
            {list.map((c) => {
              const [label, tone] = stale ? ['Нет свежих данных', 'grey'] : STATE[c.state];
              return (
                <tr key={c.id} onClick={() => go(`/admin/canteens/${c.id}`)}>
                  <td><b>{c.name}</b><small>{c.location?.name}</small></td>
                  <td><Badge tone={tone}>{label}</Badge></td>
                  <td>{stale ? '13:04' : c.pc?.lastSeen || '—'}</td>
                  <td>{c.pc ? (c.state === 'offline' ? `${c.pc.queue} на ${c.pc.lastSeen}` : c.pc.queue) : '—'}</td>
                  <td><button type="button" className="row-btn" aria-label={`Открыть ${c.name}`}><IconChevronRight size={18} /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && <p className="muted pad">Столовых по фильтру нет</p>}
      </div>
    </>
  );
}
