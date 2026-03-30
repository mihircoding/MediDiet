/**
 * Serves the project root with http-server. Uses PORT env if set; otherwise
 * starts at 3010 and picks the next free port if 3010 is taken (EADDRINUSE).
 */
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');

const root = path.join(__dirname, '..');

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port, '127.0.0.1');
  });
}

async function pickPort() {
  if (process.env.PORT) {
    const p = parseInt(process.env.PORT, 10);
    if (!Number.isFinite(p) || p < 1 || p > 65535) {
      console.error('Invalid PORT:', process.env.PORT);
      process.exit(1);
    }
    const ok = await portFree(p);
    if (!ok) {
      console.error('Port', p, 'is already in use. Free it or set PORT to another value.');
      process.exit(1);
    }
    return p;
  }
  const start = 3010;
  for (let p = start; p < start + 30; p++) {
    if (await portFree(p)) {
      if (p !== start) {
        console.warn('[MediDiet] Port', start, 'was busy — using', p, 'instead.');
        console.warn('Add http://127.0.0.1:' + p + ' to Supabase Auth redirect URLs if you use this port.');
      }
      return p;
    }
  }
  console.error('No free port found in range', start, '-', start + 29);
  process.exit(1);
}

async function main() {
  const port = await pickPort();
  console.log('[MediDiet] Serving', root);
  console.log('[MediDiet] Open http://127.0.0.1:' + port + '/medidiet_app.html');
  const shell = process.platform === 'win32';
  const child = spawn(
    'npx',
    ['http-server', '.', '-a', '127.0.0.1', '-c-1', '-p', String(port)],
    { cwd: root, stdio: 'inherit', shell }
  );
  child.on('exit', (code, signal) => {
    if (signal) process.exit(1);
    process.exit(code == null ? 0 : code);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
