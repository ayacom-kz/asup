import { IconCheck, IconX, IconScan, IconQuestionMark, IconWifiOff, IconToolsKitchen2 } from '@tabler/icons-react';
import { mealLabel, RESULT_MS } from '../data.js';
import * as S from '../store.js';
import { Logo, useCountdown } from '../ui.jsx';

// Настенный дисплей у зоны раздачи: показывает сотруднику только результат — можно или нельзя.
// Без меню и кнопок, читается с 2–3 метров. Имя — с инициалом фамилии, без фото (персональные данные).
const shortName = (p) => { const [first, last] = p.short.split(' '); return `${first} ${last?.[0] ?? ''}.`; };

const SHORT_REASON = {
  'Лимит питания уже использован': (m) => `${mealLabel(m)} уже получен сегодня`,
  'Рацион недоступен': () => 'Этот вид питания вам недоступен',
  'Доступ заблокирован': () => 'Доступ заблокирован',
};

export function Display() {
  const s = S.useStore();
  const sc = s.scan;
  const left = useCountdown(sc?.phase === 'done' ? sc.at : null, RESULT_MS);
  const main = S.mainMealNow(s);
  const p = sc?.employeeId ? S.person(s, sc.employeeId) : null;
  const res = sc?.extra ?? sc?.main ?? null;

  let tone = 'idle', icon = <IconScan size={150} stroke={1.2} />, title, sub, hint;
  if (!sc) {
    title = 'Посмотрите в камеру';
    sub = main ? `${main.label} · ${main.start}–${main.end}` : 'Основной приём не идёт';
  } else if (sc.phase === 'pending') {
    tone = 'pending'; title = 'Проверяем…'; sub = 'Не отходите от терминала';
  } else if (sc.pass) {
    tone = 'ok'; icon = <IconCheck size={170} stroke={2.2} />; title = 'Лицо распознано'; sub = p ? shortName(p) : ''; hint = 'Тестовое событие терминала';
  } else if (sc.unknown) {
    tone = 'unknown'; icon = <IconQuestionMark size={170} stroke={2} />; title = 'Лицо не распознано'; sub = 'Обратитесь к оператору';
  } else if (!res) {
    tone = 'pending'; icon = <IconToolsKitchen2 size={150} stroke={1.4} />; title = shortName(p); sub = 'Оператор выбирает питание';
  } else if (res.ok) {
    tone = 'ok'; icon = <IconCheck size={170} stroke={2.2} />; title = 'Можно'; sub = shortName(p); hint = `${mealLabel(res.meal)} · приятного аппетита`;
  } else {
    tone = 'no'; icon = <IconX size={170} stroke={2.2} />; title = 'Нельзя'; sub = shortName(p);
    hint = SHORT_REASON[res.reason]?.(res.meal) ?? res.reason;
  }

  return (
    <div className={`wall tone-${tone}`} aria-live="assertive">
      <header className="wall-head">
        <Logo height={38} />
        <span className="wall-where">{S.pointName(S.HERE)} · раздача питания</span>
        <span className="wall-time">{s.time}</span>
      </header>
      <main className="wall-main">
        <div className={`wall-icon ${sc?.phase === 'pending' ? 'spin' : ''}`}>{icon}</div>
        <h1>{title}</h1>
        {sub && <p className="wall-sub">{sub}</p>}
        {hint && <p className="wall-hint">{hint}</p>}
      </main>
      <footer className="wall-foot">
        {s.link === 'off' ? <span><IconWifiOff size={18} /> Работа без связи с центром — запись сохраняется на точке</span> : <span />}
        {sc?.phase === 'done' && !s.hold && <span>{left} с</span>}
      </footer>
    </div>
  );
}
