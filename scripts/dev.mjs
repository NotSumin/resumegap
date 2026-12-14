import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const healthUrl = 'http://127.0.0.1:8000/health';
const pythonCheck = 'import fastapi, uvicorn, pypdf';
const backendInstallCommand = process.platform === 'win32'
  ? 'py -3.12 -m pip install -r backend/requirements.txt'
  : 'python3 -m pip install -r backend/requirements.txt';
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
  if (!(await apiIsReady())) {
    const python = findPython();
    if (!python) {
      console.error(
        `Python 3.12 with the backend dependencies is required. Install Python 3.12, then run: ${backendInstallCommand}`,
      );
      process.exitCode = 1;
      return;
    }

    console.log('Starting FastAPI backend on http://127.0.0.1:8000 ...');
    const api = spawnChild(
      python.command,
      [...python.args, '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000'],
      { cwd: backend },
    );

    if (!(await waitForApi(api))) {
      console.error('The API did not become ready. Check the backend startup output above.');
      shutdown(1);
      return;
    }
    console.log('FastAPI is ready. Starting the frontend...');
  } else {
    console.log('FastAPI is already responding on port 8000. Starting the frontend...');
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
