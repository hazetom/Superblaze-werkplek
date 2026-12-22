// Wat de tests delen: Chrome vinden, de app serveren en een nep-GitHub die alle verzoeken aan api.github.com beantwoordt.

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };

export function laadPlaywright() {
  const plekken = [process.env.PW_DIR, APP].filter(Boolean);
  for (const p of plekken) {
    try { return createRequire(join(p, 'noop.js'))('playwright-core'); } catch { /* volgende */ }
  }
  console.error('playwright-core niet gevonden. Installeer het met: npm install --prefix <map> playwright-core, en zet PW_DIR op die map.');
  process.exit(2);
}

export function vindChrome() {
  const kandidaten = [
    process.env.CHROME,
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const pad = kandidaten.find((k) => existsSync(k));
  if (!pad) { console.error('Chrome niet gevonden. Zet CHROME op het pad.'); process.exit(2); }
  return pad;
}

// Een nep-repo: bestanden is een Map van pad naar tekst. Wat de app schrijft komt erin, en het pad ook in geschreven.
export function nepGithub(bestanden) {
  let teller = 0;
  const shaVan = new Map();
  const geschreven = [];
  const sha = (pad) => { if (!shaVan.has(pad)) shaVan.set(pad, String(++teller).padStart(40, '0')); return shaVan.get(pad); };
  const zet = (pad, tekst) => { bestanden.set(pad, tekst); shaVan.delete(pad); };
  async function github(route) {
    const req = route.request();
    const url = new URL(req.url());
    const p = decodeURIComponent(url.pathname);
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (/^\/repos\/[^/]+\/[^/]+$/.test(p)) return json(200, { name: 'Superblaze', default_branch: 'main', permissions: { push: true } });
    if (p.includes('/git/trees/')) return json(200, { tree: [...bestanden.keys()].map((pad) => ({ path: pad, type: 'blob', sha: sha(pad) })) });
    const blob = p.match(/\/git\/blobs\/(\w+)$/);
    if (blob) {
      const pad = [...shaVan.entries()].find(([, s]) => s === blob[1])?.[0];
      return pad ? json(200, { content: Buffer.from(bestanden.get(pad)).toString('base64') }) : json(404, { message: 'Not Found' });
    }
    const inhoud = p.match(/\/contents\/(.+)$/);
    if (inhoud) {
      const pad = inhoud[1];
      if (req.method() === 'PUT') {
        const body = JSON.parse(req.postData() || '{}');
        zet(pad, Buffer.from(body.content, 'base64').toString('utf8'));
        geschreven.push(pad);
        return json(201, { content: { path: pad, sha: sha(pad) } });
      }
      if (!bestanden.has(pad)) return json(404, { message: 'Not Found' });
      return json(200, { sha: sha(pad), content: Buffer.from(bestanden.get(pad)).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  }
  return { github, geschreven, zet };
}

// Serveert de app op een vrije poort. Geeft { basis, stop }.
export async function serveer() {
  const server = http.createServer(async (req, res) => {
    let pad = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    if (!pad || pad.endsWith('/') || pad.endsWith('\\')) pad += 'index.html';
    if (pad.startsWith('..')) { res.writeHead(403); return res.end(); }
    try {
      const data = await readFile(join(APP, pad));
      res.writeHead(200, { 'content-type': TYPES[extname(pad)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { basis: `http://127.0.0.1:${server.address().port}`, stop: () => server.close() };
}

// Een venster dat al is ingelogd op de nep-repo.
export async function nieuwVenster(browser, nep, opties = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 860 }, ...opties });
  await context.addInitScript(() => {
    localStorage.setItem('sb:instellingen', JSON.stringify({ token: 'proef', owner: 'hazetom', repo: 'Superblaze', branch: 'main' }));
  });
  await context.route('https://api.github.com/**', nep.github);
  return context;
}
