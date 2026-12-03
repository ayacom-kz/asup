import { useState } from 'react';
import { IconSearch, IconPlugConnected, IconCloudOff, IconLink, IconLinkOff } from '@tabler/icons-react';
import { DEVICE_TYPE, DEVICE_MODELS, can } from '../data.js';
import * as S from '../store.js';
import { pointName } from '../store.js';
import { go } from '../router.js';
import { Badge, Button, Modal, Spinner } from '../ui.jsx';
import { PageHead } from './AdminApp.jsx';
import { DEV_STATUS } from './Locations.jsx';

// Оборудование: мини-ПК и терминалы Face ID, привязка к столовым
export function Devices({ query }) {
  const s = S.useStore();
  const [q, setQ] = useState('');
  const [type, setType] = useState(query.get('type') || 'all');
  const [status, setStatus] = useState('all');
  const [adding, setAdding] = useState(query.get('canteen') ? Number(query.get('canteen')) : query.get('add') ? true : false);
  const openId = query.get('open');
  const edit = can(s.admin.role, 'devices', 'edit');
  const live = S.liveCanteens(s);
  // Статусы берём из мониторинга: так столовая №1 отражает связь планшета
  const devices = s.devices.map((d) => {
    const c = live.find((x) => x.id === d.canteenId);
    return [c?.pc, ...(c?.terminals ?? [])].find((x) => x?.id === d.id) ?? d;
  });
  const list = devices.filter((d) => (type === 'all' || d.type === type)
    && (status === 'all' || (status === 'free' ? !d.canteenId : d.canteenId && d.status === status))
    && `${d.name} ${d.serial} ${d.ip} ${d.canteenId ? pointName(d.canteenId) : ''}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (!!a.canteenId - !!b.canteenId) || ((a.canteenId ?? 0) - (b.canteenId ?? 0)) || (a.type === 'pc' ? -1 : 1));
  const count = (f) => devices.filter(f).length;
  const open = openId ? devices.find((d) => d.id === openId) : null;
  const close = () => go('/admin/devices');
  return (
    <>
      <PageHead title="Оборудование">
        {edit && <Button kind="primary" icon={IconPlugConnected} onClick={() => setAdding(true)}>Подключить устройство</Button>}
      </PageHead>
      <div className="stats5 four">
        <div className="stat"><small>Мини-ПК онлайн</small><b className="t-green">{count((d) => d.type === 'pc' && d.canteenId && d.status === 'online')} из {count((d) => d.type === 'pc' && d.canteenId)}</b></div>
        <div className="stat"><small>Терминалы онлайн</small><b className="t-green">{count((d) => d.type === 'terminal' && d.canteenId && d.status === 'online')} из {count((d) => d.type === 'terminal' && d.canteenId)}</b></div>
        <div className="stat"><small>Офлайн</small><b className="t-red">{count((d) => d.canteenId && d.status === 'offline')}</b></div>
        <div className="stat"><small>Не привязаны</small><b>{count((d) => !d.canteenId)}</b></div>
      </div>
      <div className="toolbar">
        <label className="search"><IconSearch size={19} /><input placeholder="Столовая, серийный номер или IP" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск устройства" /></label>
        <div className="seg big">{[['all', 'Все'], ['pc', 'Мини-ПК'], ['terminal', 'Терминалы']].map(([id, l]) => <button type="button" key={id} className={type === id ? 'on' : ''} onClick={() => setType(id)}>{l}</button>)}</div>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Статус"><option value="all">Любой статус</option><option value="online">Онлайн</option><option value="offline">Офлайн</option><option value="free">Не привязаны</option></select>
        <span className="spacer" /><span className="muted">{list.length} {S.plural(list.length, 'устройство', 'устройства', 'устройств')}</span>
      </div>
      <div className="panel table-wrap">
        <table className="tbl rows-link">
          <thead><tr><th>Устройство</th><th>Модель</th><th>Серийный номер</th><th>IP-адрес</th><th>Столовая</th><th>Статус</th><th>Последняя связь</th></tr></thead>
          <tbody>
            {list.map((d) => (
              <tr key={d.id} onClick={() => go(`/admin/devices?open=${d.id}`)}>
                <td><b>{DEVICE_TYPE[d.type]}</b><small>{d.type === 'terminal' && d.canteenId ? d.name : d.type === 'pc' ? 'Связь столовой с центром' : ''}</small></td>
                <td>{d.model}</td>
                <td className="mono">{d.serial}</td>
                <td className="mono">{d.ip || '—'}</td>
                <td>{d.canteenId ? <><b>{pointName(d.canteenId)}</b><small>{S.pointSite(d.canteenId)}</small></> : <Badge>Не привязано</Badge>}</td>
                <td>{d.canteenId ? <Badge tone={DEV_STATUS[d.status][1]}>{d.status === 'connecting' && <Spinner size={10} />} {DEV_STATUS[d.status][0]}</Badge> : <span className="muted">—</span>}</td>
                <td>{d.lastSeen || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted pad">Устройств по фильтру нет</p>}
      </div>
      {adding !== false && <AddDevice demo={query.get('demo')} canteenId={typeof adding === 'number' ? adding : null} onClose={() => { setAdding(false); if (query.get('canteen') || query.get('add')) go('/admin/devices'); }} />}
      {open && <DeviceModal d={open} edit={edit} onClose={close} initialTarget={query.get('target') ? Number(query.get('target')) : null} />}
    </>
  );
}

function CanteenSelect({ value, onChange, withEmpty = true }) {
  const s = S.useStore();
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      {withEmpty ? <option value="">Не привязывать</option> : <option value="" disabled>Выберите столовую</option>}
      {s.locations.map((l) => (
        <optgroup key={l.id} label={l.name}>
          {s.canteens.filter((c) => c.locationId === l.id).map((c) => <option key={c.id} value={c.id}>{c.name}{c.status === 'inactive' ? ' · не работает' : ''}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

const pcOf = (s, canteenId) => s.devices.find((d) => d.type === 'pc' && d.canteenId === canteenId);

function AddDevice({ canteenId, onClose, demo }) {
  const s = S.useStore();
  const [form, setForm] = useState({ type: canteenId && pcOf(s, canteenId) ? 'terminal' : 'pc', model: '', serial: demo === 'dup' ? 'MPC-24-0005' : '', ip: demo === 'dup' ? '10.20.40.10' : '', canteenId });
  const [errors, setErrors] = useState(demo === 'dup' ? { serial: 'Устройство с таким серийным номером уже подключено' } : {});
  const [saveError, setSaveError] = useState(false);
  const up = (patch) => setForm((f) => ({ ...f, ...patch }));
  const model = form.model || DEVICE_MODELS[form.type][0];
  const replaced = form.type === 'pc' && form.canteenId ? pcOf(s, form.canteenId) : null;
  const save = () => {
    const r = S.addDevice({ ...form, model });
    if (r.error) { setSaveError(true); return; }
    if (r.errors) { setErrors(r.errors); return; }
    onClose();
  };
  return (
    <Modal title="Подключить устройство" onClose={onClose} width={560} actions={<span />}>
      {saveError && <div className="note red row"><IconCloudOff size={20} /><span>Не удалось сохранить: центр не ответил.</span></div>}
      <div className="seg big">{Object.entries(DEVICE_TYPE).map(([id, l]) => <button type="button" key={id} className={form.type === id ? 'on' : ''} onClick={() => up({ type: id, model: '' })}>{l}</button>)}</div>
      <div className="form-grid">
        <label className="field"><span>Модель</span><select value={model} onChange={(e) => up({ model: e.target.value })}>{DEVICE_MODELS[form.type].map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className="field"><span>Серийный номер</span><input value={form.serial} onChange={(e) => up({ serial: e.target.value })} className={errors.serial ? 'invalid' : ''} placeholder={form.type === 'pc' ? 'MPC-24-0042' : 'FT-24-0082'} autoFocus />{errors.serial && <em className="field-error">{errors.serial}</em>}</label>
        <label className="field"><span>IP-адрес</span><input value={form.ip} onChange={(e) => up({ ip: e.target.value })} className={errors.ip ? 'invalid' : ''} placeholder="10.20.1.10" />{errors.ip && <em className="field-error">{errors.ip}</em>}</label>
        <label className="field"><span>Столовая</span><CanteenSelect value={form.canteenId} onChange={(v) => up({ canteenId: v })} /></label>
      </div>
      {replaced && <div className="note yellow">У «{pointName(form.canteenId)}» уже есть мини-ПК {replaced.serial}. Он будет отвязан и перейдёт в резерв.</div>}
      <div className="modal-actions"><Button onClick={onClose}>Отмена</Button><Button kind="primary" onClick={save}>Подключить</Button></div>
    </Modal>
  );
}

function DeviceModal({ d, edit, onClose, initialTarget }) {
  const s = S.useStore();
  const [target, setTarget] = useState(initialTarget ?? d.canteenId);
  const replaced = d.type === 'pc' && target && target !== d.canteenId ? pcOf(s, target) : null;
  const rows = [
    ['Тип', DEVICE_TYPE[d.type]],
    ['Модель', d.model],
    ['Серийный номер', <span key="s" className="mono">{d.serial}</span>],
    ['IP-адрес', d.ip || '—'],
    ['Столовая', d.canteenId ? `${pointName(d.canteenId)} · ${S.pointSite(d.canteenId)}` : 'Не привязано'],
    ['Статус', d.canteenId ? <Badge key="b" tone={DEV_STATUS[d.status][1]}>{DEV_STATUS[d.status][0]}</Badge> : '—'],
    ['Последняя связь', d.lastSeen || '—'],
    d.type === 'pc' && d.canteenId && ['Не отправлено в центр', d.status === 'offline' ? `${d.queue} на ${d.lastSeen}` : `${d.queue}`],
  ].filter(Boolean);
  return (
    <Modal title={d.type === 'pc' ? 'Мини-ПК' : 'Терминал Face ID'} onClose={onClose} width={580}>
      <dl className="kv">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {edit && (
        <>
          <h3>Привязка к столовой</h3>
          <label className="field"><span>Столовая</span><CanteenSelect value={target} onChange={setTarget} withEmpty={false} /></label>
          {replaced && <div className="note yellow">У «{pointName(target)}» уже есть мини-ПК {replaced.serial}. Он будет отвязан и перейдёт в резерв.</div>}
          <div className="modal-actions">
            {d.canteenId && <Button icon={IconLinkOff} onClick={() => { S.unbindDevice(d.id); onClose(); }}>Отвязать</Button>}
            <Button kind="primary" icon={IconLink} disabled={!target || target === d.canteenId} onClick={() => { S.bindDevice(d.id, target); onClose(); }}>{d.canteenId ? 'Перепривязать' : 'Привязать'}</Button>
          </div>
        </>
      )}
      {d.canteenId && <Button kind="ghost" onClick={() => go(`/admin/canteens/${d.canteenId}`)}>Открыть карточку столовой</Button>}
    </Modal>
  );
}
