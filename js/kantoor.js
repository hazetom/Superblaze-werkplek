// Groovy als boekingskantoor: een menu, een lijst en een dossier, in plaats van kanalen.
// Staat aan met "indeling": "boekingskantoor" in bedrijf.json. De andere teams houden hun kanalen.

import { useState, useEffect, useRef } from '../vendor/hooks.js';
import { html, Bericht, Leeg } from './onderdelen.js';
import { Avatar } from './avatars.js';
import { openPerKanaal, kanaalBerichten } from './model.js';
import { Rail, Schrijfvak, Achter, NuAanDeSlag } from './werkplek.js';
import { Helpers } from './helpers.js';
import { Concepten } from './concepten.js';
import { Tab, TAB_NAAM } from './tabs.js';
import { maakPlekken, zoekTekst } from './kaart-data.js';
import { volgendeRun, runTijd, ritmeTekst, veiligeUrl } from './util.js';
import { Dossier, Stapel, LosConcept, BerichtDetail, Pil } from './dossier.js';
import { vandaagVan, plekBijKey, pijplijnVan, agendaVan, alleBerichten, stapVan, pilVan, plekSub, duurTekst, getalWoord, hoofd, dagKort, STAPPEN } from './vandaag-data.js';

const MENU = [['vandaag', 'Vandaag'], ['kaart', 'Kaart'], ['pijplijn', 'Pijplijn'], ['agenda', 'Agenda'], ['scoutrapport', 'Scoutrapport']];
const VOL = ['kaart', 'scoutrapport'];

export function Kantoor({ team, ctx }) {
  const { model, route } = ctx;
  const c = team.cfg;
  const praat = route.kanaal || route.achter || route.tab === 'praat';
  const scherm = praat ? 'praat' : route.tab || 'vandaag';
  const keus = !praat && !VOL.includes(scherm) ? (route.sub || [])[0] || null : null;
  // Tabs die in bedrijf.json staan en geen eigen plek in het menu hebben, blijven bereikbaar.
  const extra = (c.tabs || []).filter((t) => !MENU.some(([k]) => k === t));
  const n = vandaagVan(team).n;
  const link = (k, l, teller) => html`<a key=${k} class=${scherm === k ? 'aan' : ''} aria-current=${scherm === k ? 'page' : undefined} href=${k === 'vandaag' ? `#/t/${team.id}` : `#/t/${team.id}/tab/${k}`}>
    <span>${l}</span>${teller ? html`<span class="kt-n" aria-label=${`${teller} open`}>${teller}</span>` : null}</a>`;

  let inhoud;
  if (scherm === 'praat') inhoud = html`<${Praat} key=${route.kanaal || route.achter || 'alles'} team=${team} ctx=${ctx} />`;
  else if (scherm === 'vandaag') inhoud = html`<${Vandaag} team=${team} ctx=${ctx} keus=${keus} />`;
  else if (scherm === 'pijplijn') inhoud = html`<${Pijplijn} team=${team} ctx=${ctx} keus=${keus} />`;
  else if (scherm === 'agenda') inhoud = html`<${Agenda} team=${team} ctx=${ctx} keus=${keus} />`;
  else inhoud = html`<div class="kt-vol"><${Tab} naam=${scherm} team=${team} ctx=${ctx} /></div>`;

  return html`<div class=${`werkplek kantoor s-${scherm}${keus ? ' met-keus' : ''}`}>
    <${Rail} model=${model} actief=${team.id} />
    <nav class="kt-menu glas" aria-label="Menu van Groovy">
      <a class="terug mobiel" href="#/">‹ Alle teams</a>
      <div class="kt-titel"><${Avatar} team=${team.id} size=${36} slaapt=${c.status !== 'actief'} /><div><h1>${c.project}</h1><div class="sub">${c.naam}, boekingskantoor</div></div></div>
      <div class="kt-knoppen">
        ${MENU.map(([k, l]) => link(k, l, k === 'vandaag' ? n : 0))}
        ${extra.map((k) => link(k, TAB_NAAM[k] || k))}
        <hr />
        ${link('praat', `Praat met ${c.naam}`)}
      </div>
    </nav>
    ${inhoud}
  </div>`;
}

// ---------- lijst en dossier naast elkaar ----------

// Op een telefoon zie je de lijst of het dossier, op een groter scherm allebei.
function Twee({ lijst, detail, sleutel, terug, terugNaam }) {
  const rechts = useRef(null);
  useEffect(() => { rechts.current?.scrollTo?.({ top: 0 }); }, [sleutel]);
  return html`<main class="kt-lijst glas">${lijst}</main>
    <section class="kt-detail glas" ref=${rechts} aria-label="Gekozen"><a class="terug kt-terug" href=${terug}>‹ ${terugNaam}</a>${detail}</section>`;
}

function Kaartje({ x, aan, href }) {
  return html`<a class=${'kt-k' + (aan ? ' aan' : '')} href=${href} aria-current=${aan ? 'true' : undefined} data-key=${x.key}>
    <span class="kt-kt"><b>${x.naam}</b><span class="sub">${x.regel}</span></span><${Pil} pil=${x.pil} /></a>`;
}

// ---------- Vandaag ----------

function Vandaag({ team, ctx, keus }) {
  const v = vandaagVan(team);
  // Zonder keuze staat het eerste open. Dat blijft staan als Tom het afhandelt, zodat hij de melding nog leest.
  const [begin] = useState(v.items[0]?.key || null);
  const key = keus || begin;
  const naar = (k) => `#/t/${team.id}/tab/vandaag/${encodeURIComponent(k)}`;
  const x = v.items.find((i) => i.key === key);
  const p = x?.plek || (key ? plekBijKey(team, key) : null);
  const b = x?.bericht || (key?.startsWith('b-') ? team.berichten.find((m) => m.id === key.slice(2)) : null);

  let detail;
  if (p) detail = html`<${Dossier} key=${key} p=${p} team=${team} ctx=${ctx} />`;
  else if (b) detail = html`<${BerichtDetail} key=${key} b=${b} pil=${x?.pil} regel=${x?.regel} team=${team} ctx=${ctx} />`;
  else if (x?.concepten) detail = html`<${Stapel} key=${key} x=${x} team=${team} ctx=${ctx} />`;
  else if (x?.concept) detail = html`<${LosConcept} key=${key} x=${x} team=${team} ctx=${ctx} />`;
  else detail = html`<${Leeg} titel=${v.n ? 'Klaar' : 'Niets te doen'} tekst=${v.n ? 'Kies links het volgende.' : 'Alles loopt. Kijk gerust rond in de pijplijn of op de kaart.'} />`;

  const lijst = html`<h2>Vandaag</h2>
    <div class="sub">${v.n ? `${hoofd(getalWoord(v.n))} ${v.n === 1 ? 'ding' : 'dingen'}, ${duurTekst(v.minuten)}` : 'Niets te doen. Alles loopt.'}</div>
    ${v.groepen.map((g) => html`<section key=${g.l}><h3>${g.l}</h3>${g.items.map((i) => html`<${Kaartje} key=${i.key} x=${i} aan=${i.key === key} href=${naar(i.key)} />`)}</section>`)}
    <h3>Loopt vanzelf</h3>
    <div class="sub kt-vanzelf">${v.vanzelf.length ? v.vanzelf.join(' ') : 'Er loopt nog niets.'}</div>`;
  return html`<${Twee} lijst=${lijst} detail=${detail} sleutel=${key} terug=${`#/t/${team.id}`} terugNaam="Vandaag" />`;
}

// ---------- Pijplijn ----------

const STAP_GROEP = [['benaderd', 'stil'], ['gesprek'], ['optie'], ['geboekt'], ['gespeeld']];

function Pijplijn({ team, ctx, keus }) {
  const v = pijplijnVan(team);
  const [stap, setStap] = useState(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState({});
  const zoek = q.trim().toLowerCase();
  const p = keus ? maakPlekken(team).find((x) => x.id === keus) : null;
  const naar = (id) => `#/t/${team.id}/tab/pijplijn/${encodeURIComponent(id)}`;
  const past = (g) => (stap === null ? g.plekken : g.k === 'zet' ? g.plekken.filter((x) => stapVan(x) === stap) : STAP_GROEP[stap].includes(g.k) ? g.plekken : []);
  const kaartje = (x) => html`<${Kaartje} key=${x.id} aan=${x.id === keus} href=${naar(x.id)} x=${{ key: x.id, naam: x.naam, regel: [x.plaats, laatsteRegel(x)].filter(Boolean).join(' · '), pil: x.aanZet ? ['Jij', 'ro'] : pilVan(x) }} />`;
  const gevonden = zoek ? maakPlekken(team).filter((x) => zoekTekst(x).includes(zoek)) : [];
  const groepen = v.groepen.map((g) => ({ ...g, plekken: past(g) })).filter((g) => g.plekken.length);
  const DICHT = ['stil', 'nuniet', 'nooit', 'nee'];

  const lijst = html`<h2>Pijplijn</h2>
    <div class="sub">Iedereen met wie jullie contact hadden. Klik op een stap om te kiezen.</div>
    <div class="kt-stap kies" role="group" aria-label="Kies een stap">${STAPPEN.map((l, i) => html`<button type="button" class=${stap === i ? 'ja' : ''} aria-pressed=${stap === i} onClick=${() => setStap(stap === i ? null : i)}><b>${v.perStap[i]}</b>${l}</button>`)}</div>
    <input type="search" class="kt-zoek" placeholder="Zoek een plek, ook in de database" aria-label="Zoek een plek" value=${q} onInput=${(e) => setQ(e.target.value)} />
    ${zoek ? html`<section><h3>${gevonden.length} gevonden</h3>${gevonden.slice(0, 40).map(kaartje)}${gevonden.length > 40 ? html`<div class="sub">Typ meer letters om verder te zoeken.</div>` : null}</section>`
      : groepen.length ? groepen.map((g) => {
        const dicht = stap === null && DICHT.includes(g.k) && !open[g.k];
        return html`<section key=${g.k}>${DICHT.includes(g.k) && stap === null
          ? html`<button type="button" class="kt-groepkop" aria-expanded=${!dicht} onClick=${() => setOpen({ ...open, [g.k]: dicht })}><span aria-hidden="true">${dicht ? '▸' : '▾'}</span> ${g.l} <span class="sub">${g.plekken.length}</span></button>`
          : html`<h3>${g.l} <span class="sub">${g.plekken.length}</span></h3>`}
          ${dicht ? null : g.plekken.map(kaartje)}</section>`;
      }) : html`<div class="sub kt-vanzelf">${stap === null ? 'Nog niemand benaderd.' : 'Op deze stap staat nu niemand.'}</div>`}`;
  const detail = p ? html`<${Dossier} key=${p.id} p=${p} team=${team} ctx=${ctx} />` : html`<${Leeg} titel="Kies een plek" tekst="Dan zie je hier alles van die plek: de mail, de afspraak en wat er gebeurde." />`;
  return html`<${Twee} lijst=${lijst} detail=${detail} sleutel=${keus} terug=${`#/t/${team.id}/tab/pijplijn`} terugNaam="Pijplijn" />`;
}
const laatsteRegel = (p) => { const v = p.gebeurd[p.gebeurd.length - 1]; return v ? `${v.d}: ${v.t.replace(/ naar \S+@\S+/, '').replace(/^Antwoord: /, '')}` : ''; };

// ---------- Agenda ----------

function Agenda({ team, ctx, keus }) {
  const v = agendaVan(team);
  const [oud, setOud] = useState(false);
  const naar = (k) => `#/t/${team.id}/tab/agenda/${encodeURIComponent(k)}`;
  const alles = [...v.maanden.flatMap((m) => m.items), ...v.geweest];
  const p = keus ? maakPlekken(team).find((x) => x.id === keus) : null;
  const b = !p && keus?.startsWith('b-') ? team.berichten.find((m) => m.id === keus.slice(2)) : null;
  const rij = (x) => {
    const binnen = html`<span class="kt-dag">${dagKort(x.dag).replace(/ \d{4}$/, '')}</span><span class="kt-kt"><b>${x.naam}</b><span class="sub">${x.regel}</span></span><${Pil} pil=${x.pil} />`;
    return x.key ? html`<a class=${'kt-k kt-a' + (x.key === keus ? ' aan' : '')} href=${naar(x.key)}>${binnen}</a>` : html`<div class="kt-k kt-a stil">${binnen}</div>`;
  };
  const lijst = html`<h2>Agenda</h2>
    <div class="sub">Optredens, opties en wat er aankomt. Of de band kan, staat hier niet: dat weet ${team.cfg.naam} niet.</div>
    ${v.dagen ? null : html`<div class="kt-noot">Nog geen optredens of opties. Zegt een plek ja, kies dan bij die plek Optie of Geboekt.</div>`}
    ${v.maanden.map((m) => html`<section key=${m.m}><h3>${m.l}</h3>${m.items.map(rij)}</section>`)}
    ${v.geweest.length ? html`<section><button type="button" class="kt-groepkop" aria-expanded=${oud} onClick=${() => setOud(!oud)}><span aria-hidden="true">${oud ? '▾' : '▸'}</span> Geweest <span class="sub">${v.geweest.length}</span></button>${oud ? v.geweest.map(rij) : null}</section>` : null}`;
  const x = alles.find((i) => i.key === keus);
  const detail = p ? html`<${Dossier} key=${p.id} p=${p} team=${team} ctx=${ctx} />`
    : b ? html`<${BerichtDetail} key=${b.id} b=${b} pil=${x?.pil} regel=${x?.regel} team=${team} ctx=${ctx} />`
    : html`<${Leeg} titel="Kies een dag" tekst="Bij een optreden, een optie of een deadline zie je hier de details." />`;
  return html`<${Twee} lijst=${lijst} detail=${detail} sleutel=${keus} terug=${`#/t/${team.id}/tab/agenda`} terugNaam="Agenda" />`;
}

// ---------- Praat met Groovy ----------

const FILTER_NAAM = { updates: 'Updates', vragen: 'Vragen', besluiten: 'Besluiten', advies: 'Advies', 'te-versturen': 'Berichten', aanvragen: 'Aanvragen', evenementen: 'Evenementen' };

function Praat({ team, ctx }) {
  const c = team.cfg;
  const { route, model } = ctx;
  const kanalen = c.kanalen?.length ? c.kanalen : ['updates', 'vragen', 'besluiten'];
  const kanaal = kanalen.includes(route.kanaal) ? route.kanaal : null;
  const lijst = kanaal ? kanaalBerichten(team, kanaal) : alleBerichten(team, kanalen);
  const namen = new Map(team.contacten.map((r) => [r.id, r.organisatie]));
  const ref = useRef(null);
  const leest = ctx.wacht?.[team.id];
  useEffect(() => { if (ref.current && kanaal !== 'te-versturen') ref.current.scrollTop = ref.current.scrollHeight; }, [kanaal, lijst.length, Boolean(leest)]);
  const v = c.status === 'actief' ? volgendeRun(c.ritme) : null;
  const site = c.link && veiligeUrl(c.link.url);
  const chips = kanalen.filter((k) => openPerKanaal(team, k) || kanaalBerichten(team, k).length || (k === 'te-versturen' && team.concepten.length));

  const midden = route.achter ? html`<${Achter} soort=${route.achter} team=${team} />` : html`<main class="kanaal glas">
    <div class="kanaal-kop"><div><div class="kanaal-naam">Praat met ${c.naam}</div><div class="kanaal-uitleg">Alles wat jullie elkaar schreven. Gaat het over één plek, vraag het dan bij die plek.</div></div></div>
    <div class="kt-chips" role="group" aria-label="Welke berichten">
      <a class=${'pil' + (kanaal ? '' : ' aan')} href=${`#/t/${team.id}/tab/praat`}>Alles</a>
      ${chips.map((k) => { const n = openPerKanaal(team, k); return html`<a key=${k} class=${'pil' + (kanaal === k ? ' aan' : '')} href=${`#/t/${team.id}/k/${k}`}>${FILTER_NAAM[k] || hoofd(k)}${n ? html`<span class="teller">${n}</span>` : null}</a>`; })}
    </div>
    <div class="berichten" ref=${ref}>
      ${lijst.map((b) => html`<div key=${b.id} class="kt-bericht"><${Bericht} team=${team} b=${b} ctx=${ctx} />
        ${b.contact && namen.get(b.contact) ? html`<a class="link" href=${`#/t/${team.id}/tab/pijplijn/${encodeURIComponent(b.contact)}`}>Over ${namen.get(b.contact)} ›</a>` : null}</div>`)}
      ${kanaal === 'te-versturen' ? html`<${Concepten} team=${team} ctx=${ctx} />` : lijst.length ? null : html`<${Leeg} titel="Nog niets hier" tekst=${`${c.naam} zet hier iets neer zodra er iets is.`} />`}
      ${leest ? html`<div class="leest" role="status"><${Avatar} team=${team.id} size=${26} /><span>${c.naam} leest het</span><span class="puntjes" aria-hidden="true"><i></i><i></i><i></i></span></div>` : null}
    </div>
    <${Schrijfvak} team=${team} kanaal=${kanaal || (kanalen.includes('vragen') ? 'vragen' : kanalen[0])} ctx=${ctx} gewoon=${true} />
  </main>`;

  return html`<div class="kt-praat">${midden}
    <aside class="kt-achter glas" aria-label=${`Over ${c.naam}`}>
      <div class="zb-status"><div class="zb-status-kop"><span class=${'stip ' + c.status}></span>${c.status === 'actief' ? 'Actief' : hoofd(c.status)}${c.model ? html`<span class="zb-klein">${c.model}</span>` : null}</div>
        <div class="zb-status-tekst">${c.status === 'actief' ? (v ? `Volgende ronde ${runTijd(v)}` : 'Geen vaste ronde') : (c.statustekst || '')}</div>
        <div class="zb-status-tekst">Ritme: ${ritmeTekst(c.ritme)}</div>
        <${NuAanDeSlag} team=${team} ctx=${ctx} /></div>
      <${Helpers} team=${team} teksten=${model.teksten} />
      <div class="zb-groep"><div class="zb-label">ACHTER DE SCHERMEN</div>
        ${[['logboek', 'Logboek'], ['stand', 'Stand van zaken'], ['besluiten', 'Besluiten']].map(([id, l]) => html`<a class=${'zb-achter' + (route.achter === id ? ' aan' : '')} href=${`#/t/${team.id}/achter/${id}`}>${l}</a>`)}
        ${site ? html`<a class="zb-achter" href=${site} target="_blank" rel="noopener noreferrer">${c.link.label} ↗</a>` : null}</div>
    </aside></div>`;
}
