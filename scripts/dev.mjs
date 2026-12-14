#!/usr/bin/env node
// Lance l'API, l'interface et Prisma Studio dans un seul terminal, avec des journaux préfixés.
//
//   npm run dev              API + interface + Prisma Studio
//   npm run dev -- --no-studio
//
// Un service déjà démarré (port occupé) n'est pas relancé : la commande peut être
// exécutée plusieurs fois sans erreur, par exemple après une reconnexion au Codespace.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const withStudio = !process.argv.includes('--no-studio');
const isWindows = process.platform === 'win32';

const services = [
  { name: 'api', color: 36, port: 3000, cwd: 'backend', args: ['run', 'dev'] },
  { name: 'web', color: 32, port: 4200, cwd: 'frontend', args: ['start'] },
  { name: 'db', color: 35, port: 5555, cwd: 'backend', args: ['run', 'db:studio'], optional: true },
].filter((service) => withStudio || !service.optional);

const paint = (color, text) => `\x1b[${color}m${text}\x1b[0m`;
const log = (text) => console.log(paint(90, '[dev]'), text);

/** Vrai si quelque chose écoute déjà sur ce port. */
function isPortBusy(port) {
  return new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => socket.end(() => resolve(true)));
    socket.once('error', () => resolve(false));
  });
}

/** Adresse publique dans un Codespace, adresse locale sinon. */
function publicUrl(port) {
  const { CODESPACE_NAME, GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN } = process.env;
  return CODESPACE_NAME && GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
    ? `https://${CODESPACE_NAME}-${port}.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
    : `http://localhost:${port}`;
}

function prefixLines(stream, prefix, output) {
  let pending = '';
  stream.on('data', (chunk) => {
    const lines = (pending + chunk).split(/\r?\n/);
    pending = lines.pop();
    for (const line of lines) output.write(`${prefix} ${line}\n`);
  });
  stream.on('end', () => pending && output.write(`${prefix} ${pending}\n`));
}

const children = [];

function start(service) {
  const prefix = paint(service.color, `[${service.name}]`);
  const child = spawn(isWindows ? 'npm.cmd' : 'npm', service.args, {
    cwd: join(root, service.cwd),
    env: { ...process.env, FORCE_COLOR: '1' },
    shell: isWindows,
  });
  prefixLines(child.stdout, prefix, process.stdout);
  prefixLines(child.stderr, prefix, process.stderr);
  child.on('exit', (code) => {
    if (code) log(`${service.name} s'est arrêté (code ${code}).`);
  });
  children.push(child);
}

function stopAll() {
  for (const child of children) child.kill('SIGINT');
  process.exit(0);
}
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

if (!existsSync(join(root, 'backend', '.env'))) {
  log('backend/.env est absent : copie de .env.example conseillée (voir README).');
}
for (const folder of ['backend', 'frontend']) {
  if (!existsSync(join(root, folder, 'node_modules'))) {
    log(`Dépendances absentes dans ${folder}/ : lancez d'abord « npm run setup ».`);
    process.exit(1);
  }
}

for (const service of services) {
  if (await isPortBusy(service.port)) {
    log(`${service.name} tourne déjà sur le port ${service.port}.`);
  } else {
    start(service);
  }
}

log(`Site            ${publicUrl(4200)}`);
log(`API             ${publicUrl(3000)}/api/health`);
if (withStudio) log(`Base de données ${publicUrl(5555)}`);
if (children.length === 0) process.exit(0);
