import { useEffect, useState } from 'react';
import { IconZoomIn, IconZoomOut, IconPlayerPlay } from '@tabler/icons-react';
import { Logo } from '../ui.jsx';

// Канва: все экраны статично, рядами по разделам. Рисуется из screens.json — того же файла, что строит Figma.
const css = (c) => (c ? `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${c[3]})` : undefined);
const WEIGHT = (w) => (w >= 650 ? 700 : w >= 550 ? 600 : w >= 450 ? 500 : 400);

function Node({ n, px = 0, py = 0, data }) {
  const style = { position: 'absolute', left: n.x - px, top: n.y - py, width: n.w, height: n.h };
  if (n.op != null) style.opacity = n.op;
  if (n.t === 'text') {
    return (
      <span style={{
        ...style, height: undefined, width: n.ml ? n.w + 1 : undefined, whiteSpace: n.ml ? 'normal' : 'nowrap',
        fontSize: n.fs, fontWeight: WEIGHT(n.fw), color: css(n.col), lineHeight: `${n.lh}px`, letterSpacing: n.ls, textAlign: n.al.toLowerCase(),
        textDecoration: n.u ? 'underline' : undefined, fontFamily: n.mono ? 'ui-monospace, Consolas, monospace' : 'Inter, sans-serif',
      }}>{n.s}</span>
    );
  }
  const box = { ...style, background: css(n.fill), borderRadius: n.rad?.map((r) => `${r}px`).join(' '), overflow: n.clip ? 'hidden' : undefined, boxSizing: 'border-box' };
  if (n.st) {
    const [t, r, b, l] = n.st.w;
    Object.assign(box, { borderStyle: n.st.d ? 'dashed' : 'solid', borderColor: css(n.st.c), borderWidth: `${t}px ${r}px ${b}px ${l}px` });
  }
  if (n.sh) box.boxShadow = n.sh.map((s) => `${s.x}px ${s.y}px ${s.b}px ${s.s}px ${css(s.c)}`).join(', ');
  if (n.t === 'image') return <img alt="" src={data.images[n.src]} style={{ ...box, objectFit: 'cover' }} />;
  if (n.t === 'svg') return <span style={style} dangerouslySetInnerHTML={{ __html: n.ref ? data.svgs[n.ref].replace(/<svg/, `<svg width="${n.w}" height="${n.h}" preserveAspectRatio="xMidYMid meet"`) : n.svg }} />;
  return <div style={box}>{n.c?.map((ch, i) => <Node key={i} n={ch} px={n.x} py={n.y} data={data} />)}</div>;
}

export default function Canvas() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(0.3);
  useEffect(() => {
    fetch(`./screens.json?${Date.now()}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then(setData).catch(() => setError('Файл screens.json не найден. Сначала выгрузите экраны: #/export.'));
  }, []);
  if (error) return <div className="canvas-msg">{error}</div>;
  if (!data) return <div className="canvas-msg">Загружаю экраны…</div>;
  const byId = Object.fromEntries(data.screens.map((s) => [s.id, s]));
  return (
    <div className="canvas-page">
      <header className="canvas-bar">
        <Logo height={30} />
        <b>Канва экранов · {data.screens.length}</b>
        <span className="muted small">Выгружено {new Date(data.generatedAt).toLocaleString('ru-RU')}</span>
        <span className="spacer" />
        <button type="button" className="btn sm" onClick={() => setZoom((z) => Math.max(0.1, z - 0.05))} aria-label="Уменьшить"><IconZoomOut size={16} /></button>
        <span className="canvas-zoom">{Math.round(zoom * 100)}%</span>
        <button type="button" className="btn sm" onClick={() => setZoom((z) => Math.min(1, z + 0.05))} aria-label="Увеличить"><IconZoomIn size={16} /></button>
        <a className="btn sm primary" href="#/proto"><IconPlayerPlay size={16} /> Прототип</a>
      </header>
      <div className="canvas-body" style={{ zoom }}>
        {data.sections.map((sec, i) => (
          <section key={sec.id} className="canvas-section">
            {(i === 0 || data.sections[i - 1].group !== sec.group) && <h1>{sec.group}</h1>}
            <h2>{sec.title} <small>{sec.id}</small></h2>
            <div className="canvas-row">
              {sec.screens.map((id) => {
                const sc = byId[id];
                return (
                  <figure key={id} className="canvas-screen">
                    <figcaption><b>{sc.name}</b><span>{sc.id}</span></figcaption>
                    <a href={`#/proto/${sc.id}`} className="canvas-frame" style={{ width: sc.w, height: sc.h }} title="Открыть в прототипе">
                      <Node n={sc.root} px={0} py={0} data={data} />
                    </a>
                  </figure>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
