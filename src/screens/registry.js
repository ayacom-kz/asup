// Реестр экранов: единый источник номеров, названий и переходов.
// Его используют прототип (#/proto), выгрузка в JSON (#/export), канва (#/canvas) и плагин Figma.
//
// Номер и id считаются автоматически по порядку в разделе: удалили экран — остальные перенумеруются.
// Переходы ссылаются на постоянный ключ экрана (key), поэтому не ломаются при перенумерации.
//
// Переход: L(селектор, текст, куда)
//   текст: точное совпадение текста элемента; «~текст» — элемент содержит текст; null — любой элемент по селектору
//   куда: ключ экрана | 'back' (назад) | 'close' (закрыть шторку) | '#download', '#file', '#select', '#action' — действие без перехода
import * as S from '../store.js';
import { seedId } from '../logic.js';

const L = (sel, text, to) => ({ sel, text, to });
// Необязательный переход из общего набора: на части экранов элемента нет
const O = (sel, text, to) => ({ sel, text, to, optional: true });
const fresh = () => S.resetAll();
const op = (login = 'operator') => S.operatorLogin(login, 'demo');
const adm = (role = 'admin') => S.adminLogin(role, 'demo');
const tab = (...steps) => () => { fresh(); op(); steps.forEach((f) => f()); };
const admin = (...steps) => () => { fresh(); adm(); steps.forEach((f) => f()); };

// ---------- Общие переходы ----------
const tabHead = (logout = 'tlogin.main') => [
  L('.tab-head button', 'Журнал', 'serve.journal'),
  L('.tab-head button', 'Ручная операция', 'manual.person'),
  L('.tab-head button', 'Отчёт', 'serve.report'),
  L('.tab-head button', 'Выйти', logout),
];
const NAV = [
  ['Журнал событий', 'journal.main'], ['Сотрудники', 'emp.main'], ['Локации и столовые', 'loc.main'], ['Оборудование', 'dev.main'],
  ['Мониторинг', 'mon.main'], ['Отчёты', 'rep.main'], ['Настройки', 'set.main'],
];
const adminNav = (home = 'journal.main') => [
  L('.admin-head > a', null, home),
  L('.admin-user button', 'Роли', 'sys.roles'),
  L('.admin-user button', 'Выйти', 'alogin.main'),
  ...NAV.map(([t, to]) => L('.admin-nav a', t, to)),
];
const back = [L('.back-link', null, 'back')];
const canteenRows = (sel = 'tbody tr') => [
  O(sel, '~Столовая №12', 'loc.pcOff'), O(sel, '~Столовая №4', 'loc.termOff'), O(sel, '~Столовая №30', 'loc.inactive'), L(sel, null, 'loc.card'),
];
const journalRows = [
  O('.src-link', null, 'journal.record'),
  O('.journal-tbl tbody tr', '~Корректировка', 'journal.correction'),
  O('.journal-tbl tbody tr', null, 'journal.record'),
];
const journalTools = [
  L('.toolbar .seg button', 'Все', 'journal.main'),
  L('.toolbar .seg button', 'События терминалов', 'journal.terminal'),
  L('.toolbar .seg button', 'Не распознано', 'journal.unknown'),
  L('.toolbar .seg button', 'Выдача', 'journal.meal'),
  L('.toolbar .seg button', 'Корректировка', 'journal.corr'),
  L('.toolbar button', 'Обновить', 'journal.receiving'),
  O('.note button', 'Открыть', 'journal.conflict'),
];
const canteenCard = [
  ...adminNav(), ...back,
  L('.page-actions button', 'Изменить', 'loc.edit'),
  L('.tabs a', 'Карточка', 'loc.card'),
  L('.tabs a', 'Журнал столовой', 'loc.journal'),
  O('.equip button', 'Подключить устройство', 'dev.add'),
  O('.equip tbody tr', null, 'dev.device'),
];
const empCard = [
  ...adminNav(), ...back,
  L('.page-actions button', 'Заблокировать', 'emp.block'),
  L('.page-actions button', 'Изменить', 'emp.edit'),
  O('.sec-head button', 'Заменить фото', '#file'),
  O('.sec-head button', 'Удалить фото', 'emp.deletePhoto'),
  O('.photo-upload button', 'Загрузить фото', '#file'),
  O('.emp-main tbody button', 'Повторить', '#action'),
];
const devTools = [
  L('.toolbar .seg button', 'Все', 'dev.main'), L('.toolbar .seg button', 'Мини-ПК', 'dev.pc'), L('.toolbar .seg button', 'Терминалы', 'dev.term'),
  O('tbody tr', '~Не привязано', 'dev.replace'), L('tbody tr', null, 'dev.device'),
];
const serveExtras = [L('.extra', 'Ночное питание', 'serve.night'), L('.extra', 'Вода', 'serve.water'), L('.extra', 'Сухой паёк', 'serve.dry')];
const outside = (...more) => tab(() => S.setTime('23:30'), () => S.scanNow('P10006'), ...more);

// ---------- Разделы и экраны ----------
export const SECTIONS = [
  {
    id: 'T-LOGIN', group: 'Планшет оператора', title: 'Вход', device: 'tablet', screens: [
      { key: 'tlogin.main', title: 'Вход оператора', setup: () => fresh(), links: [L('button', 'Войти', 'serve.idle')] },
      { key: 'tlogin.invalid', title: 'Вход оператора · неверный пароль', setup: () => { fresh(); S.set({ tabLoginError: 'invalid' }); }, links: [L('button', 'Войти', 'serve.idle')] },
      { key: 'tlogin.offline', title: 'Вход оператора · нет связи с центром', setup: () => { fresh(); S.setLink('off'); }, links: [L('button', 'Войти', 'serve.offline')] },
    ],
  },
  {
    id: 'T-SERVE', group: 'Планшет оператора', title: 'Раздача питания', device: 'tablet', screens: [
      { key: 'serve.idle', title: 'Раздача · ожидание сканирования', setup: tab(), links: [...tabHead(), L('.serve-zone .idle', null, 'serve.pending')] },
      { key: 'serve.pending', title: 'Раздача · распознавание', setup: tab(() => S.set({ scan: { phase: 'pending', employeeId: 'P10001' } })), links: [...tabHead(), L('.serve-zone .scan-result', null, 'serve.ok')] },
      { key: 'serve.ok', title: 'Раздача · разрешено (обед)', setup: tab(() => S.scanNow('P10001')), links: [...tabHead(), L('.scan-info button', 'Завершить', 'serve.idle')] },
      { key: 'serve.refused', title: 'Раздача · отказано (обед уже получен)', setup: tab(() => S.scanNow('P10002')), links: [...tabHead(), L('.scan-info button', 'Завершить', 'serve.idle')] },
      { key: 'serve.unknown', title: 'Раздача · лицо не распознано', setup: tab(() => S.scanNow(null)), links: [...tabHead(), L('.scan-info button', 'Ручная операция', 'manual.person'), L('.scan-info button', 'Завершить', 'serve.idle')] },
      { key: 'serve.outside', title: 'Раздача · вне приёма, выбор доппитания', setup: outside(), links: [...tabHead(), ...serveExtras, L('.scan-info button', 'Завершить', 'serve.idle')] },
      { key: 'serve.night', title: 'Раздача · выбрано ночное питание', setup: outside(() => S.pickExtra('night')), links: [...tabHead(), L('.scan-info button', 'Завершить', 'serve.idle')] },
      { key: 'serve.water', title: 'Раздача · выбрана вода', setup: outside(() => S.pickExtra('water')), links: [...tabHead(), L('.scan-info button', 'Завершить', 'serve.idle')] },
      { key: 'serve.dry', title: 'Раздача · выбран сухой паёк', setup: outside(() => S.pickExtra('dry')), links: [...tabHead(), L('.scan-info button', 'Завершить', 'serve.idle')] },
      { key: 'serve.sim', title: 'Раздача · резервный канал SIM', setup: tab(() => S.setLink('sim')), links: [...tabHead()] },
      { key: 'serve.offline', title: 'Раздача · нет связи', setup: tab(() => S.setLink('off')), links: [...tabHead('tlogin.offline'), L('.serve-zone .idle', null, 'serve.offlineOk')] },
      { key: 'serve.offlineOk', title: 'Раздача · разрешено без связи', setup: tab(() => S.setLink('off'), () => S.scanNow('P10001')), links: [...tabHead('tlogin.offline'), L('.scan-info button', 'Завершить', 'serve.sending')] },
      {
        key: 'serve.sending', title: 'Раздача · отправка после восстановления связи',
        setup: tab(() => S.setLink('off'), () => S.scanNow('P10001'), () => S.set((s) => ({ link: 'lan', scan: null, recovering: true, local: s.local.map((r) => (r.syncStatus === 'local' ? { ...r, syncStatus: 'sending' } : r)) }))),
        links: [...tabHead(), L('.serve-zone .idle', null, 'serve.sent')],
      },
      { key: 'serve.sent', title: 'Раздача · центр подтвердил приём', setup: tab(() => S.set({ sentBanner: 2, lastSync: '13:10', syncNote: 'отправлено 2' })), links: [...tabHead(), L('.serve-zone .idle', null, 'serve.idle')] },
      {
        key: 'serve.journal', title: 'Журнал смены · шторка', sheet: true, setup: tab(() => S.setJournalOpen(true)),
        links: [...tabHead().filter((l) => l.text !== 'Журнал'), L('.tab-head button', 'Журнал', 'close'), L('.drawer-title button', null, 'close'), L('.drawer .seg button', 'Все', 'serve.journal'), L('.drawer .seg button', 'Отказы', 'serve.journalRef')],
      },
      {
        key: 'serve.journalRef', title: 'Журнал смены · отказы · шторка', sheet: true, setup: tab(() => S.set({ journalOpen: true, journalFilter: 'ref' })),
        links: [...tabHead().filter((l) => l.text !== 'Журнал'), L('.tab-head button', 'Журнал', 'close'), L('.drawer-title button', null, 'close'), L('.drawer .seg button', 'Все', 'serve.journal'), L('.drawer .seg button', 'Отказы', 'serve.journalRef')],
      },
      { key: 'serve.report', title: 'Отчёт за день · шторка', sheet: true, setup: tab(() => S.setReport(true)), links: [L('.modal button', 'Закрыть', 'close'), L('.modal button', 'Скачать Excel', '#download')] },
    ],
  },
  {
    id: 'T-MANUAL', group: 'Планшет оператора', title: 'Ручная операция', device: 'tablet', screens: [
      { key: 'manual.person', title: 'Шаг 1 · выбор сотрудника', setup: tab(() => S.manualOpen(), () => S.manualPatch({ employeeId: 'P10003' })), links: [...tabHead(), L('.manual-head button', null, 'back'), L('.person-pick', null, '#select'), L('.manual-foot button', 'Далее', 'manual.meal')] },
      { key: 'manual.empty', title: 'Шаг 1 · никого не найдено', setup: tab(() => S.manualOpen(), () => S.manualPatch({ q: 'Петров' })), links: [...tabHead(), L('.manual-head button', null, 'back')] },
      { key: 'manual.meal', title: 'Шаг 2 · питание и основание', setup: tab(() => S.manualOpen(), () => S.manualPatch({ step: 2, employeeId: 'P10003', meal: 'lunch', basis: 'face' })), links: [...tabHead(), L('.manual-head button', null, 'serve.idle'), L('.manual-foot button', 'Назад', 'manual.person'), L('.manual-foot button', 'Далее', 'manual.confirm')] },
      { key: 'manual.confirm', title: 'Шаг 3 · подтверждение', setup: tab(() => S.manualOpen(), () => S.manualPatch({ step: 3, employeeId: 'P10003', meal: 'lunch', basis: 'face', verified: true })), links: [...tabHead(), L('.manual-head button', null, 'serve.idle'), L('.manual-foot button', 'Назад', 'manual.meal'), L('.manual-foot button', 'Подтвердить выдачу', 'manual.done')] },
      { key: 'manual.done', title: 'Выдано вручную', setup: tab(() => S.manualOpen(), () => S.manualPatch({ step: 3, employeeId: 'P10003', meal: 'lunch', basis: 'face', verified: true }), () => S.manualConfirm()), links: [...tabHead(), L('.manual button', null, 'serve.idle')] },
      { key: 'manual.limit', title: 'Отказ по лимиту', setup: tab(() => S.manualOpen(), () => S.manualPatch({ step: 3, employeeId: 'P10002', meal: 'lunch', basis: 'face', verified: true }), () => S.manualConfirm()), links: [...tabHead(), L('.manual button', null, 'serve.idle')] },
      { key: 'manual.denied', title: 'Нет права на ручную выдачу', setup: () => { fresh(); op('operator2'); S.manualOpen(); }, links: [...tabHead(), L('.manual button', null, 'serve.idle')] },
    ],
  },
  {
    id: 'D-WALL', group: 'Настенный дисплей', title: 'Настенный дисплей', device: 'display', screens: [
      { key: 'wall.idle', title: 'Ожидание', setup: tab(), links: [L('.wall-main', null, 'wall.pending')] },
      { key: 'wall.pending', title: 'Проверяем', setup: tab(() => S.set({ scan: { phase: 'pending', employeeId: 'P10001' } })), links: [L('.wall-main', null, 'wall.ok')] },
      { key: 'wall.ok', title: 'Можно', setup: tab(() => S.scanNow('P10001')), links: [L('.wall-main', null, 'wall.idle')] },
      { key: 'wall.no', title: 'Нельзя', setup: tab(() => S.scanNow('P10002')), links: [L('.wall-main', null, 'wall.idle')] },
      { key: 'wall.unknown', title: 'Лицо не распознано', setup: tab(() => S.scanNow(null)), links: [L('.wall-main', null, 'wall.idle')] },
      { key: 'wall.choose', title: 'Оператор выбирает питание', setup: tab(() => S.setTime('23:30'), () => S.scanNow('P10006')), links: [L('.wall-main', null, 'wall.idle')] },
      { key: 'wall.offline', title: 'Можно · без связи', setup: tab(() => S.setLink('off'), () => S.scanNow('P10006')), links: [L('.wall-main', null, 'wall.idle')] },
    ],
  },
  {
    id: 'A-LOGIN', group: 'Админка', title: 'Вход', device: 'admin', screens: [
      { key: 'alogin.main', title: 'Вход', path: '/admin/login', setup: () => fresh(), links: [L('button', 'Войти', 'journal.main')] },
      { key: 'alogin.invalid', title: 'Вход · неверные данные', path: '/admin/login?e=invalid', setup: () => fresh(), links: [L('button', 'Войти', 'journal.main')] },
      { key: 'alogin.disabled', title: 'Вход · доступ отключён', path: '/admin/login?e=disabled', setup: () => fresh(), links: [L('button', 'Войти', 'journal.main')] },
      { key: 'alogin.offline', title: 'Вход · центр недоступен', path: '/admin/login?e=offline', setup: () => { fresh(); S.setFault('centerDown', true); }, links: [L('button', 'Повторить вход', 'journal.main')] },
    ],
  },
  {
    id: 'A-JOURNAL', group: 'Админка', title: 'Журнал событий', device: 'admin', screens: [
      { key: 'journal.main', title: 'Журнал событий', path: '/admin/journal', setup: admin(() => S.injectConflict()), links: [...adminNav(), ...journalTools, ...journalRows] },
      { key: 'journal.receiving', title: 'Журнал · получение записи от столовой', path: '/admin/journal', setup: admin(() => S.set({ receiving: ['demo'] })), links: [...adminNav(), ...journalTools, ...journalRows] },
      { key: 'journal.terminal', title: 'Журнал · фильтр «События терминалов»', path: '/admin/journal?filter=terminal', setup: admin(), links: [...adminNav(), ...journalTools, ...journalRows] },
      { key: 'journal.unknown', title: 'Журнал · фильтр «Не распознано»', path: '/admin/journal?filter=unknown', setup: admin(), links: [...adminNav(), ...journalTools, ...journalRows] },
      { key: 'journal.meal', title: 'Журнал · фильтр «Выдача»', path: '/admin/journal?filter=meal', setup: admin(), links: [...adminNav(), ...journalTools, ...journalRows] },
      { key: 'journal.corr', title: 'Журнал · фильтр «Корректировка»', path: '/admin/journal?filter=correction', setup: admin(), links: [...adminNav(), ...journalTools, ...journalRows] },
      { key: 'journal.empty', title: 'Журнал · пусто', path: '/admin/journal', setup: admin(() => S.setCenterEmpty(true)), links: [...adminNav(), ...journalTools] },
      { key: 'journal.error', title: 'Журнал · ошибка загрузки', path: '/admin/journal', setup: admin(() => S.setFault('load', true)), links: [...adminNav(), L('.panel button', 'Повторить', 'journal.main'), L('.toolbar button', 'Обновить', 'journal.main'), ...journalTools] },
      { key: 'journal.record', title: 'Запись журнала · шторка', sheet: true, path: `/admin/journal/${seedId(2)}`, setup: admin(), links: [L('.modal-head button', 'Закрыть', 'close'), L('.modal button', 'Создать корректировку', 'journal.correct')] },
      { key: 'journal.correction', title: 'Запись журнала · корректировка · шторка', sheet: true, path: `/admin/journal/${seedId(7)}`, setup: admin(), links: [L('.modal-head button', 'Закрыть', 'close'), L('.modal button', 'Открыть исходную запись', 'journal.record')] },
      { key: 'journal.correct', title: 'Новая корректировка · шторка', sheet: true, path: `/admin/journal/${seedId(2)}/correct`, setup: admin(), links: [L('.modal-head button', 'Закрыть', 'close'), L('.modal-actions button', 'Отмена', 'close'), L('.modal-actions button', 'Создать корректировку', 'journal.correctError')] },
      { key: 'journal.correctError', title: 'Новая корректировка · не указано основание · шторка', sheet: true, path: `/admin/journal/${seedId(2)}/correct?demo=nobasis`, setup: admin(), links: [L('.modal-head button', 'Закрыть', 'close'), L('.modal-actions button', 'Отмена', 'close'), L('.modal-actions button', 'Создать корректировку', 'journal.correction')] },
      { key: 'journal.conflict', title: 'Конфликт повторной выдачи', path: '/admin/journal/conflict', setup: admin(() => S.injectConflict()), links: [...adminNav(), ...back, L('.page-foot button', 'Назад в журнал', 'back'), L('.page-foot button', 'Создать корректировку для выбранной', 'journal.correct'), L('tbody tr', null, '#select')] },
    ],
  },
  {
    id: 'A-EMP', group: 'Админка', title: 'Сотрудники', device: 'admin', screens: [
      { key: 'emp.main', title: 'Сотрудники', path: '/admin/employees', setup: admin(), links: [...adminNav(), L('.page-actions button', 'Добавить сотрудника', 'emp.new'), L('.page-actions button', 'Выгрузить в Excel', '#download'), L('tbody tr', '~P10007', 'emp.noConsent'), L('tbody tr', null, 'emp.card')] },
      { key: 'emp.empty', title: 'Сотрудники · никого не найдено', path: '/admin/employees?q=Петров', setup: admin(), links: [...adminNav(), L('.page-actions button', 'Добавить сотрудника', 'emp.new'), L('.page-actions button', 'Выгрузить в Excel', '#download')] },
      { key: 'emp.new', title: 'Новый сотрудник', path: '/admin/employees/new', setup: admin(), links: [...adminNav(), ...back, L('.form-foot button', 'Отмена', 'back'), L('.form-foot button', 'Добавить сотрудника', 'emp.newErrors')] },
      { key: 'emp.newErrors', title: 'Новый сотрудник · ошибки заполнения', path: '/admin/employees/new?demo=errors', setup: admin(), links: [...adminNav(), ...back, L('.form-foot button', 'Отмена', 'back'), L('.form-foot button', 'Добавить сотрудника', 'emp.card')] },
      { key: 'emp.card', title: 'Карточка сотрудника', path: '/admin/employees/P10001', setup: admin(), links: empCard },
      { key: 'emp.noConsent', title: 'Карточка · нет согласия на фото', path: '/admin/employees/P10007', setup: admin(), links: empCard },
      { key: 'emp.deletePhoto', title: 'Удалить фото · шторка', sheet: true, path: '/admin/employees/P10001?confirm=delete', setup: admin(), links: [L('.modal button', 'Отмена', 'close'), L('.modal button', 'Удалить и отозвать', 'close')] },
      { key: 'emp.block', title: 'Заблокировать сотрудника · шторка', sheet: true, path: '/admin/employees/P10001?confirm=block', setup: admin(), links: [L('.modal button', 'Отмена', 'close'), L('.modal button', 'Заблокировать', 'close')] },
      { key: 'emp.edit', title: 'Изменение карточки', path: '/admin/employees/P10001/edit', setup: admin(), links: [...adminNav(), ...back, L('.form-foot button', 'Отмена', 'back'), L('.form-foot button', 'Сохранить', 'emp.card')] },
      { key: 'emp.editCard', title: 'Изменение · карта занята', path: '/admin/employees/P10001/edit?card=0012458932', setup: admin(), links: [...adminNav(), ...back, L('.form-foot button', 'Отмена', 'back'), L('.form-foot button', 'Сохранить', 'emp.card')] },
      { key: 'emp.editSave', title: 'Изменение · не сохранено', path: '/admin/employees/P10001/edit?demo=save', setup: admin(() => S.setFault('save', true)), links: [...adminNav(), ...back, L('.form-foot button', 'Отмена', 'back'), L('.form-foot button', 'Повторить сохранение', 'emp.card')] },
    ],
  },
  {
    id: 'A-LOC', group: 'Админка', title: 'Локации и столовые', device: 'admin', screens: [
      { key: 'loc.main', title: 'Локации и столовые', path: '/admin/locations', setup: admin(), links: [...adminNav(), L('.page-actions button', 'Добавить локацию', 'loc.newLoc'), L('.page-actions button', 'Добавить столовую', 'loc.newCanteen'), L('.loc-head button', 'Изменить', 'loc.editLoc'), L('.loc-head button', 'Столовая', 'loc.newCanteen'), ...canteenRows()] },
      { key: 'loc.newLoc', title: 'Новая локация · шторка', sheet: true, path: '/admin/locations?add=location', setup: admin(), links: [L('.modal button', 'Отмена', 'close'), L('.modal button', 'Добавить локацию', 'close')] },
      { key: 'loc.editLoc', title: 'Изменить локацию · шторка', sheet: true, path: '/admin/locations?edit=prorva', setup: admin(), links: [L('.modal button', 'Отмена', 'close'), L('.modal button', 'Сохранить', 'close')] },
      { key: 'loc.card', title: 'Карточка столовой', path: '/admin/canteens/1', setup: admin(), links: canteenCard },
      { key: 'loc.pcOff', title: 'Карточка столовой · мини-ПК офлайн', path: '/admin/canteens/12', setup: admin(), links: canteenCard },
      { key: 'loc.termOff', title: 'Карточка столовой · терминал офлайн', path: '/admin/canteens/4', setup: admin(), links: canteenCard },
      { key: 'loc.inactive', title: 'Карточка столовой · не работает', path: '/admin/canteens/30', setup: admin(), links: canteenCard },
      { key: 'loc.journal', title: 'Журнал столовой', path: '/admin/canteens/1/journal', setup: admin(), links: [...canteenCard, L('tbody tr', null, 'journal.record')] },
      { key: 'loc.newCanteen', title: 'Новая столовая', path: '/admin/canteens/new?location=prorva', setup: admin(), links: [...adminNav(), ...back, L('.page-foot button', 'Отмена', 'back'), L('.page-foot button', 'Добавить столовую', 'loc.card')] },
      { key: 'loc.edit', title: 'Изменение столовой', path: '/admin/canteens/1/edit', setup: admin(), links: [...adminNav(), ...back, L('.page-foot button', 'Отмена', 'back'), L('.page-foot button', 'Сохранить', 'loc.card')] },
      { key: 'loc.overlap', title: 'Изменение столовой · пересечение времени', path: '/admin/canteens/1/edit?demo=overlap', setup: admin(), links: [...adminNav(), ...back, L('.page-foot button', 'Отмена', 'back'), L('.page-foot button', 'Сохранить', 'loc.overlap')] },
    ],
  },
  {
    id: 'A-DEV', group: 'Админка', title: 'Оборудование', device: 'admin', screens: [
      { key: 'dev.main', title: 'Оборудование', path: '/admin/devices', setup: admin(), links: [...adminNav(), L('.page-actions button', 'Подключить устройство', 'dev.add'), ...devTools] },
      { key: 'dev.pc', title: 'Оборудование · фильтр «Мини-ПК»', path: '/admin/devices?type=pc', setup: admin(), links: [...adminNav(), L('.page-actions button', 'Подключить устройство', 'dev.add'), ...devTools] },
      { key: 'dev.term', title: 'Оборудование · фильтр «Терминалы»', path: '/admin/devices?type=terminal', setup: admin(), links: [...adminNav(), L('.page-actions button', 'Подключить устройство', 'dev.add'), ...devTools] },
      { key: 'dev.add', title: 'Подключить устройство · шторка', sheet: true, path: '/admin/devices?add=1', setup: admin(), links: [L('.modal-actions button', 'Отмена', 'close'), L('.modal-actions button', 'Подключить', 'dev.addDup'), L('.modal .seg button', null, '#select')] },
      { key: 'dev.addDup', title: 'Подключить устройство · серийный номер занят · шторка', sheet: true, path: '/admin/devices?add=1&demo=dup', setup: admin(), links: [L('.modal-actions button', 'Отмена', 'close'), L('.modal-actions button', 'Подключить', 'close'), L('.modal .seg button', null, '#select')] },
      { key: 'dev.device', title: 'Устройство · шторка', sheet: true, path: '/admin/devices?open=pc-1', setup: admin(), links: [L('.modal-head button', 'Закрыть', 'close'), L('.modal-actions button', 'Отвязать', 'close'), L('.modal > button', 'Открыть карточку столовой', 'loc.card')] },
      { key: 'dev.replace', title: 'Устройство · замена мини-ПК · шторка', sheet: true, path: '/admin/devices?open=pc-new-1&target=5', setup: admin(), links: [L('.modal-head button', 'Закрыть', 'close'), L('.modal-actions button', 'Привязать', 'close')] },
    ],
  },
  {
    id: 'A-MON', group: 'Админка', title: 'Мониторинг', device: 'admin', screens: [
      { key: 'mon.main', title: 'Мониторинг столовых', path: '/admin/monitor', setup: admin(), links: [...adminNav(), L('.seg button', 'Все', 'mon.main'), L('.seg button', 'Требуют внимания', 'mon.att'), L('.page-actions button', 'Обновить', 'mon.stale'), ...canteenRows()] },
      { key: 'mon.att', title: 'Мониторинг · требуют внимания', path: '/admin/monitor?filter=att', setup: admin(), links: [...adminNav(), L('.seg button', 'Все', 'mon.main'), L('.seg button', 'Требуют внимания', 'mon.att'), L('.page-actions button', 'Обновить', 'mon.stale'), ...canteenRows()] },
      { key: 'mon.stale', title: 'Мониторинг · данные устарели', path: '/admin/monitor', setup: admin(() => S.setFault('stale', true)), links: [...adminNav(), L('.note button', 'Повторить', 'mon.main'), L('.page-actions button', 'Обновить', 'mon.main'), L('.seg button', 'Все', 'mon.main'), L('.seg button', 'Требуют внимания', 'mon.att'), ...canteenRows()] },
    ],
  },
  {
    id: 'A-REP', group: 'Админка', title: 'Отчёты', device: 'admin', screens: [
      { key: 'rep.main', title: 'Отчёт по выдачам', path: '/admin/reports', setup: admin(), links: [...adminNav(), L('.page-actions button', 'Выгрузить в Excel', '#download'), L('tbody tr', null, 'journal.record')] },
      { key: 'rep.empty', title: 'Отчёт · нет выдач по фильтру', path: '/admin/reports?demo=empty', setup: admin(), links: [...adminNav(), L('.page-actions button', 'Выгрузить в Excel', '#download'), L('.filters button', 'Сбросить', 'rep.main')] },
    ],
  },
  {
    id: 'A-SET', group: 'Админка', title: 'Настройки', device: 'admin', screens: [
      { key: 'set.main', title: 'Общие настройки', path: '/admin/settings', setup: admin(), links: [...adminNav(), L('.form-foot button', 'Сохранить', 'set.saved')] },
      { key: 'set.overlap', title: 'Общие настройки · пересечение времени', path: '/admin/settings?demo=overlap', setup: admin(), links: [...adminNav(), L('.form-foot button', 'Отменить изменения', 'set.main'), L('.form-foot button', 'Сохранить', 'set.overlap')] },
      { key: 'set.saved', title: 'Общие настройки · сохранено', path: '/admin/settings', setup: admin(() => S.set((s) => ({ settings: { ...s.settings, savedNote: true } }))), links: [...adminNav(), L('.form-foot button', 'Сохранить', 'set.saved')] },
    ],
  },
  {
    id: 'A-SYS', group: 'Админка', title: 'Роли и ошибки', device: 'admin', screens: [
      { key: 'sys.roles', title: 'Доступ по ролям', path: '/admin/roles', setup: admin(), links: [...adminNav().filter((l) => l.sel !== '.admin-nav a'), ...back] },
      { key: 'sys.session', title: 'Сессия завершена', path: '/admin/employees', setup: admin(() => S.setFault('session', true)), links: [...adminNav(), L('.empty button', 'Войти снова', 'alogin.main')] },
      {
        key: 'sys.forbidden', title: 'Нет доступа к разделу', path: '/admin/employees', setup: () => { fresh(); adm('customer'); }, // под ролью заказчика
        links: [L('.admin-head > a', null, 'mon.main'), L('.admin-user button', 'Роли', 'sys.roles'), L('.admin-user button', 'Выйти', 'alogin.main'), L('.admin-nav a', 'Мониторинг', 'mon.main'), L('.admin-nav a', 'Отчёты', 'rep.main'), L('.empty button', 'На главную', 'mon.main')],
      },
      { key: 'sys.notFound', title: 'Страница не найдена', path: '/admin/no-such-page', setup: admin(), links: [...adminNav(), L('.empty button', 'На главную', 'journal.main')] },
    ],
  },
];

export const SIZES = { tablet: [1280, 800], display: [1280, 800], admin: [1440, 900] };

// Плоский список с номерами и id
export const SCREENS = SECTIONS.flatMap((sec) => sec.screens.map((sc, i) => {
  const num = String(i + 1).padStart(2, '0');
  return { ...sc, num, id: `${sec.id}-${num}`, name: `${num} ${sc.title}`, section: sec.id, device: sec.device, path: sc.path ?? `/${sec.device}` };
}));
export const byKey = Object.fromEntries(SCREENS.map((s) => [s.key, s]));
export const byId = Object.fromEntries(SCREENS.map((s) => [s.id, s]));

// Точки входа: с них начинается прототип в Figma
export const STARTS = [
  ['tlogin.main', 'Планшет · вход'], ['serve.idle', 'Планшет · раздача'], ['wall.idle', 'Настенный дисплей'],
  ['alogin.main', 'Админка · вход'], ['journal.main', 'Админка · журнал'],
];
export const isAction = (to) => typeof to === 'string' && to.startsWith('#');
export const ACTION_LABEL = { '#download': 'скачивание файла', '#file': 'выбор файла', '#select': 'выбор в форме', '#action': 'действие на месте' };
