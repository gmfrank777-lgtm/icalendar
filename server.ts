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
    res.json({ ok: true, runtime: 'nodejs', app: 'icalendar' });
  });

  app.get('/api/location', async (_req, res) => {
    const fetchWithTimeout = async (url: string, timeoutMs = 4000) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'icalendar/1.0' },
        });
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      const r = await fetchWithTimeout('https://whois.pconline.com.cn/ipJson.jsp?json=true');
      if (r.ok) {
        const buf = await r.arrayBuffer();
        const text = new TextDecoder('gbk').decode(buf).trim();
        const data = JSON.parse(text) as {
          pro?: string;
          city?: string;
          region?: string;
          cityCode?: string;
          regionCode?: string;
          err?: string;
        };
        if (!data.err && (data.pro || data.city)) {
          res.json({
            countryCode: 'CN',
            province: data.pro || '',
            city: data.city || '',
            district: data.region || '',
            adcode: data.regionCode && data.regionCode !== '0' ? data.regionCode : data.cityCode,
          });
          return;
        }
      }
    } catch {
      // fall through to secondary provider
    }

    try {
      const r = await fetchWithTimeout('https://ip9.com.cn/get');
      if (r.ok) {
        const json = (await r.json()) as {
          ret?: number;
          data?: {
            country_code?: string;
            prov?: string;
            city?: string;
            area?: string;
            lat?: string;
            lng?: string;
          };
        };
        if (json.ret === 200 && json.data) {
          res.json({
            countryCode: (json.data.country_code || 'CN').toUpperCase(),
            province: json.data.prov || '',
            city: json.data.city || '',
            district: json.data.area || '',
            lat: json.data.lat ? Number(json.data.lat) : undefined,
            lon: json.data.lng ? Number(json.data.lng) : undefined,
          });
          return;
        }
      }
    } catch {
      // fall through
    }

    res.status(502).json({ error: '无法获取网络定位信息' });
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

  app.put('/api/state/general', (req, res) => {
    const saved = store.updateGeneral(req.body);
    if (!saved) {
      res.status(400).json({ error: '无效的通用设置数据' });
      return;
    }
    res.json({ general: saved });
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
    console.log(`icalendar Node.js 服务已启动: http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('启动服务失败:', err);
  process.exit(1);
});
