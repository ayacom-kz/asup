// Разбор отрисованного экрана в дерево слоёв для канвы и Figma.
// Координаты абсолютные от левого верхнего угла экрана. Имена слоёв — по смыслу блока.

const NAMES = {
  'tab-screen': 'Планшет', 'tab-head': 'Шапка', 'tab-clock': 'Часы', chip: 'Статус связи', banner: 'Баннер',
  serve: 'Раздача питания', 'serve-head': 'Заголовок карточки', 'serve-slot': 'Основное питание', 'serve-extras': 'Дополнительное питание',
  'serve-zone': 'Зона сканирования', idle: 'Ожидание', scan: 'Иконка сканирования', 'scan-result': 'Результат сканирования',
  'scan-info': 'Сведения о сотруднике', 'verdict-wrap': 'Решение', verdict: 'Вердикт', 'r-detail-text': 'Пояснение',
  drawer: 'Шторка · журнал смены', 'drawer-title': 'Заголовок шторки', 'j-list': 'Список записей', 'j-badges': 'Метки',
  manual: 'Ручная операция', 'manual-head': 'Заголовок', steps: 'Шаги', 'manual-body': 'Содержимое', 'manual-foot': 'Кнопки шага',
  'people-grid': 'Сотрудники', 'person-pick': 'Сотрудник', summary: 'Сводка', outcome: 'Итог операции',
  'tab-login': 'Вход', 'admin-login': 'Вход', 'login-card': 'Форма входа',
  admin: 'Админка', 'admin-wrap': 'Страница', 'admin-head': 'Шапка', 'admin-user': 'Пользователь', 'admin-nav': 'Меню', 'admin-main': 'Контент',
  'page-head': 'Заголовок страницы', 'page-actions': 'Действия', 'page-foot': 'Кнопки страницы', 'back-link': 'Назад',
  toolbar: 'Панель инструментов', filters: 'Фильтры', seg: 'Переключатель', search: 'Поиск',
  'table-wrap': 'Таблица', 'stats5': 'Показатели', stat: 'Показатель', 'meal-totals': 'Итоги по видам питания', stats3: 'Итоги',
  note: 'Уведомление', backdrop: 'Затемнение', modal: 'Модальное окно', 'modal-head': 'Заголовок окна', 'modal-actions': 'Кнопки окна',
  kv: 'Сведения', 'emp-grid': 'Карточка сотрудника', 'emp-card': 'Профиль', 'emp-main': 'Разделы карточки', 'emp-photo': 'Фото',
  form: 'Форма', 'form-grid': 'Поля', 'form-foot': 'Кнопки формы', 'form-panel': 'Блок формы', 'win-row': 'Время приёма',
  'detail-grid': 'Детали', tabs: 'Вкладки', 'loc-panel': 'Локация', 'loc-head': 'Заголовок локации', equip: 'Оборудование',
  'sec-head': 'Заголовок раздела', 'photo-upload': 'Загрузка фото', 'photo-pick': 'Фото', 'allow-groups': 'Допуски', 'allow-grid': 'Виды питания',
  'allow-tags': 'Допуски', empty: 'Пустое состояние', 'empty-icon': 'Иконка', 'blurred-wrap': 'Заглушка', 'center-page': 'Сообщение',
  wall: 'Настенный дисплей', 'wall-head': 'Шапка', 'wall-main': 'Статус', 'wall-icon': 'Иконка статуса', 'wall-foot': 'Подвал',
  who: 'Сотрудник', avatar: 'Аватар', 'res-badges': 'Метки', settings: 'Настройки', 'settings-main': 'Настройки', 'tbl-title': 'Заголовок таблицы',
  'radio-row': 'Вариант', check: 'Флажок', field: 'Поле', radios: 'Варианты', 'row-gap': 'Группа', kind: 'Тип события',
};

const rgba = (s) => {
  const m = s && s.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return [r / 255, g / 255, b / 255, a];
};
const px = (v) => parseFloat(v) || 0;
const norm = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
const short = (s, n = 40) => { const t = norm(s); return t.length > n ? `${t.slice(0, n)}…` : t; };

function nameOf(el) {
  const tag = el.tagName.toLowerCase();
  const text = short(el.getAttribute('aria-label') || el.textContent);
  if (tag === 'button' || el.classList.contains('btn')) return `Кнопка · ${text || 'иконка'}`;
  if (tag === 'a') return `Ссылка · ${text}`;
  if (el.classList.contains('badge')) return `Метка · ${text}`;
  if (el.classList.contains('field')) return `Поле · ${short(el.querySelector('span')?.textContent, 30)}`;
  if (tag === 'tr') return el.parentElement?.tagName === 'THEAD' ? 'Заголовки таблицы' : 'Строка';
  if (tag === 'td' || tag === 'th') return 'Ячейка';
  if (tag === 'table') return 'Таблица';
  if (tag === 'li') return 'Элемент списка';
  for (const c of el.classList) if (NAMES[c]) return NAMES[c];
  if (el.classList.contains('panel')) return 'Панель';
  return null;
}

function textStyle(cs) {
  const fs = px(cs.fontSize);
  return {
    fs, fw: Number(cs.fontWeight) || 400, col: rgba(cs.color),
    lh: cs.lineHeight === 'normal' ? Math.round(fs * 1.21 * 10) / 10 : px(cs.lineHeight),
    ls: cs.letterSpacing === 'normal' ? 0 : px(cs.letterSpacing),
    al: cs.textAlign === 'center' ? 'CENTER' : cs.textAlign === 'right' || cs.textAlign === 'end' ? 'RIGHT' : 'LEFT',
    u: cs.textDecorationLine.includes('underline') || undefined,
    mono: /mono|consolas/i.test(cs.fontFamily) || undefined,
  };
}

function textNodeItem(node, cs, origin) {
  const raw = node.textContent;
  const start = raw.search(/\S/);
  if (start < 0) return null;
  const end = raw.length - (raw.length - raw.trimEnd().length);
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const b = range.getBoundingClientRect();
  if (!b.width || !b.height) return null;
  const rects = [...range.getClientRects()];
  const lines = new Set(rects.map((r) => Math.round(r.top / 3))).size;
  const st = textStyle(cs);
  // Строка текста в CSS по высоте — область шрифта; в Figma — высота строки. Сдвигаем, чтобы буквы стояли на месте.
  const shift = (st.lh - (rects[0]?.height ?? b.height)) / 2;
  return { t: 'text', s: norm(raw), x: b.left - origin.x, y: b.top - origin.y - shift, w: b.width, h: lines * st.lh, ml: lines > 1 || undefined, ...st };
}

function boxStyle(cs) {
  const out = {};
  const bg = rgba(cs.backgroundColor);
  if (bg && bg[3] > 0) out.fill = bg;
  const sides = ['Top', 'Right', 'Bottom', 'Left'].map((s) => (cs[`border${s}Style`] !== 'none' ? px(cs[`border${s}Width`]) : 0));
  const sc = ['Top', 'Right', 'Bottom', 'Left'].map((s) => rgba(cs[`border${s}Color`]));
  const firstSide = sides.findIndex((w, i) => w > 0 && sc[i]?.[3] > 0);
  if (firstSide >= 0) out.st = { c: sc[firstSide], w: sides.map((w, i) => (sc[i]?.[3] > 0 ? w : 0)), d: cs.borderTopStyle === 'dashed' || cs.borderLeftStyle === 'dashed' || undefined };
  const rad = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(px);
  if (rad.some(Boolean)) out.rad = rad;
  if (cs.boxShadow && cs.boxShadow !== 'none') {
    const sh = [];
    for (const part of cs.boxShadow.split(/,(?![^(]*\))/)) {
      if (part.includes('inset')) continue;
      const c = rgba(part);
      const nums = part.replace(/rgba?\([^)]*\)/, '').trim().split(/\s+/).map(px);
      if (c && c[3] > 0) sh.push({ c, x: nums[0] || 0, y: nums[1] || 0, b: nums[2] || 0, s: nums[3] || 0 });
    }
    if (sh.length) out.sh = sh;
  }
  const op = parseFloat(cs.opacity);
  if (op < 1) out.op = op;
  return out;
}

export function walkScreen(root, keyToId, svgs) {
  const origin = root.getBoundingClientRect();
  const imgs = new Set();
  const visit = (el, depth) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || px(cs.opacity) === 0 && cs.opacity !== '') return [];
    const r = el.getBoundingClientRect();
    const tag = el.tagName.toLowerCase();
    const geo = { x: r.left - origin.x, y: r.top - origin.y, w: r.width, h: r.height };
    if (tag === 'script' || tag === 'style' || (!r.width && !r.height && !el.children.length)) return [];
    const hot = el.getAttribute('data-hot');
    const link = hot && (hot === 'back' || hot === 'close' ? hot : keyToId[hot]) || undefined;

    if (tag === 'svg') {
      const clone = el.cloneNode(true);
      clone.setAttribute('width', String(r.width));
      clone.setAttribute('height', String(r.height));
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const col = cs.color;
      const svg = clone.outerHTML.replace(/currentColor/g, col);
      return [{ t: 'svg', n: 'Иконка', ...geo, svg, link }];
    }
    if (tag === 'img') {
      const src = el.currentSrc || el.src;
      if (/\.svg(\?|$)/.test(src)) { svgs.add(src); return [{ t: 'svg', n: el.alt ? `Логотип` : 'Изображение', ...geo, ref: src, link }]; }
      imgs.add(src);
      return [{ t: 'image', n: el.alt ? `Фото · ${short(el.alt.replace(/^Фото: /, ''), 30)}` : 'Фото', ...geo, src, ...boxStyle(cs), link }];
    }
    if (tag === 'input' && (el.type === 'checkbox' || el.type === 'radio')) {
      const on = el.checked;
      const node = { t: 'frame', n: el.type === 'radio' ? 'Переключатель' : 'Флажок', ...geo, rad: el.type === 'radio' ? [99, 99, 99, 99] : [4, 4, 4, 4], fill: on ? [0, 0.498, 0.69, 1] : [1, 1, 1, 1], st: on ? undefined : { c: [0.54, 0.6, 0.7, 1], w: [1.5, 1.5, 1.5, 1.5] }, op: el.disabled ? 0.5 : undefined, c: [] };
      if (on) node.c.push(el.type === 'radio'
        ? { t: 'frame', n: 'Точка', x: geo.x + geo.w / 2 - 4, y: geo.y + geo.h / 2 - 4, w: 8, h: 8, rad: [4, 4, 4, 4], fill: [1, 1, 1, 1], c: [] }
        : { t: 'svg', n: 'Галочка', x: geo.x + 2, y: geo.y + 2, w: geo.w - 4, h: geo.h - 4, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${geo.w - 4}" height="${geo.h - 4}" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5l10 -10"/></svg>` });
      return [node];
    }
    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      const node = { t: 'frame', n: tag === 'select' ? 'Список' : 'Поле ввода', ...geo, ...boxStyle(cs), link, c: [] };
      const val = tag === 'select' ? el.options[el.selectedIndex]?.text ?? '' : el.type === 'password' ? '•'.repeat(el.value.length) : el.value;
      const shown = val || el.placeholder || '';
      if (shown) {
        const st = textStyle(cs);
        const fs = st.fs;
        node.c.push({ t: 'text', s: shown, x: geo.x + px(cs.paddingLeft) + px(cs.borderLeftWidth), y: geo.y + (tag === 'textarea' ? px(cs.paddingTop) : (geo.h - st.lh) / 2), w: geo.w - px(cs.paddingLeft) - 30, h: st.lh, ...st, col: val ? st.col : [0.54, 0.6, 0.7, 1], ml: tag === 'textarea' || undefined });
        void fs;
      }
      if (tag === 'select') node.c.push({ t: 'svg', n: 'Стрелка', x: geo.x + geo.w - 26, y: geo.y + geo.h / 2 - 7, w: 14, h: 14, svg: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#131c2e" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6l6 -6"/></svg>' });
      return [node];
    }

    const kids = [];
    for (const ch of el.childNodes) {
      if (ch.nodeType === 3) { const it = textNodeItem(ch, cs, origin); if (it) kids.push(it); }
      else if (ch.nodeType === 1) kids.push(...visit(ch, depth + 1));
    }
    const style = boxStyle(cs);
    const name = nameOf(el);
    const visual = style.fill || style.st || style.sh;
    const clip = (cs.overflow === 'hidden' || cs.overflowY === 'auto' || cs.overflowY === 'hidden') && kids.length > 0 || undefined;
    if (depth > 0 && !visual && !link && !name && !style.op) return kids;
    return [{ t: 'frame', n: name ?? 'Блок', ...geo, ...style, clip, link, c: kids }];
  };
  const [rootNode] = visit(root, 0);
  return { root: rootNode, images: imgs };
}
