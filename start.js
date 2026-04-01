/**
 * Claimly Launcher
 * ----------------
 * Starts:
 *   1. Backend API  → http://localhost:3001
 *   2. Frontend     → http://localhost:8124
 * Then opens two browser tabs:
 *   - http://localhost:8124/        (User Dashboard)
 *   - http://localhost:8124/#admin  (Admin Dashboard)
 */

const { spawn, exec } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const BACKEND_PORT = 3001;
const FRONTEND_PORT = 8124;
const FRONTEND_DIR = path.join(__dirname, 'frontend');

// ── Colours for console output ─────────────────────────────────────────────
const c = { reset: '\x1b[0m', cyan: '\x1b[36m', green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m' };
const log = (tag, msg, color = c.cyan) => console.log(`${color}[${tag}]${c.reset} ${msg}`);

// ── MIME types for the static frontend server ──────────────────────────────
const MIME = {
  html: 'text/html', css: 'text/css', js: 'application/javascript',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  svg: 'image/svg+xml', ico: 'image/x-icon',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
  json: 'application/json',
};

// ── 1. Start Backend ───────────────────────────────────────────────────────
function startBackend() {
  return new Promise((resolve) => {
    const backend = spawn(process.execPath, ['server.js'], {
      cwd: path.join(__dirname, 'backend'),
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    backend.stdout.on('data', (d) => {
      const line = d.toString().trim();
      log('backend', line, c.green);
      if (line.includes('listening')) resolve(backend);
    });

    backend.stderr.on('data', (d) => {
      const line = d.toString().trim();
      if (line) log('backend', line, c.yellow);
    });

    backend.on('error', (e) => log('backend', `Failed to start: ${e.message}`, c.red));

    // Resolve after timeout even if we missed the log line
    setTimeout(() => resolve(backend), 4000);
  });
}

// ── 2. Start Frontend static server ───────────────────────────────────────
function startFrontend() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      // Strip query strings and decode URI
      let urlPath = req.url.split('?')[0];
      try { urlPath = decodeURIComponent(urlPath); } catch (_) {}

      let filePath = path.join(FRONTEND_DIR, urlPath === '/' ? 'index.html' : urlPath);

      // SPA fallback — serve index.html for unknown paths
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(FRONTEND_DIR, 'index.html');
      }

      const ext = path.extname(filePath).slice(1).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');

      fs.createReadStream(filePath)
        .on('error', () => { res.writeHead(404); res.end('Not found'); })
        .pipe(res);
    });

    server.on('error', (e) => {
      if (e.code === 'EADDRINUSE') {
        log('frontend', `Port ${FRONTEND_PORT} already in use — assuming server is running.`, c.yellow);
        resolve(null); // already running, that's fine
      } else {
        reject(e);
      }
    });

    server.listen(FRONTEND_PORT, () => {
      log('frontend', `Serving on http://localhost:${FRONTEND_PORT}`, c.green);
      resolve(server);
    });
  });
}

// ── 3. Open browser tabs (Windows) ────────────────────────────────────────
function openBrowserTabs() {
  const urls = [
    `http://localhost:${FRONTEND_PORT}/`,
    `http://localhost:${FRONTEND_PORT}/#admin`,
  ];

  urls.forEach((url, i) => {
    // Small delay between tabs so the browser opens them in order
    setTimeout(() => {
      exec(`start "" "${url}"`, (err) => {
        if (err) log('browser', `Could not open ${url}: ${err.message}`, c.red);
        else log('browser', `Opened → ${url}`, c.green);
      });
    }, i * 600);
  });
}

// ── Main ───────────────────────────────────────────────────────────────────
(async () => {
  log('claimly', '🚀  Starting Claimly…', c.cyan);

  await startBackend();
  await startFrontend();

  log('claimly', '✅  Both servers ready. Opening browser…', c.green);
  openBrowserTabs();

  log('claimly', `
  ┌─────────────────────────────────────────────┐
  │  Backend API   → http://localhost:${BACKEND_PORT}       │
  │  Frontend      → http://localhost:${FRONTEND_PORT}      │
  │                                             │
  │  Tab 1 (User)  → http://localhost:${FRONTEND_PORT}/     │
  │  Tab 2 (Admin) → http://localhost:${FRONTEND_PORT}/#admin│
  └─────────────────────────────────────────────┘
  Press Ctrl+C to stop.
  `, c.cyan);

  // Keep process alive (the backend child process will exit on Ctrl+C)
  process.on('SIGINT', () => {
    log('claimly', 'Shutting down…', c.yellow);
    process.exit(0);
  });
})();
