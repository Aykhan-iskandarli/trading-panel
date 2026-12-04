// Starts the API and the chart together, with prefixed logs in one terminal.
//   npm start          -> both          npm run api -> API only          npm run web -> chart only
// Ctrl+C stops both; if one of them exits, the other is stopped too.
// Ports: API_PORT (default 8001), WEB_PORT (default 3100). Python: PYTHON (default "py -3" on Windows, else python3).

import {spawn, spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND = join(ROOT, 'backend');
const FRONTEND = join(ROOT, 'frontend');
const isWindows = process.platform === 'win32';

const API_PORT = process.env.API_PORT ?? '8001';
const WEB_PORT = process.env.WEB_PORT ?? '3100';
const [pythonCmd, ...pythonArgs] = (process.env.PYTHON ?? (isWindows ? 'py -3' : 'python3')).split(' ');

const COLORS = {api: '\x1b[36m', web: '\x1b[35m', dev: '\x1b[33m', reset: '\x1b[0m'};
const log = (name, text) => {
    for (const line of String(text).split(/\r?\n/)) {
        if (line.trim()) {
            process.stdout.write(`${COLORS[name]}[${name}]${COLORS.reset} ${line}\n`);
        }
    }
};

const only = process.argv[2];   // "api" | "web" | undefined

const services = [
    {
        name: 'api',
        command: pythonCmd,
        args: [...pythonArgs, '-m', 'uvicorn', 'api.main:app', '--reload', '--timeout-graceful-shutdown', '2', '--host', '127.0.0.1', '--port', API_PORT],
        cwd: BACKEND,
        env: {PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8'},
    },
    {
        name: 'web',
        // vite's own entry, through node: no shell and no npm.cmd wrapper, so stopping it is clean.
        command: process.execPath,
        // --host 127.0.0.1: on Windows "localhost" alone binds IPv6 only (::1), and 127.0.0.1 is refused.
        args: [join(FRONTEND, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', WEB_PORT, '--strictPort',
            '--host', '127.0.0.1'],
        cwd: FRONTEND,
        env: {FORCE_COLOR: '1'},
    },
].filter((s) => !only || s.name === only);

if (services.some((s) => s.name === 'web') && !existsSync(join(FRONTEND, 'node_modules', 'vite'))) {
    log('dev', 'frontend/node_modules is missing: running npm install once...');
    const result = spawnSync(isWindows ? 'npm.cmd' : 'npm', ['install'], {cwd: FRONTEND, stdio: 'inherit', shell: isWindows});
    if (result.status !== 0) {
        log('dev', 'npm install failed; fix it and run npm start again.');
        process.exit(1);
    }
}

const children = new Map();
let stopping = false;

// uvicorn --reload runs a worker under a reloader: on Windows the whole process tree must go.
const killTree = (child) => {
    if (child.exitCode !== null || child.killed) {
        return;
    }
    if (isWindows) {
        spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {stdio: 'ignore'});
    } else {
        child.kill('SIGTERM');
    }
};

const stopAll = (code = 0) => {
    if (stopping) {
        return;
    }
    stopping = true;
    log('dev', 'stopping...');
    for (const child of children.values()) {
        killTree(child);
    }
    setTimeout(() => process.exit(code), 300);
};

for (const s of services) {
    const child = spawn(s.command, s.args, {cwd: s.cwd, env: {...process.env, ...s.env}, shell: false});
    children.set(s.name, child);
    child.stdout.on('data', (d) => log(s.name, d));
    child.stderr.on('data', (d) => log(s.name, d));
    child.on('error', (err) => {
        log(s.name, `could not start: ${err.message}`);
        if (s.name === 'api') {
            log('api', `is Python on PATH? (${pythonCmd}) Set PYTHON, e.g. PYTHON="python" npm start. `
                + 'Backend packages: cd backend && py -3 -m pip install -r requirements.txt');
        }
        stopAll(1);
    });
    child.on('exit', (code) => {
        if (!stopping) {
            log(s.name, `exited with code ${code}`);
            stopAll(code ?? 1);
        }
    });
}

log('dev', [
    services.some((s) => s.name === 'api') ? `API   http://127.0.0.1:${API_PORT}  (docs: /docs)` : '',
    services.some((s) => s.name === 'web') ? `Chart http://127.0.0.1:${WEB_PORT}` : '',
    'Ctrl+C stops everything.',
].filter(Boolean).join('   '));

for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) {
    process.on(signal, () => stopAll(0));
}
