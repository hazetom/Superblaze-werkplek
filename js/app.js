// De werkplek van Superblaze: het hoofdbestand.

import { h, render } from '../vendor/preact.js';
import { useState, useEffect, useCallback, useRef } from '../vendor/hooks.js';
import htm from '../vendor/htm.js';
import { GitHub } from './github.js';
import { laadAlles, wisCache, snelleLijn, SNEL } from './model.js';
import { nieuwId, nuIso, bytesToB64, veiligeBestandsnaam, MAX_BIJLAGE } from './util.js';
import { Home } from './home.js';
import { Werkplek } from './werkplek.js';
import { Inloggen, Instellingen } from './instellingen.js';

const html = htm.bind(h);
const OPSLAG = 'sb:instellingen';

function leesInstellingen() {
  try { return JSON.parse(localStorage.getItem(OPSLAG)) || null; } catch (e) { return null; }
}

function bewaarInstellingen(cfg) {
  try {
    if (cfg) localStorage.setItem(OPSLAG, JSON.stringify(cfg));
    else localStorage.removeItem(OPSLAG);
  } catch (e) { /* niet erg */ }
}

function leesRoute() {
  const delen = (location.hash || '#/').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (delen[0] === 't' && delen[1]) {
    if (delen[2] === 'k') return { pagina: 'team', team: delen[1], kanaal: delen[3] || null };
    if (delen[2] === 'tab') return { pagina: 'team', team: delen[1], tab: delen[3] || null, sub: delen.slice(4) };
    if (delen[2] === 'achter') return { pagina: 'team', team: delen[1], achter: delen[3] || 'logboek' };
    return { pagina: 'team', team: delen[1] };
  }
  if (delen[0] === 'instellingen') return { pagina: 'instellingen' };
  return { pagina: 'home' };
}

export function ga(pad) {
  location.hash = pad;
}

// Schrijven gaat één voor één, anders botsen de commits op GitHub.
let wachtrij = Promise.resolve();
function naElkaar(taak) {
  const volgende = wachtrij.then(taak, taak);
  wachtrij = volgende.catch(() => {});
  return volgende;
}

function App() {
  const [cfg, setCfg] = useState(leesInstellingen);
  const [model, setModel] = useState(null);
  const [laden, setLaden] = useState(false);
  const [fout, setFout] = useState(null);
  const [route, setRoute] = useState(leesRoute);
  const [melding, setMelding] = useState(null);
  const [wacht, setWacht] = useState({}); // team -> bericht van Tom waar de snelle lijn op antwoordt
  const ghRef = useRef(null);
  const modelRef = useRef(null);
  modelRef.current = model;

  ghRef.current = cfg ? new GitHub(cfg) : null;

  useEffect(() => {
    const op = () => setRoute(leesRoute());
    window.addEventListener('hashchange', op);
    return () => window.removeEventListener('hashchange', op);
  }, []);

  const herlaad = useCallback(async (stil = false) => {
    const gh = ghRef.current;
    if (!gh) return;
    if (!stil) setLaden(true);
    try {
      const m = await laadAlles(gh);
      setModel(m);
      setFout(null);
    } catch (e) {
      setFout(e.message || String(e));
    } finally {
      setLaden(false);
    }
  }, []);

  useEffect(() => {
    if (!cfg) return undefined;
    herlaad();
    const elke = setInterval(() => { if (document.visibilityState === 'visible') herlaad(true); }, 120000);
    const zicht = () => { if (document.visibilityState === 'visible') herlaad(true); };
    document.addEventListener('visibilitychange', zicht);
    return () => { clearInterval(elke); document.removeEventListener('visibilitychange', zicht); };
  }, [cfg, herlaad]);

  // Wacht Tom op een snel antwoord, ververs dan elke 15 seconden tot het team het bericht verwerkt heeft.
  const wachtend = Object.keys(wacht).length > 0;
  useEffect(() => {
    if (!wachtend) return undefined;
    const elke = setInterval(() => herlaad(true), 15000);
    return () => clearInterval(elke);
  }, [wachtend, herlaad]);

  useEffect(() => {
    if (!model || !wachtend) return;
    const over = {};
    let veranderd = false;
    for (const [teamId, w] of Object.entries(wacht)) {
      const t = model.teams[teamId];
      const maxDuur = (teamId === 'bouwer' ? 35 : 15) * 60000;
      if (!t || t.verwerkt?.[w.id]) { veranderd = true; continue; }
      if (Date.now() - w.sinds > maxDuur) {
        veranderd = true;
        toon(`Nog geen antwoord van ${t.cfg.naam}. Het bericht staat klaar voor de volgende run.`);
        continue;
      }
      over[teamId] = w;
    }
    if (veranderd) setWacht(over);
  }, [model]);

  const toon = useCallback((tekst, soort = 'ok') => {
    setMelding({ tekst, soort });
    setTimeout(() => setMelding(null), 3500);
  }, []);

  // Tom schrijft altijd een nieuw bestand in het postvak van een team.
  // Bijlagen komen eerst in postvak/bijlagen/, daarna het bericht met de paden erin.
  const schrijfPostvak = useCallback((teamId, inhoud, boodschap, bestanden = [], gelukt = 'Opgeslagen. Het team leest het bij de volgende run.') => naElkaar(async () => {
    const gh = ghRef.current;
    const snel = SNEL.includes(inhoud.soort) ? snelleLijn(modelRef.current, teamId) : { aan: false };
    const id = nieuwId(teamId, inhoud.soort);
    const entry = { id, datum: nuIso(), van: 'tom', ...inhoud };
    const pad = `teams/${teamId}/postvak/${id}.json`;
    try {
      if (bestanden.length) {
        const paden = [];
        const gebruikt = new Set();
        for (const f of bestanden) {
          if (f.size > MAX_BIJLAGE) throw new Error(`${f.name} is groter dan 5 MB.`);
          let naam = veiligeBestandsnaam(f.name);
          while (gebruikt.has(naam)) naam = '1-' + naam;
          gebruikt.add(naam);
          const bijlagePad = `teams/${teamId}/postvak/bijlagen/${id}-${naam}`;
          const b64 = bytesToB64(await f.arrayBuffer());
          await schrijfMetHerkansing(gh, bijlagePad, b64, `${boodschap}: bijlage ${naam}`, true);
          paden.push(bijlagePad);
        }
        entry.bijlagen = paden;
      }
      await schrijfMetHerkansing(gh, pad, JSON.stringify(entry, null, 2) + '\n', boodschap);
    } catch (e) {
      toon(e.message || 'Opslaan lukte niet.', 'fout');
      throw e;
    }
    setModel((m) => {
      if (!m || !m.teams[teamId]) return m;
      const t = m.teams[teamId];
      return { ...m, teams: { ...m.teams, [teamId]: { ...t, postvak: [...t.postvak, { ...entry, pad }] } } };
    });
    const naam = modelRef.current?.teams?.[teamId]?.cfg?.naam || teamId;
    if (snel.aan) {
      setWacht((w) => ({ ...w, [teamId]: { id, sinds: Date.now() } }));
      toon(teamId === 'bouwer' ? 'De bouwer leest het. Een kleine wijziging staat meestal binnen een kwartier live.' : `${naam} leest het, antwoord binnen een paar minuten.`);
    } else if (snel.vol) {
      toon(`Opgeslagen. Vandaag gingen er al ${snel.g.per_dag} berichten via de snelle lijn, dus ${naam} leest dit bij de volgende run.`);
    } else {
      toon(gelukt);
    }
    setTimeout(() => herlaad(true), 4000);
    return entry;
  }), [herlaad, toon]);

  // Alleen Tom past bedrijf.json aan, bijvoorbeeld om een team te pauzeren.
  const wijzigBedrijf = useCallback((pasAan, boodschap) => naElkaar(async () => {
    const gh = ghRef.current;
    try {
      const { sha, tekst } = await gh.bestand('bedrijf.json');
      const bedrijf = JSON.parse(tekst);
      pasAan(bedrijf);
      await gh.schrijf('bedrijf.json', JSON.stringify(bedrijf, null, 2) + '\n', boodschap, sha);
      toon('Opgeslagen.');
      await herlaad(true);
    } catch (e) {
      toon(e.message || 'Opslaan lukte niet.', 'fout');
    }
  }), [herlaad, toon]);

  const verbind = (nieuw) => {
    bewaarInstellingen(nieuw);
    setModel(null);
    setCfg(nieuw);
    ga('/');
  };

  const meldAf = () => {
    bewaarInstellingen(null);
    wisCache();
    setModel(null);
    setCfg(null);
    ga('/');
  };

  if (!cfg) return html`<${Achtergrond} /><${Inloggen} onVerbind=${verbind} />`;

  const ctx = { model, gh: ghRef.current, cfg, route, schrijfPostvak, wijzigBedrijf, herlaad, laden, toon, wacht };

  let inhoud;
  if (route.pagina === 'instellingen') inhoud = html`<${Instellingen} ...${ctx} onVerbind=${verbind} onMeldAf=${meldAf} />`;
  else if (!model) inhoud = html`<${Wachten} fout=${fout} laden=${laden} herlaad=${herlaad} />`;
  else if (!model.bedrijf) inhoud = html`<${LegeRepo} model=${model} herlaad=${herlaad} />`;
  else if (route.pagina === 'team' && model.teams[route.team]) inhoud = html`<${Werkplek} ...${ctx} />`;
  else inhoud = html`<${Home} ...${ctx} />`;

  return html`
    <${Achtergrond} gloed=${route.pagina === 'team' ? model?.teams[route.team]?.cfg.gloed : null} />
    ${fout && model ? html`<div class="balk fout" role="alert">${fout} <button class="link" onClick=${() => herlaad()}>Opnieuw</button></div>` : null}
    ${inhoud}
    ${melding ? html`<div class=${'toast ' + melding.soort} role="status">${melding.tekst}</div>` : null}
  `;
}

async function schrijfMetHerkansing(gh, pad, inhoud, boodschap, isB64 = false) {
  const schrijf = () => (isB64 ? gh.schrijfB64(pad, inhoud, boodschap) : gh.schrijf(pad, inhoud, boodschap));
  try {
    return await schrijf();
  } catch (e) {
    if (e.status === 409 || e.status === 422) {
      await new Promise((r) => setTimeout(r, 1200));
      return schrijf();
    }
    throw e;
  }
}

function Achtergrond({ gloed }) {
  return html`<div class="achtergrond" aria-hidden="true">
    <span class="bol b1"></span>
    <span class="bol b2" style=${gloed ? `background:${gloed}` : ''}></span>
    <span class="bol b3"></span>
  </div>`;
}

function Wachten({ fout, laden, herlaad }) {
  return html`<main class="midden">
    <div class="glas kaartje">
      ${fout
        ? html`<h1>Dat lukte niet</h1><p>${fout}</p>
            <div class="knoppen"><button class="knop p" onClick=${() => herlaad()}>Opnieuw</button><a class="knop" href="#/instellingen">Instellingen</a></div>`
        : html`<h1>Even geduld</h1><p>${laden ? 'De werkplek haalt alles op bij GitHub.' : 'Bijna klaar.'}</p>`}
    </div>
  </main>`;
}

function LegeRepo({ model, herlaad }) {
  return html`<main class="midden">
    <div class="glas kaartje">
      <h1>De repo is nog niet ingericht</h1>
      <p>${model.fouten[0] || 'bedrijf.json ontbreekt.'} De werkplek leest de teams uit dat bestand.</p>
      <div class="knoppen"><button class="knop p" onClick=${() => herlaad()}>Opnieuw</button><a class="knop" href="#/instellingen">Instellingen</a></div>
    </div>
  </main>`;
}

render(html`<${App} />`, document.getElementById('app'));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
