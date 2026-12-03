import { useLayoutEffect, useRef, useState } from 'react';
import { SECTIONS, SCREENS, STARTS, byKey, SIZES } from './registry.js';
import { ScreenHost } from './ScreenHost.jsx';
import { walkScreen } from './walk.js';
import * as S from '../store.js';

const toDataUrl = async (src) => {
  const blob = await (await fetch(src)).blob();
  return new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
};

// Выгрузка всех экранов в screens.json: для канвы и плагина Figma
export default function Export() {
  const [i, setI] = useState(-1);
  const [readyKey, setReadyKey] = useState(null);
  const [done, setDone] = useState(null);
  const acc = useRef({ screens: [], images: new Set(), svgs: new Set() });
  const keyToId = Object.fromEntries(SCREENS.map((s) => [s.key, s.id]));
  const screen = SCREENS[i];

  useLayoutEffect(() => { S.enterScreenMode(); setI(0); return () => S.exitScreenMode(); }, []);
  useLayoutEffect(() => { if (screen) { screen.setup(); setReadyKey(screen.key); } }, [screen]);

  const onReady = async (root) => {
    const { root: tree, images } = walkScreen(root, keyToId, acc.current.svgs);
    images.forEach((x) => acc.current.images.add(x));
    acc.current.screens.push({ id: screen.id, key: screen.key, num: screen.num, name: screen.name, title: screen.title, section: screen.section, device: screen.device, sheet: !!screen.sheet, w: Math.round(tree.w), h: Math.round(tree.h), root: tree });
    if (i + 1 < SCREENS.length) { setI(i + 1); return; }
    const images2 = {};
    for (const src of acc.current.images) images2[src.replace(location.origin, '').replace(/^\//, '')] = await toDataUrl(src);
    const svgs = {};
    for (const src of acc.current.svgs) svgs[src.replace(location.origin, '').replace(/^\//, '')] = await (await fetch(src)).text();
    const rel = (o) => JSON.parse(JSON.stringify(o, (k, v) => ((k === 'src' || k === 'ref') && typeof v === 'string' ? v.replace(location.origin, '').replace(/^\//, '') : v)));
    const data = {
      version: 1, generatedAt: new Date().toISOString(),
      sizes: SIZES,
      sections: SECTIONS.map((s) => ({ id: s.id, group: s.group, title: s.title, device: s.device, screens: SCREENS.filter((x) => x.section === s.id).map((x) => x.id) })),
      starts: STARTS.map(([k, name]) => ({ id: byKey[k].id, name })),
      screens: rel(acc.current.screens), images: images2, svgs,
    };
    const json = JSON.stringify(data);
    let saved = false;
    try { saved = (await fetch('/__export', { method: 'POST', body: json })).ok; } catch { /* статический сайт: только скачивание */ }
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    setDone({ url, saved, count: data.screens.length, size: Math.round(json.length / 1024) });
    window.__exportDone = { saved, count: data.screens.length, size: json.length };
  };

  return (
    <div className="export-page">
      <div className="export-status">
        {done ? (
          <>
            <b>Готово: {done.count} экранов, {done.size} КБ.</b>
            {done.saved && <span>Файл сохранён в проект: public/screens.json и figma-plugin/screens.json.</span>}
            <a className="btn primary" href={done.url} download="screens.json">Скачать screens.json</a>
            <a className="btn" href="#/canvas">Открыть канву</a>
          </>
        ) : <b>Выгружаю экраны: {Math.max(0, i + 1)} из {SCREENS.length}{screen ? ` · ${screen.id} ${screen.name}` : ''}</b>}
      </div>
      {screen && !done && readyKey === screen.key && (
        <div className="export-stage" style={{ width: SIZES[screen.device][0] }}>
          <ScreenHost key={screen.id} screen={screen} onReady={onReady} />
        </div>
      )}
    </div>
  );
}
