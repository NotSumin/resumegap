import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createConnection } from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const healthUrl = 'http://127.0.0.1:8001/health';
const pythonCheck = 'import fastapi, uvicorn, pypdf';
const backendInstallCommand = process.platform === 'win32'
  ? 'py -3.12 -m pip install -r backend/requirements.txt'
  : 'python3 -m pip install -r backend/requirements.txt';
const frontendUrl = 'http://127.0.0.1:5173/';
const children = new Set();
let shuttingDown = false;

function pythonCandidates() {
  const candidates = [];

  if (process.env.PYTHON) {
    candidates.push({ command: process.env.PYTHON, args: [] });
  }

  for (const venv of ['backend/.venv', '.venv']) {
    const pythonPath = path.join(
      root,
      venv,
      process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
    );
    if (existsSync(pythonPath)) candidates.push({ command: pythonPath, args: [] });
  }

  candidates.push(
    process.platform === 'win32'
      ? { command: 'py', args: ['-3.12'] }
      : { command: 'python3', args: [] },
  );
  return candidates;
}

function findPython() {
  for (const candidate of pythonCandidates()) {
    const result = spawnSync(
      candidate.command,
      [...candidate.args, '-c', pythonCheck],
      { cwd: backend, stdio: 'ignore', windowsHide: true },
    );
    if (result.status === 0) return candidate;
  }
  return null;
}

async function apiIsReady() {
  try {
    const response = await fetch(healthUrl, { signal: AbortSignal.timeout(800) });
    if (!response.ok) return false;
    const body = await response.json();
    return body.status === 'ok';
  } catch {
    return false;
  }
}

async function frontendIsReady() {
  try {
    const response = await fetch(frontendUrl, { signal: AbortSignal.timeout(800) });
    if (!response.ok) return false;
    return (await response.text()).includes('/@vite/client');
  } catch {
    return false;
  }
}

function portIsOpen(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host: '127.0.0.1', port });
    const finish = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(800);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

function findExistingViteProcess() {
  const lockDir = path.join(root, 'frontend', 'node_modules', '.vite', 'lock');
  let lockFiles = [];
  try {
    lockFiles = readdirSync(lockDir).filter((file) => file.endsWith('.json'));
  } catch {
    return null;
  }

  const expectedRoot = path.resolve(root, 'frontend').replaceAll('\\', '/').toLowerCase();
  const expectedConfig = path.resolve(root, 'frontend', 'vite.config.js').replaceAll('\\', '/').toLowerCase();
  for (const file of lockFiles) {
    const lockPath = path.join(lockDir, file);
    let record;
    try {
      record = JSON.parse(readFileSync(lockPath, 'utf8'));
    } catch {
      continue;
    }
    const lockRoot = typeof record.root === 'string' ? path.resolve(record.root).replaceAll('\\', '/').toLowerCase() : '';
    const lockConfig = typeof record.configFile === 'string' ? path.resolve(record.configFile).replaceAll('\\', '/').toLowerCase() : '';
    if (record.command !== 'dev' || lockRoot !== expectedRoot || lockConfig !== expectedConfig || !Number.isInteger(record.pid)) continue;

    try {
      process.kill(record.pid, 0);
      return record;
    } catch (error) {
      if (error.code !== 'ESRCH') return record;
      rmSync(lockPath, { force: true });
    }
  }
  return null;
}

function spawnChild(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    windowsHide: true,
    ...options,
  });
  children.add(child);
  child.once('exit', (code) => {
    children.delete(child);
    if (shuttingDown) return;
    if (code === 0) {
      console.log(`\nDevelopment process exited normally.`);
      shutdown(0);
    } else {
      console.error(`\nDevelopment process exited with code ${code ?? 'unknown'}.`);
      shutdown(code || 1);
    }
  });
  child.once('error', (error) => {
    console.error(`Could not start ${command}: ${error.message}`);
    shutdown(1);
  });
  return child;
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (process.platform === 'win32' && child.pid) {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
    } else {
      child.kill();
    }
  }
  if (code !== 0) process.exitCode = code;
}

async function waitForApi(child) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await apiIsReady()) return true;
    if (child.exitCode !== null) return false;
    await delay(300);
  }
  return false;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

async function main() {
  const existingVite = findExistingViteProcess();
  if (existingVite && await apiIsReady()) {
    const url = existingVite.urls?.local?.[0] || frontendUrl;
    console.log(`GoodVibe is already running at ${url} (Vite PID ${existingVite.pid}). Reusing the current servers.`);
    return;
  }

  if (!(await apiIsReady())) {
    if (await portIsOpen(8001)) {
      throw new Error('Port 8001 is occupied and the ResumeGap API is unavailable.');
    } else {
      const python = findPython();
      if (!python) {
        console.error(
          `Python 3.12 with the backend dependencies is required. Install Python 3.12, then run: ${backendInstallCommand}`,
        );
        process.exitCode = 1;
        return;
      }

      console.log('Starting FastAPI backend on http://127.0.0.1:8001 ...');
      const api = spawnChild(
        python.command,
        [...python.args, '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8001'],
        { cwd: backend },
      );

      if (!(await waitForApi(api))) {
        console.error('The API did not become ready. Check the backend startup output above.');
        shutdown(1);
        return;
      }
      console.log('FastAPI is ready. Starting the frontend...');
    }
  } else {
    console.log('FastAPI is already responding on port 8001. Starting the frontend...');
  }

  if (await frontendIsReady() || await portIsOpen(5173)) {
    console.log(`Port 5173 is already occupied. Reusing the existing frontend at ${frontendUrl}.`);
    return;
  }

  const forwardedArgs = process.argv.slice(2);
  spawnChild('npm', [
    '--prefix',
    'frontend',
    'run',
    'dev',
    ...(forwardedArgs.length ? ['--', ...forwardedArgs] : []),
  ], {
    shell: process.platform === 'win32',
  });
}

main().catch((error) => {
  console.error(`Could not start the local app: ${error.message}`);
  shutdown(1);
});
