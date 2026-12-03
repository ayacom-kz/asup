// Каталог состояний: каждое состояние → живой прототип в нужном виде.
// Пресет сбрасывает демо-данные, готовит состояние и открывает нужный экран.
import * as S from '../store.js';
import { seedId } from '../logic.js';
import { go } from '../router.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const admin = (role = 'admin') => S.adminLogin(role, 'demo');
const operator = (login = 'operator') => S.operatorLogin(login, 'demo');
const fresh = () => { S.resetAll(); };
// Результат, который не сбрасывается сам: для показа
const scanned = async (id, path = '/tablet') => { fresh(); operator(); S.setHold(true); S.recognize(id); go(path); await wait(1000); };

export const GROUPS = [
  {
    id: 'journal', device: 'admin', title: 'Админка · Журнал событий', items: [
      { file: 'Main', title: 'Записи и новое событие', run: () => { fresh(); admin(); go('/admin/journal'); } },
      { title: 'Нераспознанные лица', note: 'События терминалов без сотрудника', run: () => { fresh(); admin(); go('/admin/journal?filter=unknown'); } },
      { title: 'События терминалов', run: () => { fresh(); admin(); go('/admin/journal?filter=terminal'); } },
      { file: 'Receiving', title: 'Получение записи от столовой', note: 'Запись приходит с планшета через 2 секунды', run: async () => { fresh(); admin(); operator(); go('/admin/journal'); await wait(400); S.recognize('P10003'); } },
      { file: 'Details', title: 'Связь корректировки с исходной', run: () => { fresh(); admin(); go(`/admin/journal/${seedId(7)}`); } },
      { file: 'Empty', title: 'Пустой журнал', run: () => { fresh(); admin(); S.setCenterEmpty(true); go('/admin/journal'); } },
      { file: 'Error', title: 'Ошибка загрузки и повтор', run: () => { fresh(); admin(); S.setFault('load', true); go('/admin/journal'); } },
      { file: 'JournalConflict', title: 'Офлайн-конфликт', run: () => { fresh(); admin(); S.injectConflict(); go('/admin/journal/conflict'); } },
    ],
  },
  {
    id: 'emp', device: 'admin', title: 'Админка · Сотрудники', items: [
      { title: 'Список сотрудников', run: () => { fresh(); admin(); go('/admin/employees'); } },
      { title: 'Добавить сотрудника', note: 'ФИО, организация, допуски, фото', run: () => { fresh(); admin(); go('/admin/employees/new'); } },
      { file: 'Employee', title: 'Карточка', run: () => { fresh(); admin(); go('/admin/employees/P10001'); } },
      { title: 'Изменение карточки', run: () => { fresh(); admin(); go('/admin/employees/P10003/edit'); } },
      { file: 'EmployeeEdit', title: 'Ошибка: карта занята', run: () => { fresh(); admin(); go('/admin/employees/P10001/edit?card=0012458932'); } },
      { file: 'EmployeeNoConsent', title: 'Нет согласия на фото', run: () => { fresh(); admin(); go('/admin/employees/P10007'); } },
      { file: 'EmployeePhotoDelete', title: 'Удаление фото', run: () => { fresh(); admin(); go('/admin/employees/P10001?confirm=delete'); } },
    ],
  },
  {
    id: 'loc', device: 'admin', title: 'Админка · Локации и столовые', items: [
      { title: 'Список по локациям', run: () => { fresh(); admin(); go('/admin/locations'); } },
      { title: 'Новая локация', run: () => { fresh(); admin(); go('/admin/locations?add=location'); } },
      { title: 'Карточка столовой', note: 'Адрес, часовой пояс, статус, расписание, терминалы', run: () => { fresh(); admin(); go('/admin/canteens/1'); } },
      { title: 'Изменение расписания', run: () => { fresh(); admin(); go('/admin/canteens/1/edit'); } },
      { file: 'SettingsOverlap', title: 'Пересечение времени', run: () => { fresh(); admin(); go('/admin/canteens/1/edit?demo=overlap'); } },
      { title: 'Новая столовая в локации', run: () => { fresh(); admin(); go('/admin/canteens/new?location=kenbai'); } },
      { title: 'Столовая не работает', run: () => { fresh(); admin(); go('/admin/canteens/30'); } },
    ],
  },
  {
    id: 'dev', device: 'admin', title: 'Админка · Оборудование (техадмин)', items: [
      { title: 'Список устройств', run: () => { fresh(); admin('tech'); go('/admin/devices'); } },
      { title: 'Подключить устройство', run: () => { fresh(); admin('tech'); go('/admin/devices?add=1'); } },
      { title: 'Привязка мини-ПК к столовой', note: 'Резервный мини-ПК со склада', run: () => { fresh(); admin('tech'); go('/admin/devices?open=pc-new-1'); } },
      { title: 'Терминалы в карточке столовой', run: () => { fresh(); admin('tech'); go('/admin/canteens/4'); } },
    ],
  },
  {
    id: 'mon', device: 'admin', title: 'Админка · Мониторинг', items: [
      { file: 'Monitor', title: 'Список столовых', run: () => { fresh(); admin(); go('/admin/monitor'); } },
      { file: 'MonitorPcOffline', title: 'Нет связи с мини-ПК', run: () => { fresh(); admin(); go('/admin/canteens/12'); } },
      { file: 'MonitorTerminalOffline', title: 'Терминал офлайн', run: () => { fresh(); admin(); go('/admin/canteens/4'); } },
      { file: 'ErrorStale', title: 'Данные устарели', run: () => { fresh(); admin(); S.setFault('stale', true); go('/admin/monitor'); } },
    ],
  },
  {
    id: 'rep', device: 'admin', title: 'Админка · Отчёты и настройки', items: [
      { title: 'Отчёт по выдачам', note: 'Фильтры, итоги по видам питания, выгрузка', run: () => { fresh(); admin(); go('/admin/reports'); } },
      { title: 'Заказчик: отчёт', run: () => { fresh(); admin('customer'); go('/admin/reports'); } },
      { file: 'Settings', title: 'Общие настройки (техадмин)', run: () => { fresh(); admin('tech'); go('/admin/settings'); } },
      { title: 'Настройки: только просмотр', run: () => { fresh(); admin(); go('/admin/settings'); } },
    ],
  },
  {
    id: 'login', device: 'admin', title: 'Админка · Вход, роли, ошибки', items: [
      { file: 'Login', title: 'Вход', run: () => { fresh(); go('/admin/login'); } },
      { file: 'LoginError', title: 'Неверные данные', run: () => { fresh(); go('/admin/login?e=invalid'); } },
      { file: 'LoginDisabled', title: 'Доступ отключён', run: () => { fresh(); go('/admin/login?e=disabled'); } },
      { file: 'LoginOffline', title: 'Центр недоступен', run: () => { fresh(); S.setFault('centerDown', true); go('/admin/login?e=offline'); } },
      { file: 'Roles', title: 'Роли · предложение', run: () => { fresh(); admin(); go('/admin/roles'); } },
      { title: 'Заказчик: мониторинг', run: () => { fresh(); admin('customer'); go('/admin/monitor'); } },
      { file: 'ErrorSession', title: 'Сессия завершена', run: () => { fresh(); admin(); S.setFault('session', true); go('/admin/employees'); } },
      { file: 'ErrorForbidden', title: 'Нет доступа (заказчик → сотрудники)', run: () => { fresh(); admin('customer'); go('/admin/employees'); } },
      { file: 'ErrorNotFound', title: 'Не найдено', run: () => { fresh(); admin(); go('/admin/no-such-page'); } },
      { file: 'ErrorSave', title: 'Не сохранено', note: 'Нажмите «Сохранить» в форме', run: () => { fresh(); admin(); S.setFault('save', true); go('/admin/employees/P10001/edit'); } },
    ],
  },
  {
    id: 'tmain', device: 'tablet', title: 'Планшет · Раздача питания', items: [
      { file: 'TabPrototype', title: 'Кликабельный прототип со стендом', run: () => { fresh(); operator(); go('/stand'); } },
      { file: 'TabLogin', title: 'Вход оператора (центр недоступен)', run: () => { fresh(); S.setLink('off'); go('/tablet'); } },
      { file: 'TabWait', title: 'Ожидание сканирования', run: () => { fresh(); operator(); go('/tablet'); } },
      { file: 'TabRecognize', title: 'Распознавание', note: 'Статичное состояние: «Сбросить экран» в пульте', run: () => { fresh(); operator(); S.set({ scan: { phase: 'pending', employeeId: 'P10001' } }); go('/tablet'); } },
      { file: 'TabIssued', title: 'Разрешено: обед', run: () => scanned('P10001') },
      { file: 'TabRepeat', title: 'Отказано: обед уже получен', run: () => scanned('P10002') },
      { file: 'TabUnknown', title: 'Лицо не распознано', run: () => scanned(null) },
      { file: 'TabOutside', title: 'Вне основного приёма: выбор доппитания', run: async () => { fresh(); operator(); S.setTime('23:30'); S.setHold(true); S.recognize('P10006'); go('/tablet'); } },
      { file: 'TabExtra', title: 'Дополнительное питание: вода', run: async () => { await scanned('P10003'); S.pickExtra('water'); } },
      { title: 'Журнал смены', run: () => { fresh(); operator(); S.setJournalOpen(true); go('/tablet'); } },
      { file: 'TabRefusals', title: 'Журнал смены: отказы', run: () => { fresh(); operator(); S.set({ journalFilter: 'ref', journalOpen: true }); go('/tablet'); } },
    ],
  },
  {
    id: 'tnet', device: 'tablet', title: 'Планшет · Связь и офлайн', items: [
      { file: 'TabSim', title: 'Резерв SIM', run: () => { fresh(); operator(); S.setLink('sim'); go('/tablet'); } },
      { file: 'TabOfflineWait', title: 'Офлайн: ожидание', run: () => { fresh(); operator(); S.setLink('off'); go('/tablet'); } },
      { file: 'TabOfflineIssued', title: 'Офлайн: разрешено', run: () => { fresh(); operator(); S.setLink('off'); S.setHold(true); S.recognize('P10001'); go('/tablet'); } },
      { file: 'TabSending', title: 'Отправка после восстановления', note: 'Связь восстанавливается через 2 секунды', run: async () => { fresh(); operator(); S.setLink('off'); S.recognize('P10001'); go('/tablet'); await wait(2000); S.setLink('lan'); } },
      { file: 'TabSent', title: 'Отправлено', run: async () => { fresh(); operator(); S.setLink('off'); S.recognize('P10001'); go('/tablet'); await wait(1100); S.setLink('lan'); } },
    ],
  },
  {
    id: 'tman', device: 'tablet', title: 'Планшет · Ручная операция', items: [
      { file: 'TabManual1', title: '1 · Сотрудник', run: () => { fresh(); operator(); S.manualOpen(); go('/tablet'); } },
      { file: 'TabManual2', title: '2 · Основание', run: () => { fresh(); operator(); S.manualOpen(); S.manualPatch({ step: 2, employeeId: 'P10003', meal: 'lunch', basis: 'face' }); go('/tablet'); } },
      { file: 'TabManual3', title: '3 · Подтверждение', run: () => { fresh(); operator(); S.manualOpen(); S.manualPatch({ step: 3, employeeId: 'P10003', meal: 'lunch', basis: 'face', verified: true }); go('/tablet'); } },
      { file: 'TabManualDone', title: 'Выдано вручную', run: () => { fresh(); operator(); S.manualOpen(); S.manualPatch({ step: 3, employeeId: 'P10003', meal: 'lunch', basis: 'face', verified: true }); S.manualConfirm(); go('/tablet'); } },
      { file: 'TabManualLimit', title: 'Отказ по лимиту', run: () => { fresh(); operator(); S.manualOpen(); S.manualPatch({ step: 3, employeeId: 'P10002', meal: 'lunch', basis: 'face', verified: true }); S.manualConfirm(); go('/tablet'); } },
      { file: 'TabManualDenied', title: 'Нет права', run: () => { fresh(); operator('operator2'); S.manualOpen(); go('/tablet'); } },
    ],
  },
  {
    id: 'wall', device: 'display', title: 'Настенный дисплей для сотрудников', items: [
      { title: 'Ожидание', run: () => { fresh(); operator(); go('/display'); } },
      { title: 'Можно', run: () => scanned('P10001', '/display') },
      { title: 'Нельзя: обед уже получен', run: () => scanned('P10002', '/display') },
      { title: 'Лицо не распознано', run: () => scanned(null, '/display') },
      { title: 'Оператор выбирает питание', run: () => { fresh(); operator(); S.setTime('23:30'); S.setHold(true); S.recognize('P10006'); go('/display'); } },
      { title: 'Можно, без связи', run: () => { fresh(); operator(); S.setLink('off'); S.setHold(true); S.recognize('P10006'); go('/display'); } },
      { title: 'Турникет · лицо распознано', run: () => { fresh(); operator(); S.setHold(true); S.terminalEvent('P10003'); go('/display'); } },
    ],
  },
];
