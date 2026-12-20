// Rooktest van de werkplek: opent de app in Chrome met een nep-repo en loopt de belangrijkste schermen langs.
// GitHub zelf wordt niet gebruikt: alle verzoeken aan api.github.com beantwoordt de test.
//
// Gebruik: node test/rook.mjs
// Nodig: playwright-core en Chrome.
//   PW_DIR  map waar playwright-core staat (npm install --prefix <map> playwright-core). Anders naast de app.
//   CHROME  pad naar Chrome. Anders het gewone pad op Linux, Windows of Mac.
//   SCHERMEN  een map: dan bewaart de test daar een schermafdruk van elk scherm.
// Geeft "Rooktest geslaagd" of stopt met een fout en de reden.

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };

function laadPlaywright() {
  const plekken = [process.env.PW_DIR, APP].filter(Boolean);
  for (const p of plekken) {
    try { return createRequire(join(p, 'noop.js'))('playwright-core'); } catch { /* volgende */ }
  }
  console.error('playwright-core niet gevonden. Installeer het met: npm install --prefix <map> playwright-core, en zet PW_DIR op die map.');
  process.exit(2);
}

function vindChrome() {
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

// ---------- de nep-repo ----------

const nu = new Date();
const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, '+00:00');
const gisteren = new Date(nu.getTime() - 26 * 3600 * 1000);

const bestanden = new Map(Object.entries({
  'bedrijf.json': JSON.stringify({
    naam: 'Superblaze', tijdzone: 'Europe/Amsterdam',
    via_github: { snelle_lijn: true, vaste_runs: false, per_dag: 20, minuten_per_maand: 2000 },
    teams: [
      { id: 'groovy', naam: 'Groovy', project: 'Groove 21', rolTekst: 'Groovy zoekt optredens', kleur: '#D9661F', gloed: '#FFCBA4', status: 'actief', statustekst: '', model: 'Sonnet', ritme: [{ dag: 'wo', tijd: '23:12' }], taart: 5, link: null, kanalen: ['updates', 'vragen', 'besluiten', 'te-versturen'], tabs: ['kaart', 'scoutrapport', 'pijplijn', 'contacten'] },
      { id: 'coda', naam: 'Coda', project: 'Tom Haze', rolTekst: 'Coda zoekt kansen', kleur: '#B76E5B', gloed: '#F2C4B5', status: 'actief', statustekst: '', model: 'Opus', ritme: [{ dag: 'ma', tijd: '23:14' }, { dag: 'do', tijd: '23:14' }], taart: 25, link: null, kanalen: ['updates', 'te-versturen'], tabs: ['pijplijn', 'contacten', 'cijfers'] },
      { id: 'iris', naam: 'Iris', project: 'ParfumPicker', rolTekst: 'Iris runt ParfumPicker', kleur: '#6C4CF1', gloed: '#C7A8FF', status: 'actief', statustekst: '', model: 'Opus', ritme: [{ dag: 'zo', tijd: '06:47', soort: 'dagcheck' }, { dag: 'ma', tijd: '06:47', soort: 'dagcheck' }, { dag: 'za', tijd: '20:07', soort: 'weekrun' }], taart: 35, link: null, kanalen: ['updates', 'besluiten', 'cijfers'], tabs: ['weekrapport', 'backlog', 'wijzigingen', 'cijfers'] },
      { id: 'max', naam: 'Max', project: 'Hoofdkantoor', rolTekst: 'Max houdt het geheel bij', kleur: '#3A3A3C', gloed: '#D1D1D6', status: 'actief', statustekst: '', model: 'Sonnet', ritme: [{ dag: 'zo', tijd: '07:30' }], taart: 3, link: null, kanalen: ['weekrapport', 'systeem'], tabs: ['taart'] },
      { id: 'bouwer', naam: 'Bouwer', project: 'Werkplek en systeem', rolTekst: 'De bouwer verbetert de werkplek', kleur: '#4A6382', gloed: '#C9D6E6', status: 'actief', statustekst: 'Op afroep, via #bouwen', model: 'Opus', ritme: [], taart: 0, link: null, kanalen: ['bouwen'], tabs: [] },
    ],
  }, null, 2),
  'teams/groovy/stand.md': '# Stand van Groovy\n\nProef.\n',
  'teams/groovy/logboek.md': `- ${iso(gisteren).slice(0, 10)} 23:20 | Proefrun. |\n`,
  'teams/groovy/verwerkt.json': JSON.stringify({ postvak: {} }),
  'teams/groovy/berichten/2026-01-01T1200-groovy-1.json': JSON.stringify({ id: '2026-01-01T1200-groovy-1', team: 'groovy', kanaal: 'vragen', soort: 'vraag', datum: iso(gisteren), titel: 'Proefvraag', tekst: 'Klopt dit?', wacht_op_tom: true }),
  'teams/groovy/te-versturen/2099-01-01-proef.md': '---\nid: 2099-01-01-proef\naan: Secretariaat\norganisatie: Proef\nkanaal: mail\nadres: info@voorbeeld.nl\nbron: https://voorbeeld.nl\nonderwerp: Proef\nsoort: eerste\ncontact: plek-2\nstatus: klaar\ngmail_account: proef@gmail.com\ngmail_concept: 18c2f5a3b4d6e7f8\n---\nHoi,\n\nProef.\n',
  'teams/max/stand.md': '# Stand van Max\n',
  // Iris: twee weekrapporten (één cijfer ontbreekt), een besluit dat ze introk en een dat nog open staat.
  'teams/iris/stand.md': '# Stand van Iris\n',
  'teams/iris/weekrapport/2026-W51.md': '---\nweek: 2026-W51\ndatum: 2026-12-19T21:00:00+01:00\ntitel: Eerste week\nbezoekers: 80\nkeuzehulp_start: 25\nkeuzehulp_uitslag: 12.5\nkliks_per_100: 3\ncommissie_per_100:\n---\n## Wat ik deed\n\nDe start.\n',
  'teams/iris/weekrapport/2026-W52.md': '---\nweek: 2026-W52\ndatum: 2026-12-26T21:40:00+01:00\ntitel: Meer mensen halen de uitslag\nbezoekers: 132\nkeuzehulp_start: 31\nkeuzehulp_uitslag: 18\nkliks_per_100: 4.2\ncommissie_per_100:\n---\n## Wat ik deed en waarom\n\nProeftekst van week 52.\n\n| Plek | Kliks |\n| --- | --- |\n| uitslag-1 | 4 |\n',
  'teams/iris/berichten/2026-12-18T2203-iris-1.json': JSON.stringify({ id: '2026-12-18T2203-iris-1', team: 'iris', kanaal: 'besluiten', soort: 'besluit', datum: '2026-12-18T22:03:53+01:00', titel: 'Oude keuring', tekst: 'Mag deze gids live?', opties: [{ id: 'a', label: 'Ja' }], als_je_niets_doet: 'Ik wacht.', wacht_op_tom: true }),
  'teams/iris/berichten/2026-12-18T2204-iris-2.json': JSON.stringify({ id: '2026-12-18T2204-iris-2', team: 'iris', kanaal: 'besluiten', soort: 'besluit', datum: '2026-12-18T22:04:53+01:00', titel: 'Nog open besluit', tekst: 'Mag dit?', opties: [{ id: 'a', label: 'Ja' }], als_je_niets_doet: 'Ik wacht.', wacht_op_tom: true }),
  'teams/iris/berichten/2026-12-20T1300-iris-1.json': JSON.stringify({ id: '2026-12-20T1300-iris-1', team: 'iris', kanaal: 'besluiten', soort: 'update', datum: '2026-12-20T13:00:00+01:00', titel: 'De keuring vervalt', tekst: 'Ik zet het zelf live.', trekt_in: ['2026-12-18T2203-iris-1'] }),
  // Coda: cijfers per spoor, segment en variant. Eén segment raakt de stopregel (15 zonder antwoord).
  'teams/coda/stand.md': '# Stand van Coda\n',
  'teams/coda/cijfers.json': JSON.stringify({
    bijgewerkt: iso(gisteren),
    doel: { label: 'echte antwoorden', huidig: 2, streef: 10, wanneer: 'eind juni 2027' },
    cijfers: [{ label: 'Pitches componist', waarde: 5 }, { label: 'Pitches artiest', waarde: 16 }, { label: 'Gesprekken', waarde: null }],
    segmenten: [
      { spoor: 'componist', segment: 'blaasmuziek', variant: 'moment', pitches: 3, antwoorden: 1, positief: 1, gesprekken: 0 },
      { spoor: 'componist', segment: 'gamestudio', variant: 'moment', pitches: 2, antwoorden: 1, positief: 0, gesprekken: 0 },
      { spoor: 'artiest', segment: 'radio-regionaal', variant: 'a', pitches: 15, antwoorden: 0, positief: 0, gesprekken: 0, opmerking: 'Proefopmerking' },
      { spoor: 'artiest', segment: 'radio-regionaal', variant: 'b', pitches: 1, antwoorden: 0, positief: 0, gesprekken: 0 },
    ],
  }),
  'teams/coda/te-versturen/2099-01-02-proef.md': '---\nid: 2099-01-02-proef\naan: Studio\norganisatie: Proefstudio\nkanaal: mail\nadres: info@studio.nl\nbron: https://studio.nl\nonderwerp: Proef\nsoort: eerste\nspoor: componist\nsegment: gamestudio\ndeur: moment\nvariant: moment\nstatus: klaar\n---\nHoi,\n\nProef.\n',
  // Een lijst zoals die van Groovy: de 16 vaste kolommen, daarna extra kolommen, en veel plekken met status nieuw.
  'teams/groovy/contacten.csv': [
    '"id","naam","functie","organisatie","soort","spoor","plaats","adres","kanaal","bron","datum_gevonden","status","laatste_contact","volgende_stap","volgende_datum","notitie","tier","tier_reden"',
    '"cafe-proef","","","Café Proef","cafe","horeca","Apeldoorn","info@proef.nl","mail","https://proef.nl","2026-12-18","benaderd","2027-01-14","Herinnering","2027-01-24","","S","Live muziek op zondag"',
    '"oud-huis","","","Het Oude Huis","cafe","horeca","Apeldoorn","","","https://oud.nl","2026-12-17","afgewezen","","","","","C","Dichtgezet"',
    '"dicht-cafe","","","Dicht Café","cafe","horeca","Apeldoorn","","","https://dicht.nl","2026-12-18","gesloten","","","","","C","Gesloten"',
    ...Array.from({ length: 250 }, (_, i) => `"plek-${i}","","","Plek ${i}, Proefstad","restaurant","horeca","Proefstad","info@plek${i}.nl","mail","https://plek${i}.nl","2026-12-18","nieuw","","","","","${'SAB'[i % 3]}","Reden ${i}"`),
  ].join('\n') + '\n',
  // De kaart: verzonnen punten in de Noordzee, rond een verzonnen plaats. Een paar met een adres, de rest in het midden van de plaats.
  'teams/groovy/plekken-geo.json': JSON.stringify({
    uitleg: 'Proef', bron: 'Proef', centrum: { naam: 'Proefstad', lat: 53.6, lon: 3.6 }, bijgewerkt: '2026-12-18 12:00',
    plekken: Object.fromEntries([
      ['cafe-proef', { lat: 53.601, lon: 3.598, precisie: 'adres', km: 0.4, woonplaats: 'Apeldoorn', zoek: 'x' }],
      ['oud-huis', { lat: 53.605, lon: 3.594, precisie: 'adres', km: 0.8, woonplaats: 'Apeldoorn', zoek: 'x' }],
      ...Array.from({ length: 250 }, (_, i) => [`plek-${i}`, i < 5
        ? { lat: 53.64 + i * 0.002, lon: 3.68 + i * 0.003, precisie: 'adres', km: 6.8, woonplaats: 'Proefstad', zoek: 'x' }
        : { lat: 53.65, lon: 3.69, precisie: 'plaats', km: 7.6, woonplaats: 'Proefstad', zoek: 'x' }]),
    ]),
  }),
  'teams/groovy/witte-vlekken.json': JSON.stringify({ uitleg: 'Proef', straal_km: 30, vlekken: [{ naam: 'Leegdorp', gemeente: 'Proef', provincie: 'Gelderland', lat: 53.7, lon: 3.5, km: 12.9, adressen: 900 }], woonplaatsen_binnen_straal: 1 }),
  'teams/groovy/keuze.json': JSON.stringify({ week: '2026-W53', plekken: [{ id: 'plek-1', nummer: 1, reden: 'Proefreden voor de keuze' }] }),
  // Het scoutrapport: twee uitgelicht (één met concept, één met een foto die niet laadt), één ook gekozen, en een eerdere week.
  'teams/groovy/scout/2026-W53.json': JSON.stringify({
    week: '2026-W53', datum: '2026-12-30T10:21:00+01:00', titel: 'Proefkop van de week', inleiding: 'Proefinleiding.', hoe_ik_koos: 'Proef: zo koos ik.',
    uitgelicht: [
      { id: 'plek-2', omschrijving: 'Proefomschrijving twee.', in_het_kort: 'Proef in het kort.', waarom_nu: 'Proef waarom nu.', kans: 4, kans_woord: 'groot', past: 'goed', kanaal: 'mail', kanaal_reden: 'Proefreden mail.', fotos: [], gasten: ['Proefgast.'], gasten_bron: 'Proefbron.', twijfels: ['Proeftwijfel.'], concept: '2099-01-01-proef' },
      { id: 'plek-3', omschrijving: 'Proefomschrijving drie.', waarom_nu: 'Proef nu.', kans: 2, kanaal: 'dm-instagram', kanaal_reden: 'Proefreden DM.', fotos: [{ url: 'https://voorbeeld.invalid/kapot.jpg', bron: 'https://voorbeeld.invalid/', onderschrift: 'Proeffoto die niet laadt' }], concept: '' },
    ],
    overig: [{ id: 'plek-4', reden: 'Proefreden ook gekozen.', kanaal: 'formulier' }],
  }),
  'teams/groovy/scout/2026-W52.json': JSON.stringify({ week: '2026-W52', datum: '2026-12-23T10:21:00+01:00', inleiding: 'Eerdere proefweek.', uitgelicht: [], overig: [{ id: 'plek-5', reden: 'Eerder gekozen.' }] }),
  'teams/bouwer/stand.md': '# Stand van de bouwer\n',
  'teams/bouwer/verwerkt.json': JSON.stringify({ postvak: {} }),
}));

let teller = 0;
const shaVan = new Map();
const sha = (pad) => { if (!shaVan.has(pad)) shaVan.set(pad, String(++teller).padStart(40, '0')); return shaVan.get(pad); };
const geschreven = [];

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
      bestanden.set(pad, Buffer.from(body.content, 'base64').toString('utf8'));
      shaVan.delete(pad);
      geschreven.push(pad);
      return json(201, { content: { path: pad, sha: sha(pad) } });
    }
    if (!bestanden.has(pad)) return json(404, { message: 'Not Found' });
    return json(200, { sha: sha(pad), content: Buffer.from(bestanden.get(pad)).toString('base64') });
  }
  return json(404, { message: 'Not Found' });
}

// ---------- de app serveren ----------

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
const basis = `http://127.0.0.1:${server.address().port}`;

// ---------- de test ----------

const { chromium } = laadPlaywright();
const browser = await chromium.launch({ executablePath: vindChrome(), headless: true });
const fouten = [];
let stap = 'starten';
const SCHERMEN = process.env.SCHERMEN;
if (SCHERMEN) mkdirSync(SCHERMEN, { recursive: true });
let nr = 0;
const foto = async (page, naam) => { if (SCHERMEN) await page.screenshot({ path: join(SCHERMEN, `${String(++nr).padStart(2, '0')}-${naam}.png`) }); };
try {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 860 } });
  await context.addInitScript(() => {
    localStorage.setItem('sb:instellingen', JSON.stringify({ token: 'proef', owner: 'hazetom', repo: 'Superblaze', branch: 'main' }));
  });
  await context.route('https://api.github.com/**', github);
  // De ondergrond van de kaart komt in de test nergens vandaan: zo testen we ook wat je dan ziet.
  await context.route('https://service.pdok.nl/**', (r) => r.abort());
  await context.route('https://voorbeeld.invalid/**', (r) => r.abort());
  // De siterepo van ParfumPicker: de backlog staat er, de wijzigingen nog niet.
  await context.route('https://raw.githubusercontent.com/**', (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.endsWith('/docs/backlog.md')) return route.fulfill({ status: 200, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: '# Backlog\n\n| # | Idee | Impact | Zekerheid | Moeite |\n| --- | --- | --- | --- | --- |\n| 1 | Proefidee voor Valentijn | 5 | 4 | 2 |\n' });
    return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '404: Not Found' });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => fouten.push(`fout in de pagina: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/^https:\/\/(service\.pdok\.nl|voorbeeld\.invalid|raw\.githubusercontent\.com)\//.test(m.location().url)) fouten.push(`console: ${m.text()}`); });

  stap = 'Home';
  await page.goto(`${basis}/#/`);
  await page.getByText('Groovy', { exact: true }).first().waitFor({ timeout: 15000 });
  await page.getByText('Bouwer', { exact: true }).first().waitFor({ timeout: 5000 });
  await foto(page, 'home');

  stap = 'kanaal #vragen';
  await page.goto(`${basis}/#/t/groovy/k/vragen`);
  await page.getByText('Proefvraag').first().waitFor({ timeout: 10000 });
  await page.getByText('antwoordt binnen een paar minuten').first().waitFor({ timeout: 5000 });

  stap = 'bericht sturen';
  await page.getByPlaceholder('Bericht aan Groovy in #vragen').fill('Hoe staat het ervoor?');
  await page.locator('.schrijfvak').getByRole('button', { name: 'Stuur', exact: true }).click();
  await page.getByText('Groovy leest het, antwoord binnen een paar minuten.').first().waitFor({ timeout: 10000 });
  await page.locator('.leest').first().waitFor({ timeout: 5000 });
  await page.getByText('Groovy leest het nu, via de snelle lijn').first().waitFor({ timeout: 5000 });
  await foto(page, 'leest-het');
  const postvak = geschreven.find((p) => p.startsWith('teams/groovy/postvak/'));
  if (!postvak) throw new Error('het bericht kwam niet in het postvak');
  const bericht = JSON.parse(bestanden.get(postvak));
  if (bericht.soort !== 'bericht' || bericht.kanaal !== 'vragen' || bericht.van !== 'tom') throw new Error(`het bericht klopt niet: ${JSON.stringify(bericht)}`);

  stap = 'antwoord komt binnen';
  bestanden.set('teams/groovy/verwerkt.json', JSON.stringify({ postvak: { [bericht.id]: iso(new Date()) } }));
  shaVan.delete('teams/groovy/verwerkt.json');
  await page.locator('.leest').first().waitFor({ state: 'detached', timeout: 30000 });

  stap = '#te-versturen';
  await page.goto(`${basis}/#/t/groovy/k/te-versturen`);
  await page.getByText('Open in Gmail').first().waitFor({ timeout: 10000 });
  await foto(page, 'te-versturen');

  stap = 'Pijplijn';
  await page.goto(`${basis}/#/t/groovy/tab/pijplijn`);
  await page.getByText('250 plekken uit het onderzoek nog niet benaderd, 1 gesloten').waitFor({ timeout: 10000 });
  if (await page.locator('.pijp-kaart').count() !== 2) fouten.push(`Pijplijn: ${await page.locator('.pijp-kaart').count()} kaarten in plaats van 2`);
  await foto(page, 'pijplijn');

  stap = 'Contacten';
  await page.goto(`${basis}/#/t/groovy/tab/contacten`);
  await page.getByRole('button', { name: 'Lopend (2)' }).waitFor({ timeout: 10000 });
  if (await page.locator('.contacten tbody tr').count() !== 2) fouten.push('Contacten: Lopend toont niet 2 plekken');
  await page.getByRole('button', { name: 'Tier S (85)' }).click();
  if (await page.locator('.contacten tbody tr').count() !== 85) fouten.push('Contacten: Tier S toont niet 85 plekken');
  await page.getByRole('button', { name: 'Alles (253)' }).click();
  await page.getByText('De eerste 200 van 253. Zoek om de rest te vinden.').waitFor({ timeout: 5000 });
  await page.getByPlaceholder('Zoek').fill('plek 249,');
  if (await page.locator('.contacten tbody tr').count() !== 1) fouten.push('Contacten: zoeken op plek 249 vindt niet 1 plek');
  await foto(page, 'contacten');

  stap = 'Cijfers';
  await page.goto(`${basis}/#/t/coda/tab/cijfers`);
  await page.getByText('2 van 10').waitFor({ timeout: 10000 });
  await page.getByText('Per segment en variant').waitFor({ timeout: 5000 });
  if (await page.locator('.cijfer-tegel').count() !== 3) fouten.push('Cijfers: niet 3 tegels');
  if (await page.locator('.seg-spoor').count() !== 2) fouten.push('Cijfers: niet 2 sporen');
  if ((await page.locator('.seg-spoor .vb-kop').allTextContents()).join(',') !== 'Artiest,Componist') fouten.push('Cijfers: sporen niet in de volgorde artiest, componist');
  if (await page.locator('td.waarschuw').count() !== 1) fouten.push('Cijfers: de stopregel is niet 1 keer gemarkeerd');
  await page.getByText('nog niet', { exact: true }).waitFor({ timeout: 5000 });
  await page.getByText('Proefopmerking').waitFor({ timeout: 5000 });
  const totaal = await page.locator('.seg-spoor').last().locator('tr.totaal td').allTextContents();
  if (totaal.slice(0, 5).join('|') !== 'Totaal||5|2|40%') fouten.push(`Cijfers: totaal componist klopt niet: ${totaal.join('|')}`);
  await foto(page, 'cijfers');

  stap = 'Coda, #te-versturen';
  await page.goto(`${basis}/#/t/coda/k/te-versturen`);
  await page.getByText('COMPONIST · GAMESTUDIO · MOMENT', { exact: false }).first().waitFor({ timeout: 10000 });

  stap = 'Kaart';
  const postvakVan = (soort) => geschreven.filter((p) => p.startsWith('teams/groovy/postvak/')).map((p) => JSON.parse(bestanden.get(p))).filter((b) => b.soort === soort);
  await page.goto(`${basis}/#/t/groovy/tab/kaart`);
  await page.locator('.kr-rij').first().waitFor({ timeout: 15000 });
  await page.getByText('De ondergrond laadt niet. De pins werken gewoon.').waitFor({ timeout: 15000 });
  if (!(await page.locator('.kl-vlekgroep').count())) fouten.push('Kaart: de witte vlek staat niet op de kaart');
  await foto(page, 'kaart');
  await page.getByRole('button', { name: /^Te doen voor jou/ }).click();
  if (await page.locator('.kr-rij').count() !== 1) fouten.push('Kaart: Te doen voor jou toont niet 1 plek');
  await page.locator('.kr-rij').first().click();
  await page.getByRole('button', { name: 'Ik heb hem verstuurd' }).click();
  await page.getByText('Opgeslagen.', { exact: false }).first().waitFor({ timeout: 10000 });
  const status = postvakVan('concept-status')[0];
  if (!status || status.op !== 'teams/groovy/te-versturen/2099-01-01-proef.md' || status.status !== 'verstuurd') fouten.push(`Kaart: verstuurd klopt niet: ${JSON.stringify(status)}`);
  stap = 'Kaart, keuze van Groovy';
  await page.getByRole('button', { name: /Lijst/ }).first().click();
  await page.getByRole('button', { name: /^Keuze van Groovy/ }).click();
  await page.locator('.kr-rij').first().click();
  await page.locator('.kr-keuze', { hasText: 'Proefreden voor de keuze' }).waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Schrijf een bericht' }).click();
  await page.getByText('Groovy maakt een bericht voor deze plek').waitFor({ timeout: 10000 });
  await page.locator('#kr-notitie').fill('Proefnotitie');
  await page.getByRole('button', { name: 'Bewaar notitie' }).click();
  await page.getByText('Notitie: Proefnotitie').waitFor({ timeout: 10000 });
  const plek = postvakVan('plek');
  if (!plek.some((b) => b.contact === 'plek-1' && b.actie === 'benaderen')) fouten.push(`Kaart: opdracht niet in het postvak: ${JSON.stringify(plek)}`);
  if (!plek.some((b) => b.contact === 'plek-1' && b.actie === 'notitie' && b.tekst === 'Proefnotitie')) fouten.push('Kaart: notitie niet in het postvak');
  await foto(page, 'kaart-plek');
  stap = 'Kaart, zoeken';
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Alles/ }).click();
  await page.getByPlaceholder('Zoek op naam, plaats of soort').fill('plek 249,');
  if (await page.locator('.kr-rij').count() !== 1) fouten.push('Kaart: zoeken op plek 249 vindt niet 1 plek');

  stap = 'Kaart op de telefoon';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.kr-rij').first().click();
  await page.locator('.kr-plek').waitFor({ timeout: 5000 });
  if (await page.locator('.kr-plek').evaluate((e) => getComputedStyle(e).position) !== 'fixed') fouten.push('Kaart: op de telefoon opent een plek niet als onderkaart');
  await foto(page, 'kaart-telefoon');
  await page.getByRole('button', { name: /Lijst/ }).first().click();
  await page.setViewportSize({ width: 1280, height: 860 });

  stap = 'Scoutrapport';
  const sub = (t) => { stap = `Scoutrapport: ${t}`; };
  await page.goto(`${basis}/#/t/groovy/tab/scoutrapport`);
  await page.locator('.sc-kaart').first().waitFor({ timeout: 10000 });
  await page.getByText('Proefkop van de week').waitFor({ timeout: 5000 });
  if (await page.locator('.sc-kaart').count() !== 2) fouten.push('Scoutrapport: niet 2 uitgelichte plekken');
  if (await page.locator('.sc-rij').count() !== 1) fouten.push('Scoutrapport: niet 1 plek bij Ook gekozen');
  sub('foto die niet laadt');
  await page.locator('.sc-foto.tint', { hasText: 'Proeffoto die niet laadt' }).waitFor({ timeout: 10000 });
  sub('Nu uitvoeren onderaan');
  await page.locator('.sc-uitvoeren').waitFor({ timeout: 5000 });
  await foto(page, 'scoutrapport');
  const kaart1 = page.locator('.sc-kaart').nth(0);
  // Het concept van plek-2 is op de kaart al als verstuurd gemarkeerd: dat toont het rapport ook.
  await kaart1.locator('.sc-gekozen', { hasText: 'Je hebt het bericht verstuurd' }).waitFor({ timeout: 5000 });
  const kaart2 = page.locator('.sc-kaart').nth(1);
  sub('anders');
  await kaart2.getByRole('button', { name: 'Anders' }).click();
  await kaart2.getByLabel('Wat wil je anders?').fill('Proef: liever een mail');
  await kaart2.getByRole('button', { name: 'Geef door' }).click();
  await kaart2.locator('.sc-gekozen', { hasText: 'Proef: liever een mail' }).waitFor({ timeout: 10000 });
  const anders = postvakVan('plek').find((b) => b.actie === 'anders');
  if (!anders || anders.contact !== 'plek-3' || anders.week !== '2026-W53' || anders.tekst !== 'Proef: liever een mail') fouten.push(`Scoutrapport: anders klopt niet: ${JSON.stringify(anders)}`);
  sub('ongedaan en overslaan');
  await kaart2.getByRole('button', { name: 'Ongedaan' }).click();
  await kaart2.getByRole('button', { name: 'Overslaan' }).click();
  await kaart2.locator('.sc-gekozen', { hasText: 'Je slaat deze plek over' }).waitFor({ timeout: 10000 });
  if (!postvakVan('plek').some((b) => b.contact === 'plek-3' && b.actie === 'overslaan' && !b.waarde)) fouten.push('Scoutrapport: overslaan niet in het postvak');
  stap = 'Scoutrapport, één plek';
  await kaart1.getByRole('link', { name: 'Hele rapport' }).click();
  await page.locator('.sc-plekpagina').waitFor({ timeout: 5000 });
  await page.getByText('Proeftwijfel.').waitFor({ timeout: 5000 });
  await page.getByRole('link', { name: 'Volgende plek' }).click();
  await page.locator('.sc-plekpagina h1', { hasText: 'Plek 3' }).waitFor({ timeout: 5000 });
  await page.getByRole('link', { name: /Scoutrapport week 53/ }).click();
  await page.getByLabel('Kies een week').selectOption('2026-W52');
  await page.getByText('Eerder gekozen.').waitFor({ timeout: 5000 });
  stap = 'Scoutrapport op de telefoon';
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto(`${basis}/#/t/groovy/tab/scoutrapport/2026-W53/plek-2`);
  await page.locator('.sc-plekpagina').waitFor({ timeout: 5000 });
  if (await page.evaluate(() => document.documentElement.scrollWidth) > 412) fouten.push('Scoutrapport: op de telefoon is de pagina breder dan het scherm');
  await foto(page, 'scoutrapport-telefoon');
  await page.setViewportSize({ width: 1280, height: 860 });

  stap = 'Iris: weekrapport';
  await page.goto(`${basis}/#/t/iris/tab/weekrapport`);
  await page.getByText('Weekrapport week 52').waitFor({ timeout: 10000 });
  await page.getByText('Proeftekst van week 52').waitFor({ timeout: 5000 });
  if (await page.locator('.wr-tegel').count() !== 5) fouten.push('Weekrapport: niet 5 tegels');
  if (await page.locator('.wr-tegel svg.wr-lijn').count() !== 4) fouten.push(`Weekrapport: niet 4 grafiekjes (commissie heeft geen cijfers): ${await page.locator('.wr-tegel svg.wr-lijn').count()}`);
  if (!(await page.locator('.wr-tegel.hoofd .wr-getal').textContent()).includes('4,2')) fouten.push('Weekrapport: het hoofdcijfer toont geen 4,2');
  await page.getByText('+52 op vorige week').waitFor({ timeout: 5000 });
  await foto(page, 'iris-weekrapport');
  await page.getByText('‹ Week 51').click();
  await page.getByText('Eerste week').waitFor({ timeout: 5000 });
  if (await page.locator('.wr-tegel svg.wr-lijn').count() !== 0) fouten.push('Weekrapport week 51: een grafiekje bij één week');
  await page.setViewportSize({ width: 412, height: 860 });
  await page.goto(`${basis}/#/t/iris/tab/weekrapport/2026-W52`);
  await page.getByText('Proeftekst van week 52').waitFor({ timeout: 5000 });
  if (await page.evaluate(() => document.documentElement.scrollWidth) > 412) fouten.push('Weekrapport: op de telefoon is de pagina breder dan het scherm');
  await foto(page, 'iris-weekrapport-telefoon');
  await page.setViewportSize({ width: 1280, height: 860 });

  stap = 'Iris: backlog en wijzigingen';
  await page.goto(`${basis}/#/t/iris/tab/backlog`);
  await page.getByText('Proefidee voor Valentijn').waitFor({ timeout: 10000 });
  await foto(page, 'iris-backlog');
  await page.goto(`${basis}/#/t/iris/tab/wijzigingen`);
  await page.getByText('Nog geen wijzigingen').waitFor({ timeout: 10000 });

  stap = 'Iris: ingetrokken besluit';
  await page.goto(`${basis}/#/t/iris/k/besluiten`);
  await page.getByText('Niet meer nodig: Iris trok dit in').waitFor({ timeout: 10000 });
  if (await page.locator('.antwoord-form').count() !== 1) fouten.push(`Iris: niet precies 1 open besluit met knoppen (${await page.locator('.antwoord-form').count()})`);
  await foto(page, 'iris-besluiten');

  stap = '#bouwen';
  await page.goto(`${basis}/#/t/bouwer/k/bouwen`);
  await page.getByPlaceholder('Bericht aan Bouwer in #bouwen').waitFor({ timeout: 10000 });
  await foto(page, 'bouwen');

  stap = 'Instellingen';
  await page.goto(`${basis}/#/instellingen`);
  await page.getByText('Snelle lijn', { exact: true }).first().waitFor({ timeout: 10000 });
  await page.getByText('Vaste runs via GitHub').first().waitFor({ timeout: 5000 });
  await page.getByText('Snelle lijn', { exact: true }).first().scrollIntoViewIfNeeded();
  await foto(page, 'instellingen');
} catch (e) {
  fouten.unshift(`${stap}: ${e.message.split('\n')[0]}`);
} finally {
  await browser.close();
  server.close();
}

if (fouten.length) {
  console.error('Rooktest mislukt:');
  for (const f of fouten) console.error(`- ${f}`);
  process.exit(1);
}
console.log('Rooktest geslaagd: Home, een kanaal, een bericht met snel antwoord, concepten, Pijplijn, Contacten, Cijfers, de Kaart (ook op de telefoon), het Scoutrapport, het Weekrapport, de Backlog en Wijzigingen van Iris, een ingetrokken besluit, #bouwen en Instellingen werken.');
