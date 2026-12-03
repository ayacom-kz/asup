// Плагин строит экраны АСУП из screens.json (выгрузка прототипа) и проставляет переходы прототипа.
// Запуск: Plugins → Development → Import plugin from manifest… → выбрать manifest.json из этой папки.

figma.showUI(__html__, { width: 380, height: 300 });

var MARK = 'asup-screens';
var GAP = 160; // между экранами в ряду
var PAD = 120; // поля внутри раздела
var TITLE = 160; // место под заголовок раздела

function fontFor(w) {
  var style = w >= 650 ? 'Bold' : w >= 550 ? 'Semi Bold' : w >= 450 ? 'Medium' : 'Regular';
  return { family: 'Inter', style: style };
}
function solid(c) {
  return { type: 'SOLID', color: { r: c[0], g: c[1], b: c[2] }, opacity: c[3] == null ? 1 : c[3] };
}
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

figma.ui.onmessage = function (msg) {
  if (msg.type === 'close') { figma.closePlugin(); return; }
  if (msg.type === 'build') {
    build(msg.data).catch(function (e) {
      figma.ui.postMessage({ type: 'error', text: 'Ошибка: ' + (e && e.message ? e.message : String(e)) });
    });
  }
};

async function build(data) {
  await Promise.all(['Regular', 'Medium', 'Semi Bold', 'Bold'].map(function (s) { return figma.loadFontAsync({ family: 'Inter', style: s }); }));
  var mono = { family: 'Roboto Mono', style: 'Regular' };
  try { await figma.loadFontAsync(mono); } catch (e) { mono = null; }

  var page = figma.currentPage;
  // Повторный запуск заменяет экраны, построенные плагином раньше
  page.children.filter(function (n) { return n.getPluginData(MARK) === '1'; }).forEach(function (n) { n.remove(); });

  var hashes = {};
  Object.keys(data.images).forEach(function (k) {
    hashes[k] = figma.createImage(figma.base64Decode(data.images[k].split(',')[1])).hash;
  });

  var byId = {};
  data.screens.forEach(function (s) { byId[s.id] = s; });
  var frames = {};
  var hot = [];
  var total = data.screens.length;
  var done = 0;
  var y = 0;

  for (var si = 0; si < data.sections.length; si++) {
    var sec = data.sections[si];
    var section = figma.createSection();
    section.name = sec.group + ' · ' + sec.title + ' (' + sec.id + ')';
    section.setPluginData(MARK, '1');
    var x = PAD;
    var maxH = 0;
    for (var k = 0; k < sec.screens.length; k++) {
      var sc = byId[sec.screens[k]];
      var frame = makeNode(sc.root, { x: 0, y: 0 }, sc.id, hot, hashes, data.svgs, mono);
      frame.name = sc.name;
      frame.setPluginData('screenId', sc.id);
      frame.setPluginData('screenKey', sc.key);
      section.appendChild(frame);
      frame.x = x;
      frame.y = TITLE;
      x += sc.w + GAP;
      maxH = Math.max(maxH, sc.h);
      frames[sc.id] = frame;
      done += 1;
      figma.ui.postMessage({ type: 'progress', done: done, total: total, text: 'Экран ' + done + ' из ' + total + ': ' + sc.id + ' ' + sc.name });
      await tick();
    }
    section.resizeWithoutConstraints(x - GAP + PAD, TITLE + maxH + PAD);
    section.x = 0;
    section.y = y;
    y += section.height + 400;
  }

  // Переходы: обычный экран — Navigate, шторка — Open overlay (из шторки в шторку — Swap), «назад» — Back, «закрыть» — Close
  var sheet = {};
  data.screens.forEach(function (s) { if (s.sheet) sheet[s.id] = true; });
  var linked = 0;
  for (var i = 0; i < hot.length; i++) {
    var h = hot[i];
    var action = null;
    if (h.link === 'back') action = { type: 'BACK' };
    else if (h.link === 'close') action = sheet[h.from] ? { type: 'CLOSE' } : { type: 'BACK' };
    else if (frames[h.link]) {
      var nav = sheet[h.link] ? (sheet[h.from] ? 'SWAP' : 'OVERLAY') : 'NAVIGATE';
      action = { type: 'NODE', destinationId: frames[h.link].id, navigation: nav, transition: null, preserveScrollPosition: false };
    }
    if (!action) continue;
    var reactions = [{ trigger: { type: 'ON_CLICK' }, actions: [action] }];
    if (h.node.setReactionsAsync) await h.node.setReactionsAsync(reactions);
    else h.node.reactions = reactions;
    linked += 1;
  }

  // Точки входа прототипа + экраны-состояния, на которые нельзя попасть кликом (системные события)
  var reach = {};
  var queue = data.starts.map(function (s) { return s.id; });
  queue.forEach(function (id) { reach[id] = true; });
  while (queue.length) {
    var cur = queue.shift();
    hot.forEach(function (hh) { if (hh.from === cur && byId[hh.link] && !reach[hh.link]) { reach[hh.link] = true; queue.push(hh.link); } });
  }
  var flows = data.starts.map(function (s) { return { nodeId: frames[s.id].id, name: s.name }; });
  data.screens.forEach(function (s) { if (!reach[s.id]) flows.push({ nodeId: frames[s.id].id, name: 'Состояние · ' + s.id + ' ' + s.name }); });
  page.flowStartingPoints = flows;

  figma.viewport.scrollAndZoomIntoView(page.children.filter(function (n) { return n.getPluginData(MARK) === '1'; }));
  figma.ui.postMessage({ type: 'done', text: 'Готово. Экранов: ' + total + ', разделов: ' + data.sections.length + ', переходов: ' + linked + ', точек входа: ' + flows.length + '. Запуск прототипа: кнопка Present (▶).' });
}

// Слой из узла выгрузки. Координаты в выгрузке абсолютные от угла экрана, в Figma — от родителя.
function makeNode(n, parentAbs, screenId, hot, hashes, svgs, mono) {
  var node;
  var w = Math.max(n.w, 0.01);
  var h = Math.max(n.h, 0.01);
  if (n.t === 'text') {
    node = figma.createText();
    node.fontName = n.mono && mono ? mono : fontFor(n.fw);
    node.characters = n.s;
    node.fontSize = n.fs;
    node.fills = [solid(n.col || [0, 0, 0, 1])];
    node.lineHeight = { value: n.lh, unit: 'PIXELS' };
    if (n.ls) node.letterSpacing = { value: n.ls, unit: 'PIXELS' };
    node.textAlignHorizontal = n.al || 'LEFT';
    if (n.u) node.textDecoration = 'UNDERLINE';
    if (n.ml) { node.textAutoResize = 'HEIGHT'; node.resize(n.w + 1, node.height); }
    else node.textAutoResize = 'WIDTH_AND_HEIGHT';
    node.name = n.s.length > 40 ? n.s.slice(0, 40) + '…' : n.s;
  } else if (n.t === 'svg') {
    var markup = n.svg || svgs[n.ref];
    node = figma.createNodeFromSvg(markup);
    node.resize(w, h);
    node.name = n.n || 'Иконка';
  } else {
    node = figma.createFrame();
    node.name = n.n || 'Блок';
    node.resize(w, h);
    node.clipsContent = !!n.clip || n.t === 'image';
    var fills = [];
    if (n.fill) fills.push(solid(n.fill));
    if (n.t === 'image' && hashes[n.src]) fills = [{ type: 'IMAGE', imageHash: hashes[n.src], scaleMode: 'FILL' }];
    node.fills = fills;
    if (n.st) {
      node.strokes = [solid(n.st.c)];
      node.strokeAlign = 'INSIDE';
      var sw = n.st.w;
      if (sw[0] === sw[1] && sw[1] === sw[2] && sw[2] === sw[3]) node.strokeWeight = sw[0];
      else { node.strokeTopWeight = sw[0]; node.strokeRightWeight = sw[1]; node.strokeBottomWeight = sw[2]; node.strokeLeftWeight = sw[3]; }
      if (n.st.d) node.dashPattern = [5, 4];
    }
    if (n.rad) {
      node.topLeftRadius = Math.min(n.rad[0], w / 2, h / 2);
      node.topRightRadius = Math.min(n.rad[1], w / 2, h / 2);
      node.bottomRightRadius = Math.min(n.rad[2], w / 2, h / 2);
      node.bottomLeftRadius = Math.min(n.rad[3], w / 2, h / 2);
    }
    if (n.sh) {
      node.effects = n.sh.map(function (s) {
        return { type: 'DROP_SHADOW', color: { r: s.c[0], g: s.c[1], b: s.c[2], a: s.c[3] }, offset: { x: s.x, y: s.y }, radius: s.b, spread: s.s, visible: true, blendMode: 'NORMAL' };
      });
    }
    (n.c || []).forEach(function (ch) { node.appendChild(makeNode(ch, n, screenId, hot, hashes, svgs, mono)); });
  }
  if (n.op != null) node.opacity = n.op;
  node.x = n.x - parentAbs.x;
  node.y = n.y - parentAbs.y;
  if (n.link) hot.push({ node: node, link: n.link, from: screenId });
  return node;
}
