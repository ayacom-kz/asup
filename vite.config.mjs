import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { writeFileSync, mkdirSync } from 'node:fs';

// Только для локального запуска: страница #/export сохраняет screens.json в проект (для канвы и плагина Figma)
const saveScreens = {
  name: 'save-screens',
  configureServer(server) {
    server.middlewares.use('/__export', (req, res) => {
      if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        JSON.parse(body);
        mkdirSync('figma-plugin', { recursive: true });
        writeFileSync('public/screens.json', body);
        writeFileSync('figma-plugin/screens.json', body);
        res.end('ok');
      });
    });
  },
};

export default defineConfig({
  base: './',
  server: { host: '0.0.0.0', port: 5173 },
  preview: { host: '0.0.0.0', port: 4173 },
  plugins: [react(), saveScreens],
});
