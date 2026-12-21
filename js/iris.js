// Tabbladen van Iris: het weekrapport (uit haar map in de datarepo), en de backlog en de wijzigingen
// (uit docs/ van de openbare siterepo van ParfumPicker). De app leest alleen; hij schrijft hier niets.

import { useState, useEffect } from '../vendor/hooks.js';
import { html, Md, Leeg } from './onderdelen.js';
import { datum, langeDatum, runTijd, volgendeRun } from './util.js';
import { Blokken, Kopregel, reeksTot } from './dashboard.js';

// ---------- het weekrapport ----------

export const VIJF = [
  { k: 'bezoekers', label: 'Bezoekers', uitleg: 'in de laatste zeven dagen' },
  { k: 'keuzehulp_start', label: 'Start keuzehulp', eenheid: '%', uitleg: 'van de bezoekers' },
  { k: 'keuzehulp_uitslag', label: 'Uitslag gehaald', eenheid: '%', uitleg: 'van de bezoekers' },
  { k: 'kliks_per_100', label: 'Winkelkliks per 100', uitleg: 'bezoekers, het hoofdcijfer', hoofd: true },
  { k: 'commissie_per_100', label: 'Commissie per 100', euro: true, uitleg: 'bezoekers' },
];

export function getal(v) {
  if (v === undefined || v === null) return null;
  const t = String(v).trim().replace(',', '.');
  if (!t || !/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

const nl = (n, max = 1) => n.toLocaleString('nl-NL', { maximumFractionDigits: max });
export function toon(c, n) {
  if (n === null) return 'nog niet';
  if (c.euro) return `€ ${n.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `${nl(n)}${c.eenheid || ''}`;
}

const weekNr = (week) => Number(String(week).split('-W')[1]) || week;
const naarWeek = (team, week) => `#/t/${team.id}/tab/weekrapport/${week}`;

export function Weekrapport({ team, ctx }) {
  const sub = ctx.route.sub || [];
  const lijst = team.weekrapporten || [];
  const r = lijst.find((x) => x.week === sub[0]) || lijst[0];
  if (!r) {
    const run = team.cfg.status === 'actief' ? volgendeRun(team.cfg.ritme) : null;
    return html`<${Leeg} titel="Nog geen weekrapport"
      tekst=${`${team.cfg.naam} schrijft elke week een rapport met de vijf cijfers, wat ze deed en waarom, en wat ze volgende week doet.${run ? ` Het eerste komt na haar weekrun van ${runTijd(run)}.` : ''}`} />`;
  }
  // De weken tot en met deze, oudste eerst, voor de grafiekjes.
  const reeks = lijst.filter((x) => x.week <= r.week).slice(0, 8).reverse();
  const vorige = lijst.find((x) => x.week < r.week) || null;
  const i = lijst.indexOf(r);
  const nieuwer = i > 0 ? lijst[i - 1] : null;
  const ouder = i < lijst.length - 1 ? lijst[i + 1] : null;
  // Heeft de reeks een item voor deze week, dan staan de zeven blokken van het dashboard erin, bevroren op die week.
  const wekenTot = reeksTot(team, r.week);
  const item = wekenTot.length && wekenTot[wekenTot.length - 1].week === r.week ? wekenTot[wekenTot.length - 1] : null;
  const delen = item ? splitsSamenvatting(r.tekst || '') : null;
  return html`<div class="wr">
    <section class="wr-kop">
      <div class="wr-pil" style=${`background:${team.cfg.gloed || '#EEE'}`}>Weekrapport week ${weekNr(r.week)}</div>
      ${r.titel ? html`<h2 class="wr-titel">${r.titel}</h2>` : null}
      ${datum(r.datum) ? html`<div class="sub">Geschreven ${langeDatum(r.datum)}</div>` : null}
    </section>
    ${item ? html`
      ${delen.samenvatting ? html`<article class="wr-tekst wr-samenvatting glas-licht"><${Md} tekst=${delen.samenvatting} /></article>` : null}
      <${Kopregel} team=${team} w=${item} />
      <section class="wr-tegels" aria-label="De vijf cijfers van deze week">
        ${VIJF.map((c) => html`<${Tegel} c=${c} r=${item.vijf && typeof item.vijf === 'object' ? item.vijf : r} vorige=${item.vijf_vorige && typeof item.vijf_vorige === 'object' ? item.vijf_vorige : null} reeks=${wekenTot.slice(-8).map((x) => ({ week: x.week, ...(x.vijf || {}) }))} kleur=${team.cfg.kleur} />`)}
      </section>
      <${Blokken} team=${team} w=${item} weken=${wekenTot} bevroren=${true} />
      ${delen.rest.trim() ? html`<article class="wr-tekst glas-licht"><${Md} tekst=${delen.rest} /></article>` : null}
    ` : html`
      <section class="wr-tegels" aria-label="De vijf cijfers">
        ${VIJF.map((c) => html`<${Tegel} c=${c} r=${r} vorige=${vorige} reeks=${reeks} kleur=${team.cfg.kleur} />`)}
      </section>
      <article class="wr-tekst glas-licht"><${Md} tekst=${r.tekst || ''} /></article>
    `}
    <nav class="wr-nav" aria-label="Andere weken">
      ${ouder ? html`<a class="knop zacht" href=${naarWeek(team, ouder.week)}>‹ Week ${weekNr(ouder.week)}</a>` : html`<span></span>`}
      ${lijst.length > 2 ? html`<select aria-label="Kies een week" value=${r.week} onChange=${(e) => { location.hash = naarWeek(team, e.target.value); }}>
        ${lijst.map((x) => html`<option value=${x.week}>Week ${weekNr(x.week)}${x.titel ? `: ${x.titel}` : ''}</option>`)}
      </select>` : null}
      ${nieuwer ? html`<a class="knop zacht" href=${naarWeek(team, nieuwer.week)}>Week ${weekNr(nieuwer.week)} ›</a>` : html`<span></span>`}
    </nav>
  </div>`;
}

// Knipt de sectie Samenvatting uit de tekst. De rest is alles wat overblijft, in dezelfde volgorde.
export function splitsSamenvatting(tekst) {
  const stukken = String(tekst).split(/^(?=## )/m);
  let samenvatting = '';
  const rest = [];
  for (const st of stukken) {
    if (!samenvatting && /^##\s+samenvatting\s*$/im.test(st.split('\n')[0])) samenvatting = st.trim();
    else rest.push(st);
  }
  return { samenvatting, rest: rest.join('') };
}

function Tegel({ c, r, vorige, reeks, kleur }) {
  const n = getal(r[c.k]);
  const v = vorige ? getal(vorige[c.k]) : null;
  let verschil = null;
  if (n !== null && v !== null) {
    const d = n - v;
    verschil = d === 0 ? 'gelijk aan vorige week' : `${d > 0 ? '+' : '−'}${c.euro ? `€ ${Math.abs(d).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${nl(Math.abs(d))}${c.eenheid ? ' punt' : ''}`} op vorige week`;
  }
  const punten = reeks.map((x) => ({ week: x.week, n: getal(x[c.k]) }));
  return html`<div class=${'wr-tegel glas-licht' + (c.hoofd ? ' hoofd' : '')}>
    <div class="wr-label">${c.label}</div>
    <div class="wr-getal">${toon(c, n)}</div>
    <div class="sub">${c.uitleg}</div>
    <${Lijntje} punten=${punten} kleur=${kleur} c=${c} />
    ${verschil ? html`<div class="wr-verschil">${verschil}</div>` : null}
  </div>`;
}

// Een klein grafiekje over de weken. Een week zonder cijfer laat een gat.
export function Lijntje({ punten, kleur = '#6C4CF1', c }) {
  const met = punten.filter((p) => p.n !== null);
  if (met.length < 2) return html`<div class="wr-lijn leeg-lijn">${met.length ? 'Grafiek vanaf twee weken' : ''}</div>`;
  const B = 140; const H = 36; const m = 4;
  const min = Math.min(...met.map((p) => p.n)); const max = Math.max(...met.map((p) => p.n));
  const x = (i) => (punten.length === 1 ? B / 2 : m + (i * (B - 2 * m)) / (punten.length - 1));
  const y = (n) => (max === min ? H / 2 : H - m - ((n - min) * (H - 2 * m)) / (max - min));
  const stukken = [];
  let huidig = [];
  punten.forEach((p, i) => {
    if (p.n === null) { if (huidig.length) stukken.push(huidig); huidig = []; } else huidig.push(`${x(i).toFixed(1)},${y(p.n).toFixed(1)}`);
  });
  if (huidig.length) stukken.push(huidig);
  const laatste = punten.length - 1;
  const label = `${c.label} per week: ${punten.map((p) => `week ${weekNr(p.week)} ${toon(c, p.n)}`).join(', ')}`;
  return html`<svg class="wr-lijn" viewBox=${`0 0 ${B} ${H}`} width=${B} height=${H} role="img" aria-label=${label}>
    ${stukken.map((s) => (s.length > 1
      ? html`<polyline points=${s.join(' ')} fill="none" stroke=${kleur} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />`
      : html`<circle cx=${s[0].split(',')[0]} cy=${s[0].split(',')[1]} r="2" fill=${kleur} />`))}
    ${punten[laatste].n !== null ? html`<circle cx=${x(laatste)} cy=${y(punten[laatste].n)} r="3.5" fill=${kleur} />` : null}
  </svg>`;
}

// ---------- backlog en wijzigingen uit de siterepo ----------

export const SITE_REPO = 'hazetom/parfumpicker-nl';
export const SITE_DOCS = {
  backlog: { pad: 'docs/backlog.md', titel: 'Backlog', leeg: 'Iris houdt hier haar prioriteiten bij, met impact, zekerheid en moeite. Het bestand staat er nog niet.' },
  wijzigingen: { pad: 'docs/wijzigingen.md', titel: 'Wijzigingen', leeg: 'Elke wijziging aan de site komt hier met één regel te staan. Het bestand staat er nog niet.' },
};

const bewaard = new Map();

async function haalDoc(pad, vers) {
  if (!vers && bewaard.has(pad)) return bewaard.get(pad);
  // De siterepo is openbaar. De minuut erachter omzeilt de cache van een paar minuten bij raw.githubusercontent.com.
  const url = `https://raw.githubusercontent.com/${SITE_REPO}/main/${pad}?m=${Math.floor(Date.now() / 60000)}`;
  let res;
  try {
    res = await fetch(url, { cache: 'no-store' });
  } catch (e) {
    return { fout: 'Geen verbinding met GitHub. Controleer je internet.' };
  }
  const uit = res.ok ? { tekst: await res.text(), opgehaald: new Date() } : res.status === 404 ? { ontbreekt: true } : { fout: `GitHub gaf een fout (${res.status}).` };
  if (!uit.fout) bewaard.set(pad, uit);
  return uit;
}

export function SiteDoc({ naam }) {
  const doc = SITE_DOCS[naam];
  const [stand, setStand] = useState({ bezig: true });
  const laad = (vers) => {
    setStand((s) => ({ ...s, bezig: true }));
    haalDoc(doc.pad, vers).then((u) => setStand({ ...u, bezig: false }));
  };
  useEffect(() => { laad(false); }, [naam]);
  const bron = `https://github.com/${SITE_REPO}/blob/main/${doc.pad}`;
  const voet = html`<div class="sd-voet">
    <span class="sub">${stand.opgehaald ? `Uit de siterepo, opgehaald om ${stand.opgehaald.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}.` : 'Uit de siterepo van ParfumPicker.'}</span>
    <span class="sd-knoppen">
      <button type="button" class="knop zacht" disabled=${stand.bezig} onClick=${() => laad(true)}>${stand.bezig ? 'Laden...' : 'Opnieuw laden'}</button>
      <a class="knop zacht" href=${bron} target="_blank" rel="noopener noreferrer">Op GitHub</a>
    </span>
  </div>`;
  if (stand.bezig && !stand.tekst) return html`<p class="rustig">Laden...</p>`;
  if (stand.ontbreekt) return html`<div><${Leeg} titel=${`Nog geen ${doc.titel.toLowerCase()}`} tekst=${doc.leeg} />${voet}</div>`;
  if (stand.fout) return html`<div><${Leeg} titel="Kon het niet ophalen" tekst=${stand.fout} />${voet}</div>`;
  return html`<div class="sd">
    <article class="sd-tekst glas-licht"><${Md} tekst=${stand.tekst} /></article>
    ${voet}
  </div>`;
}
