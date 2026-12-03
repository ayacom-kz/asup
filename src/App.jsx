import { lazy, Suspense, useEffect } from 'react';
import { useRoute } from './router.js';
import { Catalog } from './catalog/Catalog.jsx';
import { Stand } from './stand/Stand.jsx';
import { Tablet } from './tablet/Tablet.jsx';
import { Pult } from './tablet/Pult.jsx';
import { Display } from './display/Display.jsx';
import { AdminApp } from './admin/AdminApp.jsx';

const Proto = lazy(() => import('./screens/Proto.jsx'));
const Canvas = lazy(() => import('./screens/Canvas.jsx'));
const Export = lazy(() => import('./screens/Export.jsx'));

const TITLES = { admin: 'Админка', tablet: 'Планшет оператора', display: 'Настенный дисплей', stand: 'Стенд', proto: 'Прототип', canvas: 'Канва экранов', export: 'Выгрузка экранов' };

export function App() {
  const { parts, query } = useRoute();
  const [root, ...rest] = parts;
  useEffect(() => { document.title = `${TITLES[root] ?? 'Каталог экранов'} · АСУП Эмбамунайгаз`; }, [root]);
  if (root === 'proto') return <Suspense fallback={null}><Proto id={rest[0]} /></Suspense>;
  if (root === 'canvas') return <Suspense fallback={null}><Canvas /></Suspense>;
  if (root === 'export') return <Suspense fallback={null}><Export /></Suspense>;
  if (root === 'admin') return <AdminApp parts={rest} query={query} />;
  if (root === 'stand') return <Stand />;
  if (root === 'display') return <Display />;
  // ?pult=0 — только экран оператора во весь экран, для настоящего планшета
  if (root === 'tablet' && query.get('pult') === '0') return <div className="tablet-full"><Tablet /></div>;
  if (root === 'tablet') return (
    <div className="tablet-page">
      <div className="device-frame"><Tablet /></div>
      <Pult />
    </div>
  );
  return <Catalog />;
}

// Экран по адресу вида «/admin/journal?filter=unknown», «/tablet», «/display» — для прототипа и выгрузки
export function ScreenView({ device, path }) {
  if (device === 'tablet') return <Tablet />;
  if (device === 'display') return <Display />;
  const [pathname, q = ''] = path.split('?');
  const [, ...rest] = pathname.split('/').filter(Boolean);
  return <AdminApp parts={rest} query={new URLSearchParams(q)} />;
}
