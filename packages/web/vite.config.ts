import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { loadStore, saveStore, defaultStorePath, validateStore } from '@snippetshelf/core';

// Dev-server middleware that exposes the shared JSON store (~/.snippetshelf/store.json,
// or $SNIPPETSHELF_STORE) over HTTP so the web UI reads/writes the same file as the CLI,
// VS Code extension and Obsidian plugin. Falls back to localStorage when unavailable.
function storeApiPlugin(): Plugin {
  const storePath = () => process.env.SNIPPETSHELF_STORE ?? defaultStorePath();
  return {
    name: 'snippetshelf-store-api',
    configureServer(server) {
      server.middlewares.use('/api/store', (req, res, next) => {
        const handle = async () => {
          if (req.method === 'GET') {
            const store = await loadStore(storePath());
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(store));
            return;
          }
          if (req.method === 'PUT') {
            let raw = '';
            for await (const chunk of req) raw += chunk;
            let parsed: unknown;
            try {
              parsed = JSON.parse(raw);
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'Invalid JSON body' }));
              return;
            }
            try {
              const store = validateStore(parsed);
              await saveStore(storePath(), store);
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Invalid store' }));
            }
            return;
          }
          next();
        };
        handle().catch(err => {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), storeApiPlugin()],
  server: { port: 5173 },
});
