import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  let appVersion = '1.0.0';
  try {
    const tauriConfPath = path.resolve(import.meta.dirname, 'src-tauri/tauri.conf.json');
    if (fs.existsSync(tauriConfPath)) {
      const parsed = JSON.parse(fs.readFileSync(tauriConfPath, 'utf-8')) as { version?: string };
      if (typeof parsed.version === 'string' && parsed.version.trim()) {
        appVersion = parsed.version.trim();
      }
    }
  } catch {
    // keep default version fallback
  }

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
    },
    plugins: [react(), tailwindcss()],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    clearScreen: false,
    envPrefix: ['VITE_', 'TAURI_ENV_*'],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      port: 3000,
      strictPort: true,
    },
  };
});
