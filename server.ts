import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DesktopStateStore } from './src/server/stateStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DESKTOP_DATA_DIR || path.resolve(__dirname, 'data');

async function startServer() {
  const app = express();
  const store = new DesktopStateStore(DATA_DIR);

  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, runtime: 'nodejs', app: 'desktop-assistant' });
  });

  app.get('/api/state', (_req, res) => {
    res.json(store.read());
  });

  app.put('/api/state/city', (req, res) => {
    const saved = store.updateCity(req.body);
    if (!saved) {
      res.status(400).json({ error: '无效的城市配置' });
      return;
    }
    res.json({ city: saved });
  });

  app.put('/api/state/reminders', (req, res) => {
    const saved = store.updateReminders(req.body?.reminders);
    if (!saved) {
      res.status(400).json({ error: '无效的闹钟列表数据' });
      return;
    }
    res.json({ reminders: saved });
  });

  app.put('/api/state/notes', (req, res) => {
    const saved = store.updateNotes(req.body?.notes);
    if (!saved) {
      res.status(400).json({ error: '无效的记事本数据' });
      return;
    }
    res.json({ notes: saved });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`桌面助手 Node.js 服务已启动: http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('启动服务失败:', err);
  process.exit(1);
});
