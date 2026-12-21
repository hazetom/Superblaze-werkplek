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


// Voorbeeldreeks van Iris (alleen voor deze test): vijf weken, markeringen in twee weken, de nieuwste zonder
// Search Console en AWIN, in week 51 nog geen verkopen en geen test, in week 52 één lopende test.
const okBronnen = { umami: { status: 'ok' }, searchconsole: { status: 'ok', property: 'sc-domain:parfumpicker.nl' }, awin: { status: 'ok' } };
const week = (nr, van, tot, rest) => ({ week: `2026-W${nr}`, gemaakt: `${tot}T20:12:41+01:00`, van, tot, bronnen: okBronnen, content: { gidsen: 6, lijstjes: 6 }, markeringen: [], duiding: {}, ...rest });
const IRIS_REEKS = { weken: [
  week(48, '2026-11-21', '2026-11-27', { vijf: { bezoekers: 60, keuzehulp_start: 20, keuzehulp_uitslag: 10, kliks_per_100: 2, commissie_per_100: null }, zoekmachines: { week: 12, maanden: [{ maand: '2026-10', bezoekers: 30, volledig: true }, { maand: '2026-11', bezoekers: 38, volledig: false, tot: '2026-11-27' }] } }),
  week(49, '2026-11-28', '2026-12-04', { vijf: { bezoekers: 75, keuzehulp_start: 22, keuzehulp_uitslag: 11, kliks_per_100: null, commissie_per_100: null }, zoekmachines: { week: 15, maanden: [{ maand: '2026-11', bezoekers: 40, volledig: true }, { maand: '2026-12', bezoekers: 10, volledig: false, tot: '2026-12-04' }] } }),
  week(50, '2026-12-05', '2026-12-11', { vijf: { bezoekers: 70, keuzehulp_start: 24, keuzehulp_uitslag: 12, kliks_per_100: 2.5, commissie_per_100: null }, zoekmachines: { week: 14, maanden: [{ maand: '2026-11', bezoekers: 40, volledig: true }, { maand: '2026-12', bezoekers: 30, volledig: false, tot: '2026-12-11' }] }, markeringen: [{ datum: '2026-12-07', titel: 'Nieuwe knoptekst op de home' }], kliks: { per_plek: { 'uitslag-1': 1, parfum: 1 }, top_paginas: [{ pagina: '/gidsen/parfum-cadeau-kiezen-zonder-kennis/', kliks: 1 }] } }),
  week(51, '2026-12-12', '2026-12-18', {
    vijf: { bezoekers: 80, keuzehulp_start: 25, keuzehulp_uitslag: 12.5, kliks_per_100: 3, commissie_per_100: null },
    vijf_vorige: { bezoekers: 70, keuzehulp_start: 24, keuzehulp_uitslag: 12, kliks_per_100: 2.5, commissie_per_100: null },
    events_maand: { maand: '2026-12', tot: '2026-12-18', aantal: 471, grens: 70000 },
    // Uitslag niet bereikbaar: de stap blijft leeg, en het lek wordt niet over de lege stap heen berekend.
    trechter: { bezoekers: 80, keuzehulp_gestart: 25, uitslag: null, winkelklik: 2, verkopen: 0 },
    trechter_vorige: { bezoekers: 70, keuzehulp_gestart: 24, uitslag: 9, winkelklik: 2, verkopen: 0 },
    zoekmachines: { week: 20, maanden: [{ maand: '2026-11', bezoekers: 40, volledig: true }, { maand: '2026-12', bezoekers: 45, volledig: false, tot: '2026-12-18' }] },
    google: { vertoningen: 900, kliks: 20, positie: 21.2, vorige: { vertoningen: 700, kliks: 18, positie: 22 }, top10: [{ zoekwoord: 'parfum cadeau voor haar', positie: 9.4, verschil: null, kliks: 3, vertoningen: 90 }], bijna_raak: [{ zoekwoord: 'parfum moeder', positie: 12.3, vertoningen: 80, kliks: 0 }] },
    // Een pagina zonder getal bij de kliks mag het blok niet kapot maken.
    kliks: { per_plek: { 'uitslag-1': 2, lijstje: 1 }, top_paginas: [{ pagina: '/gidsen/parfum-cadeau-kiezen-zonder-kennis/', kliks: 2 }, { pagina: '/lijstjes/raar-veld/', kliks: null }] },
    herkomst: { procent: { google: 40, direct: 30, social: 10, ai: 5, overig: 15 }, apparaat: { telefoon: 70, computer: 25, tablet: 5 } },
    tests: [],
  }),
  week(52, '2026-12-19', '2026-12-25', {
    // De deellink van Umami geeft de eigenschappen van events en de losse events niet. Boven de 70.000 events in december.
    bronnen: { umami: { status: 'ok', via: 'deellink', niet_bereikbaar: ['eigenschappen', 'losse_events'] }, searchconsole: { status: 'geen-sleutel', melding: 'Het geheim SC_SLEUTEL ontbreekt.' }, awin: { status: 'geen-sleutel', melding: 'Het geheim AWIN_API_TOKEN ontbreekt.' } },
    vijf: { bezoekers: 132, keuzehulp_start: 31, keuzehulp_uitslag: 18, kliks_per_100: 4.2, commissie_per_100: null },
    vijf_vorige: { bezoekers: 80, keuzehulp_start: 25, keuzehulp_uitslag: 12.5, kliks_per_100: 3, commissie_per_100: null },
    events_maand: { maand: '2026-12', tot: '2026-12-25', aantal: 71200, grens: 70000 },
    // Winkelkliks komen ook van lijstjes en parfumpagina's: meer dan de uitslag.
    trechter: { bezoekers: 132, keuzehulp_gestart: 41, uitslag: 24, winkelklik: 30, verkopen: null },
    trechter_vorige: { bezoekers: 101, keuzehulp_gestart: 28, uitslag: 15, winkelklik: 3, verkopen: null },
    zoekmachines: { week: 40, maanden: [{ maand: '2026-07', bezoekers: 0, volledig: true }, { maand: '2026-08', bezoekers: 0, volledig: true }, { maand: '2026-09', bezoekers: 0, volledig: true }, { maand: '2026-10', bezoekers: 30, volledig: true }, { maand: '2026-11', bezoekers: 40, volledig: true }, { maand: '2026-12', bezoekers: 55, volledig: false, tot: '2026-12-25' }] },
    google: null,
    kliks: { per_plek: null, top_paginas: null },
    herkomst: { procent: { google: 45, direct: 30, social: 10, ai: 5, overig: 10 }, apparaat: { telefoon: 70, computer: 25, tablet: 5 } },
    tests: [{ naam: 'knoptekst-home', nodig_per_variant: 3600, bezoeken: { a: 400, b: 390 }, kliks: { a: 12, b: 15 }, uitkomst: 'Te vroeg om iets te zeggen: 11 procent van de bezoekers die nodig zijn.' }],
    // Een drukke week: 12 wijzigingen. Het label bij de stip toont er vijf en dan 'en nog 7'.
    markeringen: [{ datum: '2026-12-20', titel: 'Meten van zoekwoorden en antwoorden' }, ...Array.from({ length: 11 }, (_, i) => ({ datum: '2026-12-20', titel: `Proefwijziging ${i + 2}` }))],
    duiding: { doel: 'Proefduiding doel', trechter: 'Proefduiding trechter', wijzigingen: '', google: '', kliks: '', herkomst: '', tests: 'Proefduiding tests' },
  }),
] };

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
  // Het team van Groovy: twee helpers en het coachinglogboek (de verkenner werd deze week vaak ingezet).
  '.claude/agents/groovy-verkenner.md': '---\nname: groovy-verkenner\ndescription: De verkenner van Groovy. Bekijkt één plek voor Groove 21. Schrijft niets en verzint niets. Gebruik hem in de weekrun, één opdracht per plek.\nmodel: haiku\ntools: Read\n---\n\nJe bent de verkenner.\n\n## Lessen van Groovy\n\n- Kijk eerst op de contactpagina.\n',
  '.claude/agents/groovy-radar.md': '---\nname: groovy-radar\ndescription: De radar van Groovy. Zoekt eens per maand evenementen. Gebruik hem in de eerste weekrun van de maand.\nmodel: haiku\ntools: Read\n---\n\nJe bent de radar.\n\n## Lessen van Groovy\n\nNog geen.\n',
  'teams/groovy/coaching.md': '# Coachinglogboek van Groovy\n\n' + [15, 16, 1, 1, 1, 1, 1, 1].map((d) => `- ${iso(new Date(nu.getTime() - d * 86400000)).slice(0, 10)} | groovy-verkenner | plek bekijken | bruikbaar | goed | geen`).join('\n') + '\n',
  // Een besluit met een tekstbijlage: die opent in de werkplek zelf, met de ondertekening op aparte regels.
  'teams/groovy/berichten/2026-01-01T1300-groovy-2.json': JSON.stringify({ id: '2026-01-01T1300-groovy-2', team: 'groovy', kanaal: 'besluiten', soort: 'besluit', datum: iso(gisteren), titel: 'Proefbesluit met voorbeelden', tekst: 'Zie de bijlage.', opties: [{ id: 'a', label: 'Ja' }], als_je_niets_doet: 'Niets.', wacht_op_tom: true, bijlagen: ['teams/groovy/voorstel/voorbeelden.md'] }),
  'teams/groovy/voorstel/voorbeelden.md': '# Voorbeelden\n\nVriendelijke groet,\nTom\nGroove 21 · groove21.nl\n',
  'teams/groovy/stand.md': '# Stand van Groovy\n\nProef.\n',
  'teams/groovy/logboek.md': `- ${iso(gisteren).slice(0, 10)} 23:20 | Proefrun. |\n`,
  'teams/groovy/verwerkt.json': JSON.stringify({ postvak: {} }),
  'teams/groovy/berichten/2026-01-01T1200-groovy-1.json': JSON.stringify({ id: '2026-01-01T1200-groovy-1', team: 'groovy', kanaal: 'vragen', soort: 'vraag', datum: iso(gisteren), titel: 'Proefvraag', tekst: 'Klopt dit?', wacht_op_tom: true }),
  'teams/groovy/te-versturen/2099-01-01-proef.md': '---\nid: 2099-01-01-proef\naan: Secretariaat\norganisatie: Proef\nkanaal: mail\nadres: info@voorbeeld.nl\nbron: https://voorbeeld.nl\nonderwerp: Proef\nsoort: eerste\ncontact: plek-2\nstatus: klaar\ngmail_account: proef@gmail.com\ngmail_concept: 18c2f5a3b4d6e7f8\nversturen_vanaf: 2099-01-05\n---\nHoi,\n\nProef. [Bekijk jullie persoonlijke uitnodiging](https://groove21.nl/kennismaking/?voor=Proef&soort=restaurant&stad=Proefstad&site=voorbeeld.nl)\n',
  'teams/max/stand.md': '# Stand van Max\n',
  // Iris: twee weekrapporten (één cijfer ontbreekt), een besluit dat ze introk en een dat nog open staat.
  'teams/iris/stand.md': '# Stand van Iris\n',
  // Een rapport van vóór de eerste week in de reeks: zonder reeks-item blijft het oude Weekrapport (vijf tegels).
  'teams/iris/weekrapport/2026-W47.md': '---\nweek: 2026-W47\ndatum: 2026-11-21T21:00:00+01:00\ntitel: Nulmeting\nbezoekers: 50\nkeuzehulp_start: 20\nkeuzehulp_uitslag: 10\nkliks_per_100: 3\ncommissie_per_100:\n---\n## Wat ik deed\n\nVoor de reeks.\n',
  'teams/iris/weekrapport/2026-W48.md': '---\nweek: 2026-W48\ndatum: 2026-11-28T21:00:00+01:00\ntitel: Nog maar één volle maand\nbezoekers: 60\nkeuzehulp_start: 20\nkeuzehulp_uitslag: 10\nkliks_per_100: 2\ncommissie_per_100:\n---\n## Samenvatting\n\nProefsamenvatting van week 48.\n\n## Team bijgestuurd\n\nNiemand bijgestuurd.\n',
  'teams/iris/weekrapport/2026-W51.md': '---\nweek: 2026-W51\ndatum: 2026-12-19T21:00:00+01:00\ntitel: Eerste week\nbezoekers: 80\nkeuzehulp_start: 25\nkeuzehulp_uitslag: 12.5\nkliks_per_100: 3\ncommissie_per_100:\n---\n## Samenvatting\n\nProefsamenvatting van week 51.\n\n## De kern\n\nProefkern van week 51.\n\n## Team bijgestuurd\n\nNiemand bijgestuurd.\n',
  'teams/iris/weekrapport/2026-W52.md': '---\nweek: 2026-W52\ndatum: 2026-12-26T21:40:00+01:00\ntitel: Meer mensen halen de uitslag\nbezoekers: 132\nkeuzehulp_start: 31\nkeuzehulp_uitslag: 18\nkliks_per_100: 4.2\ncommissie_per_100:\n---\n## Samenvatting\n\nProefsamenvatting van week 52.\n\n## De kern\n\nProeftekst van week 52.\n\n| Plek | Kliks |\n| --- | --- |\n| uitslag-1 | 4 |\n\n## Verder\n\nProefverder.\n\n## Team bijgestuurd\n\nNiemand bijgestuurd.\n',
  'teams/iris/cijfers.json': JSON.stringify({ bijgewerkt: '2026-12-26T21:40:00+01:00', doel: { label: 'bezoekers uit zoekmachines per maand', huidig: 55, streef: 2500, wanneer: 'half juli 2027' }, cijfers: [] }),
  'teams/iris/cijfers-reeks.json': JSON.stringify(IRIS_REEKS, null, 2),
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
    '"id","naam","functie","organisatie","soort","spoor","plaats","adres","kanaal","bron","datum_gevonden","status","laatste_contact","volgende_stap","volgende_datum","notitie","tier","tier_reden","kennismakingslink"',
    '"cafe-proef","","","Café Proef","cafe","horeca","Apeldoorn","info@proef.nl","mail","https://proef.nl","2026-12-18","benaderd","2027-01-14","Herinnering","2027-01-24","","S","Live muziek op zondag","https://groove21.nl/kennismaking/?voor=Caf%C3%A9+Proef&soort=cafe&stad=Apeldoorn&site=proef.nl"',
    '"oud-huis","","","Het Oude Huis","cafe","horeca","Apeldoorn","","","https://oud.nl","2026-12-17","afgewezen","","","","","C","Dichtgezet",""',
    '"dicht-cafe","","","Dicht Café","cafe","horeca","Apeldoorn","","","https://dicht.nl","2026-12-18","gesloten","","","","","C","Gesloten",""',
    ...Array.from({ length: 250 }, (_, i) => `"plek-${i}","","","Plek ${i}, Proefstad","restaurant","horeca","Proefstad","info@plek${i}.nl","mail","https://plek${i}.nl","2026-12-18","nieuw","","","","","${'SAB'[i % 3]}","Reden ${i}",""`),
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
let page;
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
  page = await context.newPage();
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
  await page.getByText('Verstuur op of na').first().waitFor({ timeout: 5000 });
  if (!(await page.getByRole('link', { name: 'Bekijk hun pagina ↗' }).count())) fouten.push('#te-versturen: geen knop naar hun pagina');

  stap = 'tekstbijlage';
  await page.goto(`${basis}/#/t/groovy/k/besluiten`);
  await page.getByRole('button', { name: /voorbeelden\.md/ }).click();
  await page.locator('.bijlage-inhoud .md').waitFor({ timeout: 10000 });
  if (!(await page.locator('.bijlage-inhoud .md br').count())) fouten.push('Bijlage: de ondertekening staat niet op aparte regels');
  if (!(await page.locator('.bijlage-inhoud').getByText('Groove 21 · groove21.nl').count())) fouten.push('Bijlage: de tekst staat er niet');
  await foto(page, 'bijlage');
  await page.goto(`${basis}/#/t/groovy/k/te-versturen`);
  await page.getByText('Open in Gmail').first().waitFor({ timeout: 10000 });

  stap = 'team van helpers';
  if (await page.locator('.hp-rij').count() !== 0) fouten.push('Team: de helpers staan niet standaard ingeklapt');
  await page.locator('.hp-kop').click();
  if (await page.locator('.hp-rij').count() !== 2) fouten.push(`Team: ${await page.locator('.hp-rij').count()} helpers in plaats van 2`);
  if (!(await page.locator('.hp-icoon').count())) fouten.push('Team: geen icoon bij de rol');
  await page.locator('.hp-rij', { hasText: 'Verkenner' }).click();
  await page.getByText('1 les van Groovy.').waitFor({ timeout: 5000 });
  await page.getByText('Valt op:').waitFor({ timeout: 5000 });
  await page.locator('.hp-rij', { hasText: 'Radar' }).click();
  if (await page.getByText('Valt op:').count()) fouten.push('Team: verbruik van de radar staat er terwijl het niet opvalt');
  await foto(page, 'team');
  await foto(page, 'te-versturen');

  stap = 'Pijplijn';
  await page.goto(`${basis}/#/t/groovy/tab/pijplijn`);
  await page.getByText('250 plekken uit het onderzoek nog niet benaderd, 1 gesloten').waitFor({ timeout: 10000 });
  if (await page.locator('.pijp-kaart').count() !== 2) fouten.push(`Pijplijn: ${await page.locator('.pijp-kaart').count()} kaarten in plaats van 2`);
  if (await page.locator('.pk-pagina a').count() !== 1) fouten.push('Pijplijn: de knop naar hun pagina staat er niet bij Café Proef');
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

  // Kleine controles die op elk scherm gelden: niets breder dan het scherm, geen tekst kleiner dan 12 px.
  const schermControle = async (naam, breedte) => {
    if (await page.evaluate(() => document.documentElement.scrollWidth) > breedte) fouten.push(`${naam}: de pagina is breder dan ${breedte} pixels`);
    const klein = await page.evaluate(() => [...document.querySelectorAll('.db *, .wr *')].filter((e) => {
      const eigen = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
      return eigen && parseFloat(getComputedStyle(e).fontSize) < 12;
    }).map((e) => e.className || e.tagName).slice(0, 5));
    if (klein.length) fouten.push(`${naam}: tekst kleiner dan 12 px in ${klein.join(', ')}`);
    const smal = await page.evaluate(() => [...document.querySelectorAll('.db .wz-lijst summary, .wr-nav select, .wr-nav a')].filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.tagName));
    if (smal.length) fouten.push(`${naam}: tikdoel lager dan 40 pixels: ${smal.join(', ')}`);
  };

  stap = 'Iris: dashboard Cijfers';
  await page.goto(`${basis}/#/t/iris/tab/cijfers`);
  await page.locator('.db-blok').first().waitFor({ timeout: 10000 });
  if (await page.locator('.db-blok').count() !== 7) fouten.push(`Dashboard: ${await page.locator('.db-blok').count()} blokken in plaats van 7`);
  const vragen = await page.locator('.db-vraag').allTextContents();
  if (vragen.join('|') !== 'Halen we het doel?|Waar haken mensen af?|Wat deden onze wijzigingen?|Google|Waar komen de kliks vandaan?|Herkomst en apparaat|Lopende tests') fouten.push(`Dashboard: de blokken kloppen niet: ${vragen.join('|')}`);
  await page.getByText('Week 52', { exact: true }).first().waitFor({ timeout: 5000 });
  await page.locator('.db-mist-lijst', { hasText: 'Search Console: wacht op de sleutel' }).waitFor({ timeout: 5000 });
  if (!(await page.locator('.db-mist-lijst[aria-label="Wat er mist"]').textContent()).includes('AWIN: wacht op de sleutel')) fouten.push('Dashboard: bovenaan staat niet dat AWIN mist');
  const mistTekst = await page.locator('.db-mist-lijst[aria-label="Wat er mist"]').textContent();
  if (!mistTekst.includes('Umami (via de deellink): de eigenschappen van events (zoals de plek van de klik en de antwoorden) en de beste pagina\'s voor winkelkliks zijn niet bereikbaar')) fouten.push(`Dashboard: Wat er mist noemt Umami niet goed: ${mistTekst}`);
  stap = 'Iris: dashboard, events per maand';
  await page.locator('.db-events', { hasText: 'Umami: 71.200 van 100.000 events in december (tot 25 dec)' }).waitFor({ timeout: 5000 });
  await page.locator('.db-waarschuwing', { hasText: 'Umami zit boven de 70.000 events in december' }).waitFor({ timeout: 5000 });
  stap = 'Iris: dashboard, doel';
  if (await page.locator('.db-blok[data-blok=doel] .ring').count() !== 1) fouten.push('Dashboard: geen doelring');
  await page.locator('.db-blok[data-blok=doel]').getByText('40 van 2.500').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=doel]').getByText('Bij deze groei: ongeveer 400 per maand in juli 2027').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=doel]').getByText('Nodig: 68% groei per maand').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=doel]').getByText('Nog weinig gegevens: de prognose kan nog flink schuiven.').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=doel] .db-doel .sub', { hasText: 'november 2026' }).waitFor({ timeout: 5000 });
  const doelAria = await page.locator('.db-blok[data-blok=doel] .gr svg').getAttribute('aria-label');
  if (doelAria.includes('augustus 2026') || doelAria.includes('juli 2026')) fouten.push('Dashboard: maanden voor het eerste bezoek staan in de grafiek');
  if (await page.locator('.db-blok[data-blok=doel] .gr-punt.open').count() !== 1) fouten.push('Dashboard: de lopende maand is niet als open stip getekend');
  if (await page.locator('.db-blok[data-blok=doel] .gr-stip-lijn').count() !== 1) fouten.push('Dashboard: geen stippellijn voor de prognose');
  stap = 'Iris: dashboard, trechter';
  if (await page.locator('.tr-rij.lek').count() !== 1 || await page.locator('.tr-rij.lek').getAttribute('data-stap') !== 'keuzehulp_gestart') fouten.push('Dashboard: het grootste lek is niet de stap naar de keuzehulp (winkelklik boven de uitslag telt niet mee)');
  await page.locator('.db-blok[data-blok=trechter]').getByText('31% van de stap ervoor').waitFor({ timeout: 5000 });
  await page.locator('.tr-rij[data-stap=winkelklik]').getByText('Meer dan de stap ervoor').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=trechter]').getByText('In bezoekers per stap. Winkelkliks komen ook van lijstjes en parfumpagina\'s.').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=trechter]').getByText('Wacht op de sleutel van AWIN').waitFor({ timeout: 5000 });
  stap = 'Iris: dashboard, wijzigingen';
  if (await page.locator('.db-blok[data-blok=wijzigingen] svg[role=img]').count() !== 2) fouten.push('Dashboard: niet 2 grafieken bij de wijzigingen');
  if (await page.locator('.db-blok[data-blok=wijzigingen] .gr-markering').count() !== 4) fouten.push(`Dashboard: niet 4 markeringsstippen (2 weken in 2 grafieken): ${await page.locator('.gr-markering').count()}`);
  if (!(await page.locator('.db-blok[data-blok=wijzigingen] svg[role=img]').nth(1).getAttribute('aria-label')).includes('week 49 geen cijfer')) fouten.push('Dashboard: een week zonder cijfer staat niet als gat in de beschrijving');
  await page.locator('.db-blok[data-blok=wijzigingen] .gr-markering').nth(1).click();
  await page.locator('.gr-tip', { hasText: 'Meten van zoekwoorden en antwoorden' }).waitFor({ timeout: 5000 });
  await page.locator('.gr-tip', { hasText: 'Live 20 dec' }).waitFor({ timeout: 5000 });
  await page.locator('.gr-tip', { hasText: 'en nog 7' }).waitFor({ timeout: 5000 });
  if (await page.locator('.gr-tip', { hasText: 'Proefwijziging 12' }).count()) fouten.push('Dashboard: het label toont meer dan 5 titels');
  const tb = await page.locator('.gr-tip').boundingBox();
  if (tb.x < 0 || tb.x + tb.width > 1280) fouten.push('Dashboard: het label valt buiten het scherm');
  await page.locator('.db-blok[data-blok=wijzigingen]').getByText('Live: 6 gidsen, 6 lijstjes').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=wijzigingen] summary', { hasText: '(13)' }).waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=wijzigingen] .gr-markering').nth(0).click();
  await page.locator('.gr-tip', { hasText: 'Nieuwe knoptekst op de home' }).waitFor({ timeout: 5000 });
  stap = 'Iris: dashboard, zonder meting';
  await page.locator('.db-blok[data-blok=google]').getByText('Wacht op de sleutel van Search Console').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=herkomst]').getByText('▲ 5 punt').first().waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=herkomst]').getByText('▼ 5 punt').first().waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=kliks]').getByText('Niet bereikbaar via de deellink van Umami').first().waitFor({ timeout: 5000 });
  if (await page.locator('.db-blok[data-blok=kliks] .db-mist').count() !== 2) fouten.push('Dashboard: de kliks per plek en de beste pagina\'s tonen niet allebei "niet bereikbaar"');
  if (await page.locator('.db-blok[data-blok=kliks]').getByText(/^0$/).count()) fouten.push('Dashboard: een niet bereikbaar cijfer staat als 0');
  // Zonder Google staat er geen gat: de trechter en de kliks staan naast elkaar, Google is een smalle balk over de volle breedte.
  const [bT, bK, bG, bB] = await Promise.all(['trechter', 'kliks', 'google'].map((k) => page.locator(`.db-blok[data-blok=${k}]`).boundingBox()).concat(page.locator('.db-blokken').boundingBox()));
  if (Math.abs(bT.y - bK.y) > 4) fouten.push('Dashboard 1280: de kliks staan niet naast de trechter');
  if (bG.width < bB.width - 4 || bG.height > 200) fouten.push(`Dashboard 1280: Google zonder cijfers is geen smalle balk (${Math.round(bG.width)} x ${Math.round(bG.height)})`);
  await page.locator('.db-blok[data-blok=herkomst]').getByText('Telefoon').first().waitFor({ timeout: 5000 });
  const tst = page.locator('.db-blok[data-blok=tests]');
  await tst.getByText('11% van de 3.600 bezoeken').waitFor({ timeout: 5000 });
  await tst.getByText('3,8 per 100 bezoeken').waitFor({ timeout: 5000 });
  await tst.getByText('Te vroeg om iets te zeggen').waitFor({ timeout: 5000 });
  const duidingen = await page.locator('.db-duiding').allTextContents();
  if (duidingen.length !== 3 || !duidingen[0].includes('Iris: Proefduiding doel')) fouten.push(`Dashboard: de duiding klopt niet: ${duidingen.join(' / ')}`);
  if (await page.locator('.cijfer-tegel, .seg-spoor').count()) fouten.push('Dashboard: Iris heeft het oude tabblad Cijfers');
  await foto(page, 'iris-dashboard');
  stap = 'Iris: dashboard op de telefoon en tablet';
  await page.setViewportSize({ width: 412, height: 915 });
  await page.locator('.db-blok').first().waitFor({ timeout: 5000 });
  await schermControle('Dashboard 412', 412);
  await page.locator('.db-blok[data-blok=wijzigingen] .gr-markering').nth(1).click();
  const tb2 = await page.locator('.gr-tip').boundingBox();
  if (!tb2 || tb2.x < 0 || tb2.x + tb2.width > 412) fouten.push('Dashboard 412: het label bij een stip valt buiten het scherm');
  await page.locator('.gr-tip').waitFor({ timeout: 3000 });
  await foto(page, 'iris-dashboard-telefoon');
  await page.setViewportSize({ width: 800, height: 900 });
  await schermControle('Dashboard 800', 800);
  await page.setViewportSize({ width: 1280, height: 860 });
  stap = 'Iris: prognose in beide uitkomsten';
  const proef = await page.evaluate(async () => {
    const { prognoseUit } = await import('./js/dashboard.js');
    const vol = (a, b) => [{ maand: '2026-10', bezoekers: a, volledig: true }, { maand: '2026-11', bezoekers: b, volledig: true }];
    const nul = [{ maand: '2026-08', bezoekers: 0, volledig: true }, { maand: '2026-09', bezoekers: 0, volledig: true }, ...vol(100, 200)];
    return {
      snel: prognoseUit(vol(100, 200)).geraakt, traag: prognoseUit(vol(100, 110)).geraakt, een: prognoseUit([{ maand: '2026-11', bezoekers: 5, volledig: true }, { maand: '2026-12', bezoekers: 9, volledig: false }]),
      metNul: prognoseUit(nul).geraakt, metNulWeinig: prognoseUit(nul).weinig, genoeg: prognoseUit(vol(100, 200)).weinig, weinig: prognoseUit(vol(30, 40)).weinig,
    };
  });
  if (proef.snel !== '2027-03' || proef.traag !== null || proef.een !== null) fouten.push(`Dashboard: de prognose klopt niet: ${JSON.stringify(proef)}`);
  if (proef.metNul !== '2027-03' || proef.metNulWeinig !== false || proef.genoeg !== false || proef.weinig !== true) fouten.push(`Dashboard: de prognose met maanden van 0 of weinig gegevens klopt niet: ${JSON.stringify(proef)}`);

  stap = 'Iris: weekrapport';
  const hoogte0 = async (sel) => (await page.locator(sel).first().boundingBox()).y;
  await page.goto(`${basis}/#/t/iris/tab/weekrapport`);
  await page.getByText('Weekrapport week 52').waitFor({ timeout: 10000 });
  await page.getByText('Proefsamenvatting van week 52').waitFor({ timeout: 5000 });
  await page.getByText('Proeftekst van week 52').waitFor({ timeout: 5000 });
  await page.getByText('Proefverder.').waitFor({ timeout: 5000 });
  if (await page.locator('.db-blok').count() !== 7) fouten.push('Weekrapport W52: niet 7 bevroren blokken');
  if (await page.locator('.wr-tegel').count() !== 5) fouten.push(`Weekrapport W52: niet de vijf tegels (${await page.locator('.wr-tegel').count()})`);
  const tegelTekst = await page.locator('.wr-tegels').textContent();
  for (const t of ['132', '+52 op vorige week', '4,2', '+1,2 op vorige week', 'Commissie per 100', 'nog niet']) if (!tegelTekst.includes(t)) fouten.push(`Weekrapport W52: in de tegels ontbreekt "${t}"`);
  const [yTegels, yBlok0] = [await hoogte0('.wr-tegels'), await hoogte0('.db-blok')];
  if (!(yTegels < yBlok0)) fouten.push('Weekrapport W52: de tegels staan niet boven de blokken');
  if (await page.locator('.db-blok[data-blok=doel] .ring').count() !== 0) fouten.push('Weekrapport W52: de ring van nu staat in een bevroren week');
  const hoogte = hoogte0;
  const [ySam, yBlok, yRest] = [await hoogte('.wr-samenvatting'), await hoogte('.db-blok'), await hoogte('.wr-tekst:not(.wr-samenvatting)')];
  if (!(ySam < yBlok && yBlok < yRest)) fouten.push('Weekrapport W52: de volgorde is niet samenvatting, blokken, rest');
  if (await page.locator('.wr-tekst:not(.wr-samenvatting)').getByText('Proefsamenvatting').count()) fouten.push('Weekrapport W52: de samenvatting staat ook in de rest');
  await page.locator('.db-blok[data-blok=trechter]').getByText('Wacht op de sleutel van AWIN').waitFor({ timeout: 5000 });
  await foto(page, 'iris-weekrapport');
  stap = 'Iris: weekrapport W51 is bevroren op week 51';
  await page.getByText('‹ Week 51').click();
  await page.locator('.wr-titel', { hasText: 'Eerste week' }).waitFor({ timeout: 5000 });
  await page.getByText('Proefsamenvatting van week 51').waitFor({ timeout: 5000 });
  if (await page.locator('.db-blok').count() !== 7) fouten.push('Weekrapport W51: niet 7 blokken');
  await page.locator('.db-blok[data-blok=tests]').getByText('Er loopt nu geen test.').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=trechter]').getByText('Nog geen verkopen').waitFor({ timeout: 5000 });
  await page.locator('.tr-rij[data-stap=uitslag]').getByText('Niet bereikbaar bij Umami').waitFor({ timeout: 5000 });
  if (await page.locator('.tr-rij[data-stap=uitslag] .tr-balk').count() !== 1) fouten.push('Weekrapport W51: een niet bereikbare stap heeft een balk van 0');
  await page.locator('.db-events', { hasText: 'Umami: 471 van 100.000 events in december (tot 18 dec)' }).waitFor({ timeout: 5000 });
  if (await page.locator('.db-waarschuwing').count()) fouten.push('Weekrapport W51: een waarschuwing voor events terwijl het ruim onder de grens blijft');
  if (await page.locator('.db-mist-lijst[aria-label="Wat er mist"]').getByText('Umami').count()) fouten.push('Weekrapport W51: Umami staat bij wat er mist terwijl alles bereikbaar was');
  // Blok 5: het verschil met de week ervoor, of nieuw. Een pagina zonder getal blijft heel.
  const k51 = page.locator('.db-blok[data-blok=kliks]');
  await k51.getByText('▲ 1').first().waitFor({ timeout: 5000 });
  await k51.locator('.st-rij', { hasText: 'lijstje' }).getByText('nieuw', { exact: true }).waitFor({ timeout: 5000 });
  await k51.locator('.pg-lijst li', { hasText: 'parfum-cadeau-kiezen' }).getByText('▲ 1').waitFor({ timeout: 5000 });
  await k51.locator('.pg-lijst li', { hasText: 'raar-veld' }).getByText('?', { exact: true }).waitFor({ timeout: 5000 });
  if (await page.locator('.db-kapot').count()) fouten.push('Weekrapport W51: een blok kon niet getekend worden');
  if (await page.locator('.wr-tegel').count() !== 5) fouten.push('Weekrapport W51: niet de vijf tegels');
  await page.locator('.db-blok[data-blok=google]').getByText('parfum cadeau voor haar').waitFor({ timeout: 5000 });
  await page.locator('.db-blok[data-blok=google]').getByText('nieuw', { exact: true }).waitFor({ timeout: 5000 });
  if (await page.locator('.db-blok[data-blok=wijzigingen] .gr-markering').count() !== 2) fouten.push('Weekrapport W51: de markering van week 52 staat er al in');
  if (await page.getByText('Meten van zoekwoorden en antwoorden').count()) fouten.push('Weekrapport W51: toont wat pas in week 52 live ging');
  if (await page.locator('.db-week', { hasText: 'Week 51' }).count() !== 1) fouten.push('Weekrapport W51: de kopregel noemt niet week 51');
  stap = 'Iris: weekrapport zonder reeks-item (W47) en met één volle maand (W48)';
  await page.goto(`${basis}/#/t/iris/tab/weekrapport/2026-W48`);
  await page.locator('.db-blok[data-blok=doel]').getByText('Een prognose kan vanaf twee volle maanden.').waitFor({ timeout: 5000 });
  await page.goto(`${basis}/#/t/iris/tab/weekrapport/2026-W47`);
  await page.getByText('Voor de reeks.').waitFor({ timeout: 5000 });
  if (await page.locator('.wr-tegel').count() !== 5) fouten.push('Weekrapport W47: niet 5 tegels');
  if (await page.locator('.db-blok').count() !== 0) fouten.push('Weekrapport W47: blokken zonder reeks-item');
  if (!(await page.locator('.wr-tegel.hoofd .wr-getal').textContent()).includes('3')) fouten.push('Weekrapport W47: het hoofdcijfer toont geen 3');
  await page.setViewportSize({ width: 412, height: 860 });
  await page.goto(`${basis}/#/t/iris/tab/weekrapport/2026-W52`);
  await page.getByText('Proeftekst van week 52').waitFor({ timeout: 5000 });
  await schermControle('Weekrapport 412', 412);
  await foto(page, 'iris-weekrapport-telefoon');
  await page.setViewportSize({ width: 800, height: 860 });
  await schermControle('Weekrapport 800', 800);
  await page.setViewportSize({ width: 1280, height: 860 });

  // Met SCHERMEN_IRIS=<map> bewaart de test de hele pagina van het dashboard en van het weekrapport op drie breedtes.
  if (process.env.SCHERMEN_IRIS) {
    stap = 'Iris: schermafdrukken';
    mkdirSync(process.env.SCHERMEN_IRIS, { recursive: true });
    for (const [naam, hash] of [['dashboard', 'cijfers'], ['weekrapport', 'weekrapport/2026-W52'], ['weekrapport-w51', 'weekrapport/2026-W51']]) {
      for (const breedte of [412, 800, 1280, 1440]) {
        await page.setViewportSize({ width: breedte, height: 900 });
        await page.goto(`${basis}/#/t/iris/tab/${hash}`);
        await page.locator('.db-blok').first().waitFor({ timeout: 10000 });
        const hoog = await page.evaluate(() => { const b = document.querySelector('.berichten.lees'); return b.scrollHeight - b.clientHeight + innerHeight; });
        await page.setViewportSize({ width: breedte, height: Math.min(8000, hoog + 4) });
        await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
        await page.screenshot({ path: join(process.env.SCHERMEN_IRIS, `${naam}-${breedte}.png`) });
      }
    }
    await page.setViewportSize({ width: 1280, height: 860 });
  }

  stap = 'Iris: een raar veld maakt alleen dat blok kapot';
  {
    const kapot = JSON.parse(JSON.stringify(IRIS_REEKS));
    kapot.weken[kapot.weken.length - 1].tests = 'kapot';
    kapot.weken[kapot.weken.length - 1].herkomst = { procent: { google: {}, direct: 'x' }, apparaat: 7 };
    const heel = bestanden.get('teams/iris/cijfers-reeks.json');
    bestanden.set('teams/iris/cijfers-reeks.json', JSON.stringify(kapot));
    shaVan.delete('teams/iris/cijfers-reeks.json'); // een nieuwe inhoud krijgt een nieuwe sha
    await page.goto(`${basis}/#/t/iris/tab/cijfers`);
    await page.reload();
    await page.locator('.db-blok').first().waitFor({ timeout: 10000 });
    await page.locator('.db-blok[data-blok=tests] .db-kapot', { hasText: 'Dit blok kon niet getekend worden' }).waitFor({ timeout: 5000 });
    if (await page.locator('.db-blok').count() !== 7 || await page.locator('.db-kapot').count() !== 1) fouten.push(`Dashboard met een raar veld: ${await page.locator('.db-kapot').count()} kapotte blokken van ${await page.locator('.db-blok').count()}`);
    await page.locator('.db-blok[data-blok=trechter]').getByText('In bezoekers per stap').waitFor({ timeout: 5000 });
    bestanden.set('teams/iris/cijfers-reeks.json', heel);
    shaVan.delete('teams/iris/cijfers-reeks.json');
    await page.reload();
    await page.locator('.db-blok').first().waitFor({ timeout: 10000 });
  }

  stap = 'Iris: dashboard zonder reeks';
  const reeksTekst = bestanden.get('teams/iris/cijfers-reeks.json');
  bestanden.delete('teams/iris/cijfers-reeks.json');
  await page.goto(`${basis}/#/t/iris/tab/cijfers`);
  await page.reload();
  await page.getByText('Het dashboard vult zich na de eerste weekrun').waitFor({ timeout: 10000 });
  await page.getByText('Het eerste komt na haar weekrun van', { exact: false }).or(page.getByText('De eerste komt na haar weekrun van', { exact: false })).waitFor({ timeout: 5000 });
  if (await page.locator('.db-blok').count() !== 0 || await page.locator('.ring').count() !== 1) fouten.push('Dashboard zonder reeks: wel blokken, of geen doelring');
  await foto(page, 'iris-dashboard-leeg');
  bestanden.set('teams/iris/cijfers-reeks.json', reeksTekst);
  await page.reload();
  await page.locator('.db-blok').first().waitFor({ timeout: 10000 });

  stap = 'Coda: het oude tabblad Cijfers';
  await page.goto(`${basis}/#/t/coda/tab/cijfers`);
  await page.getByText('Per segment en variant').waitFor({ timeout: 10000 });
  if (await page.locator('.db-blok').count() !== 0 || await page.locator('.cijfer-tegel').count() !== 3) fouten.push('Coda: het tabblad Cijfers is veranderd');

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
  if (process.env.DEBUG_TEKST) console.error(await page.locator('main').first().innerText().catch(() => '(geen tekst)'));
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
console.log('Rooktest geslaagd: Home, een kanaal, een bericht met snel antwoord, concepten, Pijplijn, Contacten, Cijfers, de Kaart (ook op de telefoon), het Scoutrapport, het Weekrapport en het dashboard Cijfers van Iris (zeven blokken, ook bevroren in het weekrapport), de Backlog en Wijzigingen van Iris, een ingetrokken besluit, #bouwen en Instellingen werken.');
