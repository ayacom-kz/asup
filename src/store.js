// Общее состояние прототипа. Хранится в localStorage и синхронизируется между вкладками
// одного браузера через BroadcastChannel: планшет, настенный дисплей и админка видят одно и то же.
import { useSyncExternalStore } from 'react';
import { DEMO_DATE, EXTRAS, PEOPLE, LOCATIONS, CANTEENS, DEVICES, SYSTEM_SETTINGS, ADMIN_USERS, OPERATORS, RESULT_MS, mealLabel } from './data.js';
import { uuid, at, hhmm, seedLocal, seedCenter, sortJournal, acceptBatch, currentMainMeal, checkEligibility, validateSchedule, scheduleSummaryError } from './logic.js';

// Прототип по экранам, экспорт и канва работают отдельно от живого демо: своё хранилище, без таймеров
const LIVE_KEY = 'asup-prototype-v2';
const SCREENS_KEY = 'asup-screens-v1';
let screenMode = /^#\/(proto|export)/.test(globalThis.location?.hash ?? '');
let frozen = screenMode;
const KEY_ = () => (screenMode ? SCREENS_KEY : LIVE_KEY);
export const isScreenMode = () => screenMode;
const RECOGNIZE_MS = 900;
const DELIVERY_MS = 1500;
export const HERE = 1; // планшет стоит в столовой №1
const TERMINAL = 'Т1'; // терминал, который видит планшет

export function initialState() {
  return {
    time: '13:10',
    link: 'lan', // lan | sim | off
    lastSync: '13:05',
    syncNote: '',
    recovering: false,
    sentBanner: 0,
    operator: null,
    scan: null, // состояние зоны сканирования на планшете
    tabLoginError: '',
    extra: '', // выбранное оператором дополнительное питание
    manual: null,
    report: false,
    journalOpen: false,
    local: seedLocal(),
    center: seedCenter(),
    centerEmpty: false,
    receiving: [],
    highlight: [],
    people: structuredClone(PEOPLE),
    locations: structuredClone(LOCATIONS),
    canteens: structuredClone(CANTEENS),
    devices: structuredClone(DEVICES),
    settings: { system: structuredClone(SYSTEM_SETTINGS), savedNote: false },
    monitorUpdated: '13:10',
    admin: null,
    returnTo: null,
    faults: { load: false, save: false, session: false, stale: false, centerDown: false },
    hold: false, // для презентации: результат не сбрасывается через 8 секунд
    journalFilter: 'all',
    log: ['Начните: войдите как оператор и выберите сотрудника в демо-пульте.'],
  };
}

let state = load();
const listeners = new Set();
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(LIVE_KEY) : null;
const timers = {};

function load() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY_());
    if (raw) return { ...initialState(), ...JSON.parse(raw) };
  } catch { /* повреждённые данные — начинаем заново */ }
  return initialState();
}

function emit() { listeners.forEach((l) => l()); }

export function set(patch) {
  const next = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...next };
  try { globalThis.localStorage?.setItem(KEY_(), JSON.stringify(state)); } catch { /* квота */ }
  if (!screenMode) channel?.postMessage(state);
  emit();
}

if (channel) { channel.onmessage = (e) => { if (!screenMode) { state = e.data; emit(); } }; channel.unref?.(); } // unref: не держать процесс в тестах

export const getState = () => state;
export function useStore(selector = (s) => s) {
  return selector(useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state));
}

function later(key, ms, fn) { clearTimeout(timers[key]); if (!frozen) timers[key] = setTimeout(fn, ms); }
function stopAll() { Object.values(timers).forEach(clearTimeout); }
function say(msg) { set((s) => ({ log: [msg, ...s.log].slice(0, 30) })); }
const nowSec = () => String(new Date().getSeconds()).padStart(2, '0');
export const person = (s, id) => s.people.find((p) => p.id === id);
const knownRecords = (s) => {
  const ids = new Set(s.local.map((r) => r.eventId));
  return [...s.local, ...s.center.filter((r) => !ids.has(r.eventId))];
};

export function resetAll() { stopAll(); state = initialState(); set({}); }

// Режим экранов (прототип по экранам, выгрузка): отдельное хранилище, без таймеров и без синхронизации вкладок
export function enterScreenMode() { if (screenMode) return; stopAll(); screenMode = true; frozen = true; state = initialState(); emit(); }
export function exitScreenMode() { if (!screenMode) return; stopAll(); screenMode = false; frozen = false; state = load(); emit(); }

// ---------- Справочники: столовые и локации ----------
export const canteen = (s, id) => s.canteens.find((c) => c.id === Number(id));
export const location = (s, id) => s.locations.find((l) => l.id === id);
export const pointName = (id) => canteen(state, id)?.name ?? `Столовая ${id}`;
export const pointSite = (id) => location(state, canteen(state, id)?.locationId)?.name ?? '';

// ---------- Точка: расписание, связь, доставка ----------
export const here = (s) => canteen(s, HERE);
export const mainMealNow = (s) => currentMainMeal(s.time, here(s).schedule);
export const extrasHere = (s) => EXTRAS.filter((e) => here(s).extras[e.id] && s.settings.system.extras[e.id]);
export const pendingCount = (s) => s.local.filter((r) => r.syncStatus !== 'accepted').length;
const rules = (s) => ({ dryReplacesLunch: s.settings.system.dryReplacesLunch });

export function setTime(time) {
  clearTimeout(timers.scan);
  set({ time, scan: null, extra: '' });
  say(`Время на точке: ${time}.`);
}

export function setLink(link) {
  if (link === 'off') {
    clearTimeout(timers.send);
    set((s) => ({ link, receiving: [], local: s.local.map((r) => (r.syncStatus === 'sending' ? { ...r, syncStatus: 'local' } : r)) }));
    say('Оба канала отключены: записи сохраняются на точке.');
  } else {
    set({ link });
    say(link === 'sim' ? 'LAN недоступен, работает резервный SIM.' : 'LAN доступен.');
    flush();
  }
}

// Отправить в центр всё, что ещё не принято
export function flush() {
  const s = getState();
  if (s.link === 'off') return;
  const batch = s.local.filter((r) => r.syncStatus !== 'accepted');
  if (!batch.length) return;
  const ids = batch.map((r) => r.eventId);
  if (frozen) { // экран-состояние: центр принимает сразу, без анимации отправки
    const res = acceptBatch(s.center, batch, at(`${s.time}:00`));
    set({ center: res.center, local: s.local.map((r) => (ids.includes(r.eventId) ? { ...r, syncStatus: 'accepted' } : r)), lastSync: s.time });
    return;
  }
  const recovering = batch.some((r) => r.createdOffline);
  set((st) => ({ local: st.local.map((r) => (ids.includes(r.eventId) ? { ...r, syncStatus: 'sending' } : r)), receiving: ids, syncNote: '', recovering, sentBanner: 0 }));
  later('send', DELIVERY_MS, () => {
    const st = getState();
    if (st.link === 'off') return;
    const sending = st.local.filter((r) => r.syncStatus === 'sending');
    const res = acceptBatch(st.center, sending, at(`${st.time}:${nowSec()}`));
    set({
      center: res.center, centerEmpty: false,
      local: st.local.map((r) => (r.syncStatus === 'sending' ? { ...r, syncStatus: 'accepted' } : r)),
      receiving: [], highlight: res.accepted, lastSync: st.time,
      syncNote: `отправлено ${sending.length}`, recovering: false, sentBanner: st.recovering ? sending.length : 0,
    });
    if (st.recovering) later('sent', 7000, () => set({ sentBanner: 0 }));
    say(`Центр подтвердил приём: ${sending.length} ${plural(sending.length, 'запись', 'записи', 'записей')}.`);
    later('hl', 6000, () => set({ highlight: [] }));
  });
}

// Повторная доставка уже отправленных записей: центр не создаёт дублей по eventId
export function redeliver() {
  const s = getState();
  if (s.link === 'off') { say('Нет связи: повторная доставка невозможна.'); return; }
  const before = s.center.length;
  const res = acceptBatch(s.center, s.local.map((r) => ({ ...r, syncStatus: 'accepted' })), at(`${s.time}:${nowSec()}`));
  set({ center: res.center, local: s.local.map((r) => ({ ...r, syncStatus: 'accepted' })), lastSync: s.time });
  say(`Повторно отправлено ${s.local.length}. Новых в центре: ${res.center.length - before}, дублей отклонено: ${res.duplicates}.`);
}

export function syncNow() {
  const s = getState();
  if (s.link === 'off') { say('Синхронизация недоступна: нет связи.'); return; }
  if (pendingCount(s)) flush(); else { set({ lastSync: s.time, syncNote: '' }); say('Синхронизация выполнена, новых записей нет.'); }
}

function addRecords(list) {
  const s = getState();
  const occurredAt = at(`${s.time}:${nowSec()}`);
  const full = list.map((rec) => ({ eventId: uuid(), pointId: HERE, occurredAt, syncStatus: 'local', operator: s.operator?.name, createdOffline: s.link === 'off', ...rec }));
  set((st) => ({ local: [...[...full].reverse(), ...st.local] }));
  flush();
  return full;
}

// ---------- Раздача: единая зона сканирования ----------
// Сканирование → событие терминала. Если по расписанию идёт основной приём — допуск проверяется сразу.
// Дополнительное питание оператор выбирает после распознавания. Затем экран возвращается в ожидание.
export function recognize(employeeId) {
  const s = getState();
  if (!s.operator) { say('Сначала войдите в АРМ оператора.'); return; }
  if (s.manual) { say('Идёт ручная операция — сканирование ждёт.'); return; }
  if (s.scan?.phase === 'pending') return;
  clearTimeout(timers.scan);
  set({ scan: { phase: 'pending', employeeId }, extra: '' });
  later('scan', RECOGNIZE_MS, () => finishScan_(employeeId));
}

// Мгновенное распознавание: для экранов-состояний
export function scanNow(employeeId) { set({ scan: { phase: 'pending', employeeId }, extra: '' }); finishScan_(employeeId); }

function finishScan_(employeeId) {
  {
    const st = getState();
    const p = employeeId ? person(st, employeeId) : null;
    const records = [{ terminal: TERMINAL, employeeId: p ? employeeId : null, kind: 'terminal', result: p ? 'recognized' : 'unrecognized', meal: null, source: 'terminal' }];
    const win = p ? mainMealNow(st) : null;
    let main = null;
    if (win) {
      const res = checkEligibility(p, win.id, knownRecords(st), rules(st));
      main = { meal: win.id, ...res };
      records.push({ terminal: TERMINAL, employeeId, kind: 'meal', result: res.ok ? 'issued' : 'refused', meal: win.id, reason: res.reason, detail: res.detail, source: 'terminal' });
    }
    addRecords(records);
    const offline = getState().link === 'off';
    set({ scan: { phase: 'done', employeeId: p ? employeeId : null, unknown: !p, main, extra: null, offline, at: Date.now() } });
    if (!p) say('Лицо не распознано.');
    else if (main) say(`${p.short}: ${main.ok ? 'разрешено — ' + mealLabel(main.meal).toLowerCase() : 'отказано — ' + main.reason.toLowerCase()}${offline ? ' (сохранено на точке)' : ''}.`);
    else say(`${p.short} распознан. Основного приёма нет — оператор выбирает дополнительное питание.`);
    autoClear();
  }
}

export function pickExtra(id) {
  const s = getState();
  const sc = s.scan;
  if (!sc || sc.phase !== 'done' || !sc.employeeId || sc.extra || sc.pass || sc.main) return;
  const p = person(s, sc.employeeId);
  const res = checkEligibility(p, id, knownRecords(s), rules(s));
  addRecords([{ terminal: TERMINAL, employeeId: p.id, kind: 'meal', result: res.ok ? 'issued' : 'refused', meal: id, reason: res.reason, detail: res.detail, source: 'terminal', operatorChoice: true }]);
  set((st) => ({ extra: id, scan: { ...st.scan, extra: { meal: id, ...res }, offline: st.link === 'off', at: Date.now() } }));
  say(`${p.short}: ${mealLabel(id).toLowerCase()} — ${res.ok ? 'разрешено' : 'отказано, ' + res.reason.toLowerCase()}.`);
  autoClear();
}

// Завершить операцию: сбросить выбор и вернуть экран в ожидание
export function finishScan() { clearTimeout(timers.scan); set({ scan: null, extra: '' }); }

function autoClear() {
  later('scan', RESULT_MS, () => { if (!getState().hold) set({ scan: null, extra: '' }); });
}
export function setHold(hold) {
  set({ hold });
  if (!hold && getState().scan?.phase === 'done') autoClear();
}
export const clearScreens = finishScan;

// Событие терминала без выдачи (турникет или проверка связи): в центре появляется одна запись «Лицо распознано»
export function terminalEvent(employeeId) {
  const s = getState();
  const p = person(s, employeeId);
  addRecords([{ terminal: TERMINAL, employeeId, kind: 'terminal', result: 'recognized', meal: null, test: true, source: 'terminal' }]);
  set({ scan: { phase: 'done', pass: true, employeeId, at: Date.now() }, extra: '' });
  autoClear();
  say(`Тестовое событие терминала: ${p.short}. Выдача не создаётся.`);
}

// ---------- Оператор и ручная операция ----------
export function operatorLogin(login, password) {
  const op = OPERATORS.find((o) => o.login === login.trim());
  if (!op || password !== 'demo') { set({ tabLoginError: 'invalid' }); return 'invalid'; }
  set({ operator: op, tabLoginError: '' });
  say(`Вход оператора: ${op.name}.`);
  return null;
}
export function operatorLogout() { stopAll(); set({ operator: null, manual: null, scan: null, extra: '', report: false, journalOpen: false }); }

export function manualOpen() {
  const s = getState();
  finishScan();
  set({ journalOpen: false, manual: s.operator?.manual ? { step: 1, q: '', employeeId: null, meal: mainMealNow(s)?.id ?? '', basis: '', comment: '', verified: false } : { step: 'denied' } });
}
export const manualPatch = (patch) => set((s) => ({ manual: { ...s.manual, ...patch } }));
export const manualClose = () => set({ manual: null });
export function manualConfirm() {
  const s = getState();
  const m = s.manual;
  const p = person(s, m.employeeId);
  const res = checkEligibility(p, m.meal, knownRecords(s), rules(s));
  if (!res.ok) { manualPatch({ step: 'limit', reason: res.reason, detail: res.detail }); say(`Ручная операция: отказ — ${res.reason.toLowerCase()}.`); return; }
  const basis = m.basis === 'other' ? `Другое: ${m.comment}` : BASIS[m.basis];
  const [r] = addRecords([{ terminal: null, employeeId: p.id, kind: 'meal', result: 'issued', meal: m.meal, reason: '', source: 'manual', manualBasis: basis }]);
  manualPatch({ step: 'done', eventId: r.eventId, time: hhmm(r.occurredAt), offline: getState().link === 'off' });
  say(`Ручная выдача: ${p.short}, ${mealLabel(m.meal).toLowerCase()}.`);
}
export const BASIS = { face: 'Терминал не распознал лицо', down: 'Терминал не работает', other: 'Другое (нужен комментарий)' };

export const setReport = (report) => set({ report });
export const setJournalOpen = (journalOpen) => set({ journalOpen });

// ---------- Админка ----------
export function adminLogin(login, password) {
  const s = getState();
  if (s.faults.centerDown) return 'offline';
  const u = ADMIN_USERS.find((x) => x.login === login.trim());
  if (!u || password !== 'demo') return 'invalid';
  if (u.disabled) return 'disabled';
  set({ admin: { login: u.login, role: u.role, name: u.name }, faults: { ...s.faults, session: false } });
  return null;
}
export function adminLogout(returnTo = null) { set({ admin: null, returnTo }); }
export const setFault = (key, value) => set((s) => ({ faults: { ...s.faults, [key]: value } }));
export const setCenterEmpty = (v) => set({ centerEmpty: v });

export function createCorrection(source, { type, basis, newMeal }) {
  const s = getState();
  const rec = {
    eventId: uuid(), pointId: source.pointId, terminal: null, employeeId: source.employeeId, occurredAt: at(`${s.time}:${nowSec()}`),
    kind: 'correction', result: 'created', meal: newMeal ?? source.meal, source: 'admin', sourceEventId: source.eventId,
    author: s.admin?.name ?? 'Демо-администратор', basis, correctionType: type, syncStatus: 'accepted', receivedAt: at(`${s.time}:${nowSec()}`),
  };
  // Исходная запись не изменяется; отметка нужна только для расчёта лимита и разбора конфликта
  const center = s.center.map((r) => (r.eventId === source.eventId ? { ...r, cancelled: type === 'cancel' || r.cancelled, resolved: true, correctedBy: [...(r.correctedBy || []), rec.eventId] } : r.conflict && r.conflict === source.conflict ? { ...r, resolved: true } : r));
  set({ center: sortJournal([rec, ...center]), highlight: [rec.eventId] });
  later('hl', 6000, () => set({ highlight: [] }));
  return rec;
}

export function injectConflict() {
  const s = getState();
  const mk = (pointId, time) => ({ eventId: uuid(), pointId, terminal: 'Т1', employeeId: 'P10003', occurredAt: at(time), kind: 'meal', result: 'issued', meal: 'lunch', reason: '', source: 'terminal', syncStatus: 'accepted', offline: true });
  const res = acceptBatch(s.center.filter((r) => !(r.employeeId === 'P10003' && r.meal === 'lunch')), [mk(2, '12:20:11'), mk(3, '12:47:32')], at(`${s.time}:00`));
  set({ center: res.center, highlight: res.accepted });
}

// ---------- Сотрудники ----------
const shortOf = (fio) => { const [last = '', first = ''] = fio.trim().split(/\s+/); return `${first} ${last}`.trim(); };
function validateEmployee(s, id, form) {
  const errors = {};
  if (form.name.trim().split(/\s+/).length < 2) errors.name = 'Укажите фамилию и имя';
  if (!form.org) errors.org = 'Выберите организацию';
  if (form.card && s.people.some((p) => p.id !== id && p.card === form.card.trim() && p.status === 'active')) errors.card = 'Эта активная карта уже привязана к другому сотруднику';
  if (!form.allowed.length) errors.allowed = 'Отметьте хотя бы один вид питания';
  return errors;
}
export function saveEmployee(id, form) {
  const s = getState();
  if (s.faults.save) return { error: 'save' };
  const errors = validateEmployee(s, id, form);
  if (Object.keys(errors).length) return { errors };
  set({ people: s.people.map((p) => (p.id === id ? { ...p, ...form, name: form.name.trim(), short: shortOf(form.name), card: form.card.trim() } : p)) });
  return { ok: true };
}
export function createEmployee(form) {
  const s = getState();
  if (s.faults.save) return { error: 'save' };
  const errors = validateEmployee(s, null, form);
  if (Object.keys(errors).length) return { errors };
  const num = Math.max(...s.people.map((p) => Number(p.id.slice(1)))) + 1;
  const id = `P${num}`;
  const p = {
    id, uuid: uuid(), name: form.name.trim(), short: shortOf(form.name), org: form.org, department: form.department.trim(), card: form.card.trim(),
    status: form.status, allowed: form.allowed, consent: form.consent, photo: null, photoVersion: 0, distribution: [],
  };
  set({ people: [...s.people, p] });
  if (form.photo && form.consent) replacePhoto(id, form.photo);
  return { ok: true, id };
}
export const patchEmployee = (id, patch) => set((s) => ({ people: s.people.map((p) => (p.id === id ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch) } : p)) }));

function rollout(id, finalStatus) {
  // Имитация распространения по терминалам: по очереди применяется, терминал столовой №3 не отвечает
  const step = (i) => later(`photo-${id}-${i}`, 900 + i * 700, () => patchEmployee(id, (p) => ({
    distribution: p.distribution.map((d, j) => (j === i ? { ...d, status: d.pointId === 3 ? 'error' : finalStatus, version: finalStatus === 'applied' ? p.photoVersion : d.version } : d)),
  })));
  getState().people.find((p) => p.id === id).distribution.forEach((_, i) => step(i));
}
export function replacePhoto(id, dataUrl) {
  patchEmployee(id, (p) => ({
    photo: dataUrl || p.photo, photoVersion: p.photoVersion + 1,
    distribution: (p.distribution.length ? p.distribution : [{ pointId: 1, terminal: 'Т1' }, { pointId: 1, terminal: 'Т2' }, { pointId: 2, terminal: 'Т1' }, { pointId: 3, terminal: 'Т1' }]).map((d) => ({ ...d, status: 'pending', version: d.version ?? 0 })),
  }));
  rollout(id, 'applied');
}
export function deletePhoto(id) {
  patchEmployee(id, (p) => ({ photo: null, deletedPhoto: p.photo, distribution: p.distribution.map((d) => ({ ...d, status: 'revoking' })) }));
  rollout(id, 'revoked');
}
export function retryDistribution(id, idx) {
  patchEmployee(id, (p) => ({ distribution: p.distribution.map((d, j) => (j === idx ? { ...d, status: p.photo ? 'pending' : 'revoking' } : d)) }));
  later(`retry-${id}-${idx}`, 1400, () => patchEmployee(id, (p) => ({ distribution: p.distribution.map((d, j) => (j === idx ? { ...d, status: p.photo ? 'applied' : 'revoked', version: p.photo ? p.photoVersion : d.version } : d)) })));
}

// ---------- Локации и столовые ----------
export function saveLocation(id, form) {
  const s = getState();
  const name = form.name.trim();
  if (!name) return { errors: { name: 'Укажите название' } };
  if (s.locations.some((l) => l.id !== id && l.name.toLowerCase() === name.toLowerCase())) return { errors: { name: 'Локация с таким названием уже есть' } };
  if (s.faults.save) return { error: 'save' };
  if (id) { set({ locations: s.locations.map((l) => (l.id === id ? { ...l, name, region: form.region.trim() } : l)) }); return { ok: true, id }; }
  const newId = `loc-${Date.now().toString(36)}`;
  set({ locations: [...s.locations, { id: newId, name, region: form.region.trim() }] });
  return { ok: true, id: newId };
}

export function saveCanteen(id, form) {
  const s = getState();
  const errors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Укажите название';
  else if (s.canteens.some((c) => c.id !== id && c.locationId === form.locationId && c.name.toLowerCase() === name.toLowerCase())) errors.name = 'В этой локации уже есть столовая с таким названием';
  if (!form.address.trim()) errors.address = 'Укажите адрес';
  if (!form.locationId) errors.locationId = 'Выберите локацию';
  const sched = validateSchedule(form.schedule);
  Object.assign(errors, sched);
  if (Object.keys(errors).length) return { errors, summary: scheduleSummaryError(sched) || 'Не сохранено: исправьте поля с ошибкой.' };
  if (s.faults.save) return { error: 'save' };
  const clean = { ...form, name, address: form.address.trim() };
  if (id) { set({ canteens: s.canteens.map((c) => (c.id === id ? { ...c, ...clean } : c)) }); return { ok: true, id }; }
  const newId = Math.max(...s.canteens.map((c) => c.id)) + 1;
  set({ canteens: [...s.canteens, { id: newId, ...clean }] });
  return { ok: true, id: newId };
}

// ---------- Оборудование ----------
export function addDevice(form) {
  const s = getState();
  const errors = {};
  if (!form.serial.trim()) errors.serial = 'Укажите серийный номер';
  else if (s.devices.some((d) => d.serial.toLowerCase() === form.serial.trim().toLowerCase())) errors.serial = 'Устройство с таким серийным номером уже подключено';
  if (form.ip && !/^\d{1,3}(\.\d{1,3}){3}$/.test(form.ip.trim())) errors.ip = 'Формат: 10.20.1.10';
  if (Object.keys(errors).length) return { errors };
  if (s.faults.save) return { error: 'save' };
  const id = `${form.type}-${Date.now().toString(36)}`;
  const name = form.type === 'pc' ? (form.canteenId ? `Мини-ПК · ${pointName(form.canteenId)}` : 'Мини-ПК') : `Терминал Т${s.devices.filter((d) => d.type === 'terminal' && d.canteenId === form.canteenId && form.canteenId).length + 1}`;
  set({ devices: [...s.devices, { id, type: form.type, name, model: form.model, serial: form.serial.trim(), ip: form.ip.trim(), canteenId: null, status: 'offline', lastSeen: '', queue: 0, connectedAt: DEMO_DATE }] });
  if (form.canteenId) bindDevice(id, form.canteenId);
  return { ok: true, id };
}

// Привязка к столовой. У столовой один мини-ПК: прежний отвязывается.
export function bindDevice(id, canteenId) {
  const s = getState();
  const dev = s.devices.find((d) => d.id === id);
  const cid = Number(canteenId);
  const replaced = dev.type === 'pc' ? s.devices.find((d) => d.type === 'pc' && d.canteenId === cid && d.id !== id) : null;
  set({
    devices: s.devices.map((d) => {
      if (d.id === id) return { ...d, canteenId: cid, status: 'connecting', name: d.type === 'pc' ? `Мини-ПК · ${pointName(cid)}` : d.name };
      if (replaced && d.id === replaced.id) return { ...d, canteenId: null, status: 'offline', name: 'Мини-ПК · резерв' };
      return d;
    }),
  });
  later(`dev-${id}`, 1600, () => set((st) => ({ devices: st.devices.map((d) => (d.id === id ? { ...d, status: 'online', lastSeen: st.time } : d)) })));
  return { replaced };
}
export function unbindDevice(id) {
  clearTimeout(timers[`dev-${id}`]);
  set((s) => ({ devices: s.devices.map((d) => (d.id === id ? { ...d, canteenId: null, status: 'offline', name: d.type === 'pc' ? 'Мини-ПК · резерв' : d.name } : d)) }));
}

// Состояние столовых для мониторинга. Столовая №1 отражает реальное состояние планшета.
export function liveCanteens(s) {
  return s.canteens.map((c) => {
    let pc = s.devices.find((d) => d.type === 'pc' && d.canteenId === c.id) ?? null;
    let terminals = s.devices.filter((d) => d.type === 'terminal' && d.canteenId === c.id);
    if (c.id === HERE && pc) {
      const queue = pendingCount(s);
      if (s.link === 'off') { pc = { ...pc, status: 'offline', lastSeen: s.lastSync, queue }; terminals = terminals.map((t) => ({ ...t, status: 'offline' })); }
      else pc = { ...pc, status: 'online', lastSeen: s.time, queue };
    }
    let state;
    if (c.status === 'inactive') state = 'inactive';
    else if (!pc) state = 'nopc';
    else if (pc.status === 'offline') state = 'offline';
    else if (terminals.some((t) => t.status === 'offline') || !terminals.length) state = 'warning';
    else state = 'ok';
    return { ...c, location: location(s, c.locationId), pc, terminals, state };
  });
}
export const refreshMonitor = () => set((s) => ({ monitorUpdated: s.time }));

// ---------- Общие настройки ----------
export function saveSettings(values) {
  const s = getState();
  const errors = validateSchedule(values.schedule);
  if (Object.keys(errors).length) return { errors, summary: scheduleSummaryError(errors) };
  if (s.faults.save) return { error: 'save' };
  set({ settings: { system: values, savedNote: true } });
  return { ok: true };
}
export const clearSavedNote = () => set((s) => ({ settings: { ...s.settings, savedNote: false } }));

export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}
export { DEMO_DATE };
