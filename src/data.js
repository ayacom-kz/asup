// Тестовые данные прототипа. Персональные данные вымышленные.
export const DEMO_DATE = '2026-10-13';
export const DEMO_TIMES = ['07:40', '13:10', '19:20', '23:30'];
export const RESULT_MS = 8000;

// Основное питание определяется автоматически по расписанию столовой
export const MAIN_MEALS = [
  { id: 'breakfast', label: 'Завтрак' },
  { id: 'lunch', label: 'Обед' },
  { id: 'dinner', label: 'Ужин' },
];
// Дополнительное питание выбирает оператор. Состав уточняется с заказчиком
export const EXTRAS = [
  { id: 'night', label: 'Ночное питание' },
  { id: 'water', label: 'Вода' },
  { id: 'dry', label: 'Сухой паёк' },
];
export const MEALS = [...MAIN_MEALS, ...EXTRAS];
export const mealLabel = (id) => MEALS.find((m) => m.id === id)?.label ?? '—';

export const DEFAULT_SCHEDULE = {
  breakfast: { start: '06:00', end: '09:00' },
  lunch: { start: '12:00', end: '15:00' },
  dinner: { start: '18:00', end: '21:00' },
};
export const SYSTEM_SETTINGS = {
  schedule: DEFAULT_SCHEDULE,
  extras: { night: true, water: true, dry: true },
  dryReplacesLunch: true,
};
export const TIMEZONES = ['UTC+05:00', 'UTC+06:00'];

export const ORGANIZATIONS = ['АО «Эмбамунайгаз»', 'ТОО «КазТрансСервис»', 'ТОО «БурСервис Восток»', 'ТОО «НефтеСпецСтрой»'];

const portrait = (id) => `./assets/portraits/${id}.jpg`;
const dist = (v, s3 = 'error') => [
  { pointId: 1, terminal: 'Т1', status: 'applied', version: v },
  { pointId: 1, terminal: 'Т2', status: 'applied', version: v },
  { pointId: 2, terminal: 'Т1', status: 'pending', version: v - 1 },
  { pointId: 3, terminal: 'Т1', status: s3, version: v - 1 },
];

export const PEOPLE = [
  { id: 'P10001', short: 'Арман Алиев', name: 'Алиев Арман Бауржанович', org: ORGANIZATIONS[0], department: 'ЦДНГ-1 · Добыча нефти', card: '0012458931' },
  { id: 'P10002', short: 'Виктор Сергеев', name: 'Сергеев Виктор Николаевич', org: ORGANIZATIONS[0], department: 'Служба главного механика', card: '0012458932' },
  { id: 'P10003', short: 'Данияр Жумабеков', name: 'Жумабеков Данияр Касымович', org: ORGANIZATIONS[1], department: 'Транспортный цех', card: '0012458933' },
  { id: 'P10004', short: 'Елена Кузнецова', name: 'Кузнецова Елена Павловна', org: ORGANIZATIONS[2], department: 'Буровая бригада №4', card: '0012458934' },
  { id: 'P10005', short: 'Бахтияр Нурланов', name: 'Нурланов Бахтияр Серикович', org: ORGANIZATIONS[3], department: 'Строительно-монтажный участок', card: '0012458935' },
  { id: 'P10006', short: 'Андрей Иванов', name: 'Иванов Андрей Михайлович', org: ORGANIZATIONS[0], department: 'Энергослужба', card: '0012458936' },
].map((p, i) => ({
  ...p,
  uuid: `5e1f0c2a-0000-4000-9000-00000000000${i + 1}`,
  photo: portrait(p.id),
  photoVersion: 2,
  consent: true,
  status: 'active',
  allowed: MEALS.map((m) => m.id),
  distribution: dist(2, i === 0 ? 'error' : 'applied'),
})).concat([{
  // Новый сотрудник без согласия на фото (макет EmployeeNoConsent)
  id: 'P10007', short: 'Сауле Омарова', name: 'Омарова Сауле Ериковна', org: ORGANIZATIONS[1], department: 'Хозяйственная служба', card: '',
  uuid: '5e1f0c2a-0000-4000-9000-000000000007', photo: null, photoVersion: 0, consent: false, status: 'active',
  allowed: ['breakfast', 'lunch', 'dinner'], distribution: [],
}]);

// ---------- Локации и столовые ----------
export const LOCATIONS = [
  { id: 'prorva', name: 'Прорва', region: 'Жылыойский район, Атырауская область' },
  { id: 'kenbai', name: 'Кенбай', region: 'Жылыойский район, Атырауская область' },
  { id: 'dossor', name: 'Доссор', region: 'Макатский район, Атырауская область' },
  { id: 'makat', name: 'Макат', region: 'Макатский район, Атырауская область' },
  { id: 'kulsary', name: 'Кульсары', region: 'Жылыойский район, Атырауская область' },
  { id: 'center', name: 'Центральный узел', region: 'г. Атырау' },
];

export const CANTEENS = Array.from({ length: 32 }, (_, i) => {
  const id = i + 1;
  const loc = LOCATIONS[i % 6];
  return {
    id, name: `Столовая №${id}`, locationId: loc.id,
    address: loc.id === 'center' ? `г. Атырау, ул. Валиханова, ${10 + i}` : `вахтовый посёлок ${loc.name}, корпус ${Math.floor(i / 6) + 1}`,
    tz: 'UTC+05:00',
    status: id === 30 ? 'inactive' : 'active',
    schedule: structuredClone(id === 2 ? { ...DEFAULT_SCHEDULE, lunch: { start: '11:30', end: '14:30' } } : DEFAULT_SCHEDULE),
    extras: { night: true, water: true, dry: id !== 6 },
  };
});
export const STATUS_LABEL = { active: ['Работает', 'green'], inactive: ['Не работает', 'grey'] };

// ---------- Оборудование ----------
// У каждой работающей столовой — мини-ПК и два терминала Face ID. Мини-ПК не обязателен: столовую можно завести заранее.
const pad = (n, l = 4) => String(n).padStart(l, '0');
export const DEVICES = CANTEENS.flatMap((c) => {
  if (c.id === 30) return [];
  const pcOff = c.id === 12;
  const contact = pcOff ? '12:41' : `13:${pad(5 + (c.id % 5), 2)}`;
  return [
    { id: `pc-${c.id}`, type: 'pc', name: `Мини-ПК · ${c.name}`, model: 'Intel NUC 13 Pro', serial: `MPC-24-${pad(c.id)}`, ip: `10.20.${c.id}.10`, canteenId: c.id, status: pcOff ? 'offline' : 'online', lastSeen: contact, queue: pcOff ? 14 : c.id === 23 ? 6 : 0, connectedAt: '2026-09-01' },
    { id: `t-${c.id}-1`, type: 'terminal', name: 'Терминал Т1', model: 'Hikvision DS-K1T343', serial: `FT-24-${pad(c.id * 2 - 1)}`, ip: `10.20.${c.id}.21`, canteenId: c.id, status: pcOff || c.id === 4 ? 'offline' : 'online', lastSeen: c.id === 4 ? '12:58' : pcOff ? '12:39' : '13:06', connectedAt: '2026-09-01' },
    { id: `t-${c.id}-2`, type: 'terminal', name: 'Терминал Т2', model: 'Hikvision DS-K1T343', serial: `FT-24-${pad(c.id * 2)}`, ip: `10.20.${c.id}.22`, canteenId: c.id, status: pcOff ? 'offline' : 'online', lastSeen: pcOff ? '12:22' : '13:02', connectedAt: '2026-09-01' },
  ];
}).concat([
  // На складе: ещё не привязаны
  { id: 'pc-new-1', type: 'pc', name: 'Мини-ПК · резерв', model: 'Intel NUC 13 Pro', serial: 'MPC-24-0041', ip: '', canteenId: null, status: 'offline', lastSeen: '', queue: 0, connectedAt: '2026-10-10' },
  { id: 't-new-1', type: 'terminal', name: 'Терминал · резерв', model: 'Hikvision DS-K1T343', serial: 'FT-24-0081', ip: '', canteenId: null, status: 'offline', lastSeen: '', connectedAt: '2026-10-10' },
]);
export const DEVICE_TYPE = { pc: 'Мини-ПК', terminal: 'Терминал Face ID' };
export const DEVICE_MODELS = { pc: ['Intel NUC 13 Pro', 'Lenovo ThinkCentre M70q'], terminal: ['Hikvision DS-K1T343', 'ZKTeco SpeedFace V5L'] };

// ---------- Учётные записи демо. Пароль у всех: demo ----------
export const ADMIN_USERS = [
  { login: 'admin', role: 'admin', name: 'Демо-администратор' },
  { login: 'tech', role: 'tech', name: 'Демо-техадмин' },
  { login: 'customer', role: 'customer', name: 'Представитель заказчика' },
  { login: 'blocked', role: 'admin', name: 'Отключённая учётка', disabled: true },
];
export const OPERATORS = [
  { login: 'operator', name: 'Демо-оператор', manual: true },
  { login: 'operator2', name: 'Оператор без права ручной выдачи', manual: false },
];
export const ROLE_LABEL = { admin: 'Администратор', tech: 'Техадмин', customer: 'Заказчик' };
export const ROLES = Object.keys(ROLE_LABEL);

// Матрица прав — предложение на согласование
export const RIGHTS = [
  { id: 'journal', label: 'Журнал событий', admin: 'Просмотр', tech: 'Просмотр', customer: 'Нет' },
  { id: 'correction', label: 'Корректировка записи', admin: 'Создание', tech: 'Нет', customer: 'Нет' },
  { id: 'employees', label: 'Сотрудники и допуски', admin: 'Полный', tech: 'Нет', customer: 'Нет' },
  { id: 'photo', label: 'Фото для Face ID', admin: 'Полный', tech: 'Нет', customer: 'Нет' },
  { id: 'locations', label: 'Локации, столовые, расписание', admin: 'Полный', tech: 'Полный', customer: 'Нет' },
  { id: 'devices', label: 'Подключение оборудования', admin: 'Просмотр', tech: 'Полный', customer: 'Нет' },
  { id: 'settings', label: 'Общие настройки', admin: 'Просмотр', tech: 'Полный', customer: 'Нет' },
  { id: 'monitor', label: 'Мониторинг', admin: 'Просмотр', tech: 'Просмотр', customer: 'Просмотр' },
  { id: 'reports', label: 'Статистика и выгрузка отчётов', admin: 'Полный', tech: 'Нет', customer: 'Полный' },
];
export const can = (role, right, level = 'any') => {
  const v = RIGHTS.find((r) => r.id === right)?.[role];
  if (!v || v === 'Нет') return false;
  if (level === 'edit') return v === 'Полный' || v === 'Создание';
  return true;
};

export const dateLabel = (d) => d.split('-').reverse().join('.');
