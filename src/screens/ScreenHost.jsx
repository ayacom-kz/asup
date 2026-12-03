import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScreenView } from '../App.jsx';
import { SIZES } from './registry.js';

export const norm = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

// Проставить data-hot на элементы экрана по карте переходов. Первый подходящий переход побеждает.
export function applyHots(root, screen) {
  root.querySelectorAll('[data-hot]').forEach((el) => { el.removeAttribute('data-hot'); el.removeAttribute('data-hot-i'); });
  const found = screen.links.map(() => 0);
  screen.links.forEach((l, i) => {
    root.querySelectorAll(l.sel).forEach((el) => {
      const t = norm(el.textContent);
      if (l.text != null && (l.text.startsWith('~') ? !t.includes(l.text.slice(1)) : t !== l.text)) return;
      found[i] += 1;
      if (el.disabled || el.hasAttribute('data-hot')) return;
      el.setAttribute('data-hot', l.to);
      el.setAttribute('data-hot-i', String(i));
    });
  });
  return found;
}

// Активные элементы, у которых нет перехода (ни у них, ни у родителя)
export function uncovered(root) {
  const scope = root.querySelector('.backdrop .modal') ?? root;
  const list = [...scope.querySelectorAll('button, a[href], tbody tr')].filter((el) => {
    if (el.disabled || el.closest('[data-hot]')) return false;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    if (el.tagName === 'TR' && getComputedStyle(el).cursor !== 'pointer') return false;
    return true;
  });
  return list.map((el) => norm(el.getAttribute('aria-label') || el.textContent).slice(0, 50) || el.tagName.toLowerCase());
}

// Экран в настоящем размере. Состояние готовит setup экрана; onReady вызывается, когда разметка и картинки готовы.
export function ScreenHost({ screen, live = false, showHot = false, onNavigate, onReady }) {
  const box = useRef(null);
  const [w, h] = SIZES[screen.device];
  const [flash, setFlash] = useState(false);

  useLayoutEffect(() => {
    const root = box.current;
    let raf = 0;
    const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => applyHots(root, screen)); };
    applyHots(root, screen);
    const mo = new MutationObserver(run);
    mo.observe(root, { childList: true, subtree: true, characterData: true });
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, [screen]);

  useEffect(() => {
    if (!onReady) return;
    let cancelled = false;
    (async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const imgs = [...box.current.querySelectorAll('img')];
      await Promise.all(imgs.map((im) => (im.complete ? null : new Promise((r) => { im.onload = r; im.onerror = r; }))));
      await new Promise((r) => setTimeout(r, 60));
      if (!cancelled) { applyHots(box.current, screen); onReady(box.current); }
    })();
    return () => { cancelled = true; };
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  const onClick = (e) => {
    if (!live) return;
    e.preventDefault();
    e.stopPropagation();
    const hot = e.target.closest('[data-hot]');
    if (hot && box.current.contains(hot)) onNavigate?.(hot.getAttribute('data-hot'));
    else { setFlash(true); setTimeout(() => setFlash(false), 700); }
  };
  const onKey = (e) => { if (live && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); };

  return (
    <div
      ref={box}
      className={`screen-box screen-${screen.device} ${live ? 'proto-live' : ''} ${showHot || flash ? 'show-hot' : ''}`}
      style={{ width: w, height: screen.device === 'admin' ? undefined : h, minHeight: h }}
      onClickCapture={onClick}
      onKeyDownCapture={onKey}
      data-screen={screen.id}
    >
      <ScreenView device={screen.device} path={screen.path} />
    </div>
  );
}
