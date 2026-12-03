// Сценарии приёмки из CLAUDE.md, проверяются на логике прототипа (без браузера).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as S from '../src/store.js';
import { acceptBatch, checkEligibility, validateSchedule, markConflicts, seedCenter, at } from '../src/logic.js';
import { PEOPLE, SYSTEM_SETTINGS } from '../src/data.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fresh = () => { S.resetAll(); S.operatorLogin('operator', 'demo'); };
const centerHas = (id) => S.getState().center.filter((r) => r.eventId === id).length;

test('1. Событие терминала → в центре одна запись с той же точкой и сотрудником, выдачи нет', async () => {
  fresh();
  const before = S.getState().center.length;
  S.terminalEvent('P10003');
  const rec = S.getState().local[0];
  assert.equal(rec.kind, 'terminal');
  await sleep(1700);
  const s = S.getState();
  assert.equal(s.center.length, before + 1);
  const inCenter = s.center.find((r) => r.eventId === rec.eventId);
  assert.equal(inCenter.pointId, 1);
  assert.equal(inCenter.employeeId, 'P10003');
  assert.equal(s.center.filter((r) => r.employeeId === 'P10003' && r.kind === 'meal' && r.occurredAt === rec.occurredAt).length, 0, 'выдача не создана');
});

test('2. По расписанию допуск проверяется сразу, вне расписания — доппитание после распознавания', async () => {
  fresh();
  S.recognize('P10006'); // 13:10 — обед, сегодня обеда ещё не было
  await sleep(1000);
  let s = S.getState();
  assert.equal(s.scan.main.ok, true);
  assert.equal(s.local[0].kind, 'meal');
  assert.equal(s.local[0].result, 'issued');
  assert.equal(s.local[1].kind, 'terminal', 'каждое сканирование — событие терминала');
  S.setTime('23:30');
  S.pickExtra('night');
  assert.equal(S.getState().extra, '', 'без распознанного сотрудника позицию выбрать нельзя');
  S.recognize('P10001');
  await sleep(1000);
  s = S.getState();
  assert.equal(s.scan.main, null, 'основного приёма нет — отказ не пишется');
  assert.equal(s.local[0].kind, 'terminal');
  S.pickExtra('night');
  s = S.getState();
  assert.equal(s.extra, 'night');
  assert.equal(s.scan.extra.ok, true);
  const night = s.local[0];
  assert.equal(night.meal, 'night');
  S.pickExtra('water');
  assert.equal(S.getState().local[0].eventId, night.eventId, 'одна позиция на одно сканирование');
  S.finishScan();
  assert.equal(S.getState().scan, null);
  assert.equal(S.getState().extra, '', 'выбор сброшен');
  await sleep(1700);
  s = S.getState();
  assert.equal(s.center.find((r) => r.eventId === night.eventId).result, 'issued');
});

test('Лицо не распознано → событие терминала без сотрудника в журнале центра', async () => {
  fresh();
  S.recognize(null);
  await sleep(1000);
  let s = S.getState();
  assert.equal(s.scan.unknown, true);
  const ev = s.local[0];
  assert.equal(ev.result, 'unrecognized');
  assert.equal(ev.employeeId, null);
  await sleep(1700);
  s = S.getState();
  assert.equal(s.center.filter((r) => r.eventId === ev.eventId).length, 1);
});

test('3. Нет связи → записи локально → восстановление и повторная доставка: ровно одна запись на UUID', async () => {
  fresh();
  S.setLink('off');
  S.recognize('P10001');
  await sleep(1000);
  S.finishScan();
  S.setTime('23:30'); // доппитание выдаётся вне основного приёма
  S.recognize('P10003');
  await sleep(1000);
  S.pickExtra('water');
  let s = S.getState();
  const ids = s.local.filter((r) => r.createdOffline).map((r) => r.eventId);
  assert.equal(ids.length, 4, 'два события терминала, обед, вода');
  assert.equal(S.pendingCount(s), 4);
  ids.forEach((id) => assert.equal(centerHas(id), 0, 'пока нет связи, центр записей не видит'));
  S.setLink('lan');
  await sleep(1700);
  S.redeliver();
  S.redeliver();
  s = S.getState();
  assert.equal(S.pendingCount(s), 0);
  ids.forEach((id) => assert.equal(centerHas(id), 1, `ровно одна запись ${id}`));
  const localIds = s.local.map((r) => r.eventId).sort();
  const centerIds = s.center.filter((r) => r.pointId === 1 && localIds.includes(r.eventId)).map((r) => r.eventId).sort();
  assert.deepEqual(centerIds, localIds, 'количество и ID точки и центра совпадают');
});

test('Повтор UUID не создаёт дубль (T-007)', () => {
  const center = seedCenter();
  const rec = { eventId: 'x-1', pointId: 1, employeeId: 'P10001', occurredAt: at('13:10:00'), kind: 'meal', result: 'issued', meal: 'lunch' };
  const a = acceptBatch(center, [rec], at('13:10:01'));
  const b = acceptBatch(a.center, [rec, rec], at('13:10:02'));
  assert.equal(a.accepted.length, 1);
  assert.equal(b.accepted.length, 0);
  assert.equal(b.duplicates, 2);
  assert.equal(b.center.length, center.length + 1);
});

test('Лимит: повторный обед и общий лимит сухого пайка', () => {
  const center = seedCenter();
  const viktor = PEOPLE.find((p) => p.id === 'P10002');
  assert.equal(checkEligibility(viktor, 'lunch', center).reason, 'Лимит питания уже использован');
  assert.equal(checkEligibility(viktor, 'dry', center).ok, false);
  assert.equal(checkEligibility(viktor, 'dry', center, { dryReplacesLunch: false }).ok, true);
  assert.equal(checkEligibility({ ...viktor, status: 'blocked' }, 'dinner', center).reason, 'Доступ заблокирован');
});

test('Ручная операция не обходит лимит', () => {
  fresh();
  S.manualOpen();
  S.manualPatch({ step: 3, employeeId: 'P10002', meal: 'lunch', basis: 'face', verified: true });
  S.manualConfirm();
  assert.equal(S.getState().manual.step, 'limit');
});

test('Корректировка хранит связь с исходной записью и не меняет её результат', () => {
  fresh();
  const src = S.getState().center.find((r) => r.kind === 'meal' && r.result === 'issued');
  const corr = S.createCorrection(src, { type: 'cancel', basis: 'Тест' });
  const s = S.getState();
  assert.equal(corr.sourceEventId, src.eventId);
  const after = s.center.find((r) => r.eventId === src.eventId);
  assert.equal(after.result, 'issued');
  assert.equal(after.eventId, src.eventId);
});

test('Офлайн-конфликт: две выдачи в одном окне на разных точках видны обе (T-008)', () => {
  const base = [
    { eventId: 'a', pointId: 2, employeeId: 'P10003', occurredAt: at('12:20:11'), kind: 'meal', result: 'issued', meal: 'lunch' },
    { eventId: 'b', pointId: 3, employeeId: 'P10003', occurredAt: at('12:47:32'), kind: 'meal', result: 'issued', meal: 'lunch' },
  ];
  const marked = markConflicts(base);
  assert.ok(marked.every((r) => r.conflict));
});

test('Расписание: пересечение времени не сохраняется', () => {
  const v = structuredClone(SYSTEM_SETTINGS.schedule);
  v.lunch.end = '18:30';
  const e = validateSchedule(v);
  assert.match(e.lunch, /Пересекается с «Ужин»/);
});

test('Расписание столовой сразу меняет основное питание на планшете', () => {
  fresh();
  assert.equal(S.mainMealNow(S.getState()).id, 'lunch');
  const c = S.canteen(S.getState(), 1);
  const r = S.saveCanteen(1, { ...c, schedule: { ...c.schedule, lunch: { start: '13:30', end: '15:00' } } });
  assert.ok(r.ok);
  assert.equal(S.mainMealNow(S.getState()), null);
});

test('Столовые: несколько в одной локации, имя уникально в локации', () => {
  fresh();
  const c = S.canteen(S.getState(), 1);
  const dup = S.saveCanteen(null, { ...c, name: 'Столовая №7' });
  assert.ok(dup.errors.name, 'в Прорве уже есть №7');
  const ok = S.saveCanteen(null, { ...c, name: 'Столовая №33', address: 'корпус 9' });
  assert.ok(ok.ok);
  assert.equal(S.getState().canteens.filter((x) => x.locationId === 'prorva').length, 7);
});

test('Оборудование: у столовой один мини-ПК, при привязке прежний уходит в резерв', () => {
  fresh();
  const r = S.bindDevice('pc-new-1', 5);
  assert.equal(r.replaced.id, 'pc-5');
  const s = S.getState();
  assert.equal(s.devices.filter((d) => d.type === 'pc' && d.canteenId === 5).length, 1);
  assert.equal(s.devices.find((d) => d.id === 'pc-5').canteenId, null);
});

test('Сотрудник: новый с ФИО, организацией и допусками', () => {
  fresh();
  const bad = S.createEmployee({ name: 'Иванов', org: 'ТОО «КазТрансСервис»', department: '', card: '', status: 'active', allowed: [], consent: false, photo: null });
  assert.ok(bad.errors.name && bad.errors.allowed);
  const r = S.createEmployee({ name: 'Ахметов Ерлан Маратович', org: 'ТОО «КазТрансСервис»', department: '', card: '', status: 'active', allowed: ['lunch', 'water'], consent: false, photo: null });
  const p = S.person(S.getState(), r.id);
  assert.equal(p.short, 'Ерлан Ахметов');
  assert.deepEqual(p.allowed, ['lunch', 'water']);
});
