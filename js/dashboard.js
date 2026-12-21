// Het dashboard Cijfers van Iris en de zeven blokken die ook in het weekrapport staan (bevroren op een week).
// Alle getallen komen uit cijfers-reeks.json (zie FORMATEN.md, "De cijferreeks"). Een cijfer dat er niet is,
// wordt nooit geschat: er staat wat er mist. De grafieken zijn eigen SVG, zonder bibliotheek.

import { Component } from '../vendor/preact.js';
import { useState, useEffect, useRef } from '../vendor/hooks.js';
import { html, Ring, Leeg } from './onderdelen.js';
import { langeDatum, runTijd, volgendeRun } from './util.js';

// ---------- kleine hulpjes ----------

const isGetal = (v) => typeof v === 'number' && Number.isFinite(v);
const nl = (n, max = 1) => n.toLocaleString('nl-NL', { maximumFractionDigits: max });
const heel = (n) => nl(n, 0);
const MAAND_KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const MAAND_LANG = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const BRON_NAAM = { umami: 'Umami', searchconsole: 'Search Console', awin: 'AWIN' };

export const DOEL_AANTAL = 2500;
export const DOEL_MAAND = '2027-07';
const EVENTS_PLAN = 100000; // het gratis plan van Umami telt tot zoveel events per maand

export const weekNr = (week) => Number(String(week).split('-W')[1]) || week;

// Een datum als "2026-12-19" in gewone woorden, zonder tijdzone-gedoe.
function dagTekst(s, metJaar = false) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  if (!m) return '';
  return `${Number(m[3])} ${metJaar ? MAAND_LANG[Number(m[2]) - 1] : MAAND_KORT[Number(m[2]) - 1]}${metJaar ? ` ${m[1]}` : ''}`;
}

const maandIdx = (m) => { const [j, mm] = String(m).split('-').map(Number); return j * 12 + mm - 1; };
const maandVan = (idx) => `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
const maandNaam = (m) => { const [j, mm] = String(m).split('-').map(Number); return `${MAAND_LANG[mm - 1]} ${j}`; };
const maandKort = (m, metJaar) => { const [j, mm] = String(m).split('-').map(Number); return `${MAAND_KORT[mm - 1]}${metJaar ? ` ${String(j).slice(2)}` : ''}`; };

// ISO-weken: de maandag van een week, en de week bij een maandag.
function maandagVan(week) {
  const [j, w] = String(week).split('-W').map(Number);
  const jan4 = new Date(Date.UTC(j, 0, 4));
  const dag = jan4.getUTCDay() || 7;
  const m = new Date(jan4);
  m.setUTCDate(jan4.getUTCDate() - (dag - 1) + (w - 1) * 7);
  return m;
}
function weekVan(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const j = t.getUTCFullYear();
  const w = Math.ceil(((t - Date.UTC(j, 0, 1)) / 86400000 + 1) / 7);
  return `${j}-W${String(w).padStart(2, '0')}`;
}
const isoDag = (d) => d.toISOString().slice(0, 10);

// Een bron die niet in orde is, als zin voor in een blok. Null als de bron in orde is of niet genoemd wordt.
function bronProbleem(w, bron) {
  const b = w.bronnen?.[bron];
  const naam = BRON_NAAM[bron] || bron;
  if (!b || b.status === 'ok') return null;
  if (b.status === 'geen-sleutel') return `Wacht op de sleutel van ${naam}`;
  if (b.status === 'fout') return `${naam} gaf een fout${b.melding ? `: ${b.melding}` : ''}`;
  return `${naam}: ${b.status}`;
}

// Wat Umami niet gaf, in gewone taal. via is "api-sleutel" of "deellink".
const UMAMI_MIST = {
  bezoekers: 'de bezoekers', events: 'de events', eigenschappen: 'de eigenschappen van events (zoals de plek van de klik en de antwoorden)',
  verwijzers: 'de herkomst', apparaat: 'het apparaat', land: 'het land', paginas: 'de pagina\'s', trechter: 'de trechter',
  losse_events: 'de beste pagina\'s voor winkelkliks',
};
const umamiVia = (w) => { const v = w.bronnen?.umami?.via; return v === 'deellink' ? 'de deellink' : v === 'api-sleutel' ? 'de API-sleutel' : null; };
const nietBereikbaar = (w) => (Array.isArray(w.bronnen?.umami?.niet_bereikbaar) ? w.bronnen.umami.niet_bereikbaar : []);
const viaTekst = (w) => { const v = umamiVia(w); return v ? ` via ${v} van Umami` : ' bij Umami'; };
const nietBereikbaarTekst = (w) => `Niet bereikbaar${viaTekst(w)}`;
const opsomming = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}`);
// Een blok of deel waar Umami niets voor gaf: "niet bereikbaar" als Umami dat zelf meldt, anders de gewone tekst.
const mistOfNiet = (w, sleutels, gewoon) => (sleutels.some((k) => nietBereikbaar(w).includes(k)) ? nietBereikbaarTekst(w) : gewoon);
// Alleen het item van de week ervoor telt als "vorige week".
const vorigeWeek = (w, vorig) => (vorig && vorig.week === weekVan(new Date(maandagVan(w.week).getTime() - 7 * 86400000)) ? vorig : null);

// Een foutvanger per blok: één raar veld maakt niet het hele tabblad wit.
export class Vanger extends Component {
  constructor(props) { super(props); this.state = { fout: false }; }
  componentDidCatch() { this.setState({ fout: true }); }
  componentDidUpdate(vorige) { if (this.state.fout && vorige.sleutel !== this.props.sleutel) this.setState({ fout: false }); }
  render({ children }, { fout }) {
    return fout ? html`<p class="db-mist db-kapot" role="alert">Dit blok kon niet getekend worden.</p>` : children;
  }
}

// Het verschil tegenover een eerder getal, met pijltje en getal, niet alleen met kleur.
// laagIsBeter: bij de positie in Google is een lager getal beter.
export function Verschil({ nu, toen, eenheid = '', laagIsBeter = false, dec = 1, duid = false }) {
  if (!isGetal(nu) || !isGetal(toen)) return null;
  const d = Math.round((nu - toen) * 10 ** dec) / 10 ** dec;
  if (d === 0) return html`<span class="db-vs gelijk">= gelijk</span>`;
  const op = d > 0;
  const goed = laagIsBeter ? !op : op;
  const woord = duid ? (goed ? ' (beter)' : ' (slechter)') : '';
  return html`<span class=${'db-vs ' + (goed ? 'beter' : 'slechter')} aria-label=${`${op ? 'omhoog' : 'omlaag'} ${nl(Math.abs(d), dec)}${eenheid}${woord}`}>${op ? '▲' : '▼'} ${nl(Math.abs(d), dec)}${eenheid}${woord}</span>`;
}

function Mist({ tekst }) {
  return html`<p class="db-mist">${tekst}</p>`;
}

// ---------- de reeks ----------

export function reeksVan(team) {
  return (team.reeks?.weken || []).filter((x) => x && typeof x.week === 'string');
}

// Alle weken tot en met deze, oudste eerst.
export function reeksTot(team, week) {
  return reeksVan(team).filter((x) => x.week <= week);
}

// Per maand de beste waarde: een volle maand gaat voor een lopende, daarna de nieuwste.
export function maandenUit(weken) {
  const m = new Map();
  for (const w of weken) {
    for (const x of w.zoekmachines?.maanden || []) {
      if (!x || !isGetal(x.bezoekers) || !/^\d{4}-\d{2}$/.test(x.maand || '')) continue;
      const nieuw = { maand: x.maand, bezoekers: x.bezoekers, volledig: x.volledig === true, tot: x.tot };
      const oud = m.get(x.maand);
      if (!oud || nieuw.volledig || !oud.volledig) m.set(x.maand, nieuw);
    }
  }
  const lijst = [...m.values()].sort((a, b) => a.maand.localeCompare(b.maand));
  // Maanden voor het eerste bezoek (de site bestond nog niet) laten we weg.
  const eerste = lijst.findIndex((x) => x.bezoekers > 0);
  return eerste < 0 ? [] : lijst.slice(eerste);
}

// De prognose: gemiddelde groei per maand over de laatste hooguit drie volle maanden, doorgetrokken tot het doel.
export function prognoseUit(maanden) {
  // Begin bij de eerste volle maand met bezoekers uit zoekmachines.
  const alleVol = maanden.filter((x) => x.volledig);
  const vol = alleVol.slice(Math.max(0, alleVol.findIndex((x) => x.bezoekers > 0)));
  if (!vol.length || !(vol[0].bezoekers > 0) || vol.length < 2) return null;
  const weinig = vol.reduce((s, x) => s + x.bezoekers, 0) < 100;
  const laatste3 = vol.slice(-3);
  const a = laatste3[0];
  const z = laatste3[laatste3.length - 1];
  const n = maandIdx(z.maand) - maandIdx(a.maand);
  if (n <= 0 || a.bezoekers <= 0) return { geenGroei: true, z, weinig };
  const g = (z.bezoekers / a.bezoekers) ** (1 / n) - 1;
  const stappen = maandIdx(DOEL_MAAND) - maandIdx(z.maand);
  const punten = [];
  let geraakt = null;
  for (let k = 1; k <= stappen; k++) {
    const v = z.bezoekers * (1 + g) ** k;
    punten.push({ maand: maandVan(maandIdx(z.maand) + k), v });
    if (geraakt === null && v >= DOEL_AANTAL) geraakt = maandVan(maandIdx(z.maand) + k);
  }
  const einde = punten.length ? punten[punten.length - 1].v : z.bezoekers;
  let nodig = null;
  if (stappen > 0 && z.bezoekers > 0) nodig = (DOEL_AANTAL / z.bezoekers) ** (1 / stappen) - 1;
  return { g, z, punten, geraakt, einde, nodig, stappen, weinig };
}

// ---------- de grafiek ----------

function mooieMax(v) {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const f = v / p;
  const stap = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((s) => f <= s + 1e-9) || 10;
  return stap * p;
}

function useBreedte(ref) {
  const [b, setB] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const meet = () => setB(Math.max(220, Math.round(el.clientWidth)));
    meet();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(meet);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return b;
}

// Een lijngrafiek met gelijke stappen op de x-as. Tikken of zweven kiest de dichtstbijzijnde stap en toont
// een eigen label met de exacte getallen (title werkt niet op een telefoon). Pijltjes links en rechts werken ook.
// reeksen: [{ naam, kleur, punten: [getal|null], stip?: true, open?: [bool], vol?: [bool] }]
// marks: per stap een lijst met { datum, titel }, getekend als stip op de x-as.
export function Grafiek({ labels, reeksen, doel, marks, tip, aria, hoogte = 180, fmt = heel, klas = '', extra = null }) {
  const wrap = useRef(null);
  const b = useBreedte(wrap);
  const [act, setAct] = useState(null);
  const n = labels.length;
  const L = 42; const R = 22; const T = 16;
  const onder = 30 + (marks ? 20 : 0);
  const W = b - L - R;
  const bodem = hoogte - onder;
  const alle = reeksen.flatMap((r) => r.punten).filter(isGetal);
  if (doel && isGetal(doel.waarde)) alle.push(doel.waarde);
  const ymax = mooieMax(Math.max(0, ...alle));
  const x = (i) => (n <= 1 ? L + W / 2 : L + (i * W) / (n - 1));
  const y = (v) => bodem - (v / ymax) * (bodem - T);
  const stapLabel = Math.max(1, Math.ceil((n * 44) / Math.max(W, 1)));
  const ticks = [0, ymax / 2, ymax];

  const kies = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const i = n <= 1 ? 0 : Math.round(((px - L) * (n - 1)) / W);
    return Math.max(0, Math.min(n - 1, i));
  };
  const toets = (e) => {
    if (e.key === 'Escape') { setAct(null); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const stap = e.key === 'ArrowRight' ? 1 : -1;
    setAct(act === null ? (stap > 0 ? 0 : n - 1) : Math.max(0, Math.min(n - 1, act + stap)));
  };

  const tips = act !== null ? tip(act) : null;
  let tipStijl = '';
  if (tips) {
    const waarden = reeksen.map((r) => r.punten[act]).filter(isGetal);
    const top = waarden.length ? y(Math.max(...waarden)) : bodem / 2;
    const links = Math.max(108, Math.min(b - 108, x(act)));
    tipStijl = top < hoogte / 2
      ? `left:${links}px;top:${top + 16}px`
      : `left:${links}px;top:${top - 12}px;transform:translate(-50%,-100%)`;
  }

  return html`<div class=${'gr ' + klas} ref=${wrap}>
    <svg width=${b} height=${hoogte} viewBox=${`0 0 ${b} ${hoogte}`} role="img" aria-label=${aria} tabindex="0"
      onPointerDown=${(e) => { const i = kies(e); setAct(e.pointerType === 'mouse' ? i : (act === i ? null : i)); }}
      onPointerMove=${(e) => { if (e.pointerType === 'mouse') setAct(kies(e)); }}
      onPointerLeave=${(e) => { if (e.pointerType === 'mouse') setAct(null); }}
      onKeyDown=${toets}>
      ${ticks.map((t) => html`<g>
        <line class="gr-raster" x1=${L} x2=${b - R} y1=${y(t)} y2=${y(t)} />
        <text class="gr-as" x=${L - 6} y=${y(t) + 4} text-anchor="end">${nl(t, t < 10 && t % 1 ? 1 : 0)}</text>
      </g>`)}
      ${doel && isGetal(doel.waarde) ? html`<g>
        <line class="gr-doel" x1=${L} x2=${b - R} y1=${y(doel.waarde)} y2=${y(doel.waarde)} />
        <text class="gr-doeltekst" x=${L + 4} y=${y(doel.waarde) - 5}>${doel.label}</text>
        ${doel.idx !== undefined ? html`<circle class="gr-doelpunt" cx=${x(doel.idx)} cy=${y(doel.waarde)} r="6" />` : null}
      </g>` : null}
      ${act !== null ? html`<line class="gr-gids" x1=${x(act)} x2=${x(act)} y1=${T - 4} y2=${bodem} />` : null}
      ${labels.map((l, i) => ((n - 1 - i) % stapLabel === 0 ? html`<text class="gr-as" x=${x(i)} y=${hoogte - 6} text-anchor="middle">${l}</text>` : null))}
      ${reeksen.map((r) => {
        const stukken = []; let huidig = [];
        r.punten.forEach((v, i) => { if (!isGetal(v)) { if (huidig.length) stukken.push(huidig); huidig = []; } else huidig.push([x(i), y(v), i]); });
        if (huidig.length) stukken.push(huidig);
        return html`<g>
          ${stukken.map((s) => (s.length > 1 ? html`<polyline class=${r.stip ? 'gr-stip-lijn' : 'gr-lijn'} points=${s.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} fill="none" stroke=${r.kleur} />` : null))}
          ${stukken.flat().map(([px, py, i]) => {
            if (r.stip && i !== r.punten.length - 1) return null;
            const open = r.open && r.open[i];
            return html`<circle class=${'gr-punt' + (open ? ' open' : '') + (act === i ? ' act' : '')} cx=${px} cy=${py} r=${act === i ? 6 : 4} stroke=${r.kleur} fill=${open || r.stip ? '#FFFFFF' : r.kleur} />`;
          })}
        </g>`;
      })}
      ${extra ? extra({ x, y, bodem }) : null}
      ${marks ? marks.map((m, i) => (m && m.length ? html`<circle class="gr-markering" data-week=${labels[i]} cx=${x(i)} cy=${bodem + 15} r="6" />` : null)) : null}
    </svg>
    ${tips ? html`<div class="gr-tip" role="status" style=${tipStijl}>
      <div class="gr-tip-kop">${tips[0]}</div>
      ${tips.slice(1).map((t) => html`<div>${t}</div>`)}
    </div>` : null}
  </div>`;
}

// ---------- een blok ----------

function Blok({ sleutel, vraag, duiding, team, breed, week, children }) {
  const naam = team.cfg.naam;
  return html`<section class=${'db-blok glas-licht' + (breed ? ' breed' : '')} data-blok=${sleutel} aria-labelledby=${`db-${sleutel}`}>
    <h3 class="db-vraag" id=${`db-${sleutel}`}>${vraag}</h3>
    <${Vanger} sleutel=${week}>${children}<//>
    ${typeof duiding === 'string' && duiding.trim() ? html`<p class="db-duiding"><b>${naam}:</b> ${duiding}</p>` : null}
  </section>`;
}

// ---------- 1. Halen we het doel? ----------

// De ring: de laatste volle maand uit de reeks (anders de lopende maand). Alleen als de reeks geen maand heeft,
// komt het getal uit cijfers.json. Op Home staat de oude ring uit cijfers.json.
function DoelRing({ team, maanden = [] }) {
  const doel = team.cijfers?.doel;
  const vol = maanden.filter((x) => x.volledig);
  const m = vol.length ? vol[vol.length - 1] : maanden[maanden.length - 1];
  let huidig; let streef; let label; let wanneer;
  if (m) {
    huidig = m.bezoekers;
    streef = isGetal(Number(doel?.streef)) && Number(doel?.streef) > 0 ? Number(doel.streef) : DOEL_AANTAL;
    label = 'bezoekers uit zoekmachines';
    wanneer = m.volledig ? maandNaam(m.maand) : `${maandNaam(m.maand)}${m.tot ? `, tot ${dagTekst(m.tot)}` : ', tot nu'}`;
  } else if (doel) {
    huidig = Number(doel.huidig); streef = Number(doel.streef); label = doel.label; wanneer = doel.wanneer;
  } else return null;
  const pct = streef ? (huidig / streef) * 100 : 0;
  return html`<div class="db-doel">
    <${Ring} pct=${pct} kleur=${team.cfg.kleur} label=${`${nl(huidig)} van ${nl(streef)} ${label || ''}`} />
    <div>
      <div class="db-doel-getal">${nl(huidig)} van ${nl(streef)}</div>
      <div class="sub">${label}${wanneer ? `, ${wanneer}` : ''}</div>
    </div>
  </div>`;
}

function BlokDoel({ w, weken, team, bevroren }) {
  const kleur = team.cfg.kleur;
  const maanden = maandenUit(weken);
  const probleem = !w.zoekmachines ? (bronProbleem(w, 'umami') || mistOfNiet(w, ['bezoekers', 'verwijzers'], null)) : null;
  const prog = prognoseUit(maanden);
  let inhoud;
  if (!maanden.length) {
    inhoud = html`<${Mist} tekst=${probleem || 'Nog geen maandcijfers van bezoekers uit zoekmachines.'} />`;
  } else {
    const eerste = maandIdx(maanden[0].maand);
    const laatste = Math.max(maandIdx(maanden[maanden.length - 1].maand), maandIdx(DOEL_MAAND));
    const idxs = Array.from({ length: laatste - eerste + 1 }, (_, i) => eerste + i);
    const labels = idxs.map((i, k) => maandKort(maandVan(i), k === 0 || i % 12 === 0));
    const perMaand = new Map(maanden.map((m) => [m.maand, m]));
    const vol = idxs.map((i) => { const m = perMaand.get(maandVan(i)); return m && m.volledig ? m.bezoekers : null; });
    const lopend = idxs.map((i) => { const m = perMaand.get(maandVan(i)); return m && !m.volledig ? m.bezoekers : null; });
    const doelIdx = idxs.indexOf(maandIdx(DOEL_MAAND));
    const reeksen = [{ naam: 'Volle maanden', kleur, punten: vol }];
    if (lopend.some(isGetal)) reeksen.push({ naam: 'Lopende maand', kleur, punten: lopend, open: lopend.map(isGetal) });
    if (prog && prog.punten) {
      const p = idxs.map(() => null);
      p[idxs.indexOf(maandIdx(prog.z.maand))] = prog.z.bezoekers;
      prog.punten.forEach((pt) => { const k = idxs.indexOf(maandIdx(pt.maand)); if (k >= 0) p[k] = pt.v; });
      reeksen.push({ naam: 'Prognose', kleur, punten: p, stip: true });
    }
    const tip = (i) => {
      const m = perMaand.get(maandVan(idxs[i]));
      const regels = [maandNaam(maandVan(idxs[i]))];
      if (m) regels.push(m.volledig ? `${heel(m.bezoekers)} bezoekers uit zoekmachines` : `${heel(m.bezoekers)} bezoekers tot nu${m.tot ? ` (tot ${dagTekst(m.tot)})` : ''}`);
      else if (prog && prog.punten) {
        const pt = prog.punten.find((q) => q.maand === maandVan(idxs[i]));
        if (pt) regels.push(`Prognose: ongeveer ${heel(pt.v)}`);
      }
      if (i === doelIdx) regels.push(`Doel: ${heel(DOEL_AANTAL)} per maand`);
      if (regels.length === 1) regels.push('Nog geen cijfer');
      return regels;
    };
    const aria = `Bezoekers uit zoekmachines per maand: ${maanden.map((m) => `${maandNaam(m.maand)} ${heel(m.bezoekers)}${m.volledig ? '' : ' tot nu'}`).join(', ')}. Doel: ${heel(DOEL_AANTAL)} per maand in ${maandNaam(DOEL_MAAND)}.${prog && prog.einde ? ` Prognose in ${maandNaam(DOEL_MAAND)}: ongeveer ${heel(prog.einde)}.` : ''}`;
    let zin;
    let nodig = null;
    let groei = null;
    if (!prog) zin = 'Een prognose kan vanaf twee volle maanden.';
    else if (prog.geenGroei) zin = 'Een prognose kan niet: de eerste volle maand had geen bezoekers.';
    else if (!prog.punten.length) zin = `De laatste volle maand is ${maandNaam(prog.z.maand)}. Een prognose is dan niet meer nodig.`;
    else {
      zin = prog.geraakt
        ? `Bij deze groei halen we het doel in ${maandNaam(prog.geraakt)}`
        : `Bij deze groei: ongeveer ${heel(prog.einde >= 100 ? Math.round(prog.einde / 10) * 10 : Math.round(prog.einde))} per maand in ${maandNaam(DOEL_MAAND)}`;
      groei = `Gemiddelde groei van de laatste volle maanden: ${nl(prog.g * 100, 0)}% per maand`;
      if (prog.nodig !== null) nodig = prog.nodig <= 0 ? 'Nodig: geen groei meer, de laatste volle maand zat al op het doel' : `Nodig: ${nl(prog.nodig * 100, 0)}% groei per maand`;
    }
    inhoud = html`<div>
      <p class="db-sub">Bezoekers uit zoekmachines per maand. Doel: ${heel(DOEL_AANTAL)} per maand in juli 2027 (half juli).</p>
      <${Grafiek} labels=${labels} reeksen=${reeksen} doel=${{ waarde: DOEL_AANTAL, label: `Doel ${heel(DOEL_AANTAL)}`, idx: doelIdx }} tip=${tip} aria=${aria} />
      <div class="db-legenda"><span><i class="lg-vol" style=${`background:${kleur}`}></i>Volle maand</span><span><i class="lg-open" style=${`border-color:${kleur}`}></i>Lopende maand, tot nu</span>${prog && prog.punten ? html`<span><i class="lg-stip" style=${`border-color:${kleur}`}></i>Prognose</span>` : null}</div>
      <p class="db-prog">${zin}</p>
      ${nodig ? html`<p class="db-nodig">${nodig}</p>` : null}
      ${prog && prog.weinig ? html`<p class="db-weinig">Nog weinig gegevens: de prognose kan nog flink schuiven.</p>` : null}
      ${groei ? html`<p class="sub">${groei}.</p>` : null}
    </div>`;
  }
  return html`<div class="db-doelblok">${bevroren ? null : html`<${DoelRing} team=${team} maanden=${maanden} />`}${inhoud}</div>`;
}

// ---------- 2. Waar haken mensen af? ----------

const STAPPEN = [['bezoekers', 'Bezoekers'], ['keuzehulp_gestart', 'Keuzehulp gestart'], ['uitslag', 'Uitslag gezien'], ['winkelklik', 'Winkelklik'], ['verkopen', 'Verkopen']];

function BlokTrechter({ w }) {
  const t = w.trechter;
  if (!t || typeof t !== 'object') return html`<${Mist} tekst=${bronProbleem(w, 'umami') || mistOfNiet(w, ['trechter'], 'Geen trechter in deze week.')} />`;
  const v = w.trechter_vorige || null;
  const rijen = STAPPEN.map(([k, naam], i) => ({ k, naam, i, n: isGetal(t[k]) ? t[k] : null, vorig: v && isGetal(v[k]) ? v[k] : null }));
  // Het lek telt alleen tussen twee stappen die direct na elkaar komen en allebei gemeten zijn.
  // Een verhouding boven 100% (winkelkliks komen ook van lijstjes en parfumpagina's) telt niet mee.
  rijen.forEach((r, i) => {
    r.ervoor = i > 0 && rijen[i - 1].n !== null ? rijen[i - 1] : null;
    r.pct = r.ervoor && r.ervoor.n > 0 && r.n !== null ? (r.n / r.ervoor.n) * 100 : null;
    r.verlies = r.pct !== null && r.pct <= 100 && !(r.k === 'verkopen' && r.n === 0) ? 100 - r.pct : null;
  });
  let lek = null;
  rijen.forEach((r) => { if (r.verlies !== null && r.verlies > 0 && (!lek || r.verlies > lek.verlies)) lek = r; });
  const max = Math.max(1, ...rijen.map((r) => r.n || 0), ...rijen.map((r) => r.vorig || 0));
  const meld = (r) => {
    if (r.k === 'verkopen') return bronProbleem(w, 'awin') || (r.n === null || r.n === 0 ? 'Nog geen verkopen' : null);
    return r.n === null ? (r.i === 0 ? 'Geen meting' : nietBereikbaarTekst(w)) : null;
  };
  return html`<div>
    <div class="db-legenda"><span><i class="lg-vol" style="background:var(--kleur)"></i>Deze week</span>${v ? html`<span><i class="lg-vol" style="background:var(--gloed)"></i>Vorige week</span>` : null}</div>
    <ol class="tr-lijst" aria-label="De trechter van deze week">
      ${rijen.map((r) => {
        const uitleg = meld(r);
        const breedte = (x) => `${Math.max(x > 0 ? 1.5 : 0, (x / max) * 100)}%`;
        return html`<li class=${'tr-rij' + (lek === r ? ' lek' : '')} data-stap=${r.k}>
          <div class="tr-kop"><span class="tr-naam">${r.naam}</span>${lek === r ? html`<span class="tr-lek">Grootste lek</span>` : null}</div>
          ${r.n !== null ? html`<div class="tr-balk" role="img" aria-label=${`${r.naam}: ${heel(r.n)}${r.pct !== null ? `, ${nl(r.pct, 0)} procent van de stap ervoor` : ''}`}>
            <span class="tr-staaf"><i style=${`width:${breedte(r.n)}`}></i></span><span class="tr-aantal">${heel(r.n)}</span>
          </div>` : null}
          ${r.pct !== null ? html`<div class="sub">${r.pct > 100 ? 'Meer dan de stap ervoor' : `${nl(r.pct, 0)}% van de stap ervoor`}${r.vorig !== null ? html` · <${Verschil} nu=${r.n} toen=${r.vorig} dec=${0} /> op vorige week` : null}</div>` : (r.n !== null && r.i === 0 && r.vorig !== null ? html`<div class="sub"><${Verschil} nu=${r.n} toen=${r.vorig} dec=${0} /> op vorige week</div>` : null)}
          ${uitleg ? html`<${Mist} tekst=${uitleg} />` : null}
          ${r.vorig !== null ? html`<div class="tr-balk vorig" role="img" aria-label=${`${r.naam} vorige week: ${heel(r.vorig)}`}>
            <span class="tr-staaf"><i style=${`width:${breedte(r.vorig)}`}></i></span><span class="tr-aantal">${heel(r.vorig)}</span>
          </div>` : null}
        </li>`;
      })}
    </ol>
    <p class="sub db-voet">In bezoekers per stap. Winkelkliks komen ook van lijstjes en parfumpagina's.</p>
  </div>`;
}

// ---------- 3. Wat deden onze wijzigingen? ----------

// De laatste twaalf weken tot en met deze, aaneengesloten. Een week zonder item is een gat.
export function weekSlots(weken, n = 12) {
  if (!weken.length) return [];
  const laatste = weken[weken.length - 1];
  const eerste = weken[0].week;
  const perWeek = new Map(weken.map((x) => [x.week, x]));
  const slots = [];
  const m = maandagVan(laatste.week);
  for (let k = 0; k < n; k++) {
    const d = new Date(m);
    d.setUTCDate(m.getUTCDate() - 7 * k);
    const week = weekVan(d);
    if (week < eerste) break;
    slots.unshift({ week, item: perWeek.get(week) || null, van: perWeek.get(week)?.van || isoDag(d), tot: perWeek.get(week)?.tot || isoDag(new Date(d.getTime() + 6 * 86400000)) });
  }
  return slots;
}

// Bij een stip met veel wijzigingen toont het label er hooguit zoveel; de rest staat in de lijst eronder.
const MAX_TITELS = 5;

function BlokWijzigingen({ w, weken, team }) {
  const kleur = team.cfg.kleur;
  const slots = weekSlots(weken);
  const labels = slots.map((s) => `w${weekNr(s.week)}`);
  const marks = slots.map((s) => (s.item && Array.isArray(s.item.markeringen) && s.item.markeringen.length ? s.item.markeringen : null));
  const alleMarks = slots.flatMap((s) => (s.item && Array.isArray(s.item.markeringen) ? s.item.markeringen.map((m) => ({ ...m, week: s.week })) : []));
  const reeksen = [
    { id: 'bezoekers', kop: 'Bezoekers per week', eenheid: 'bezoekers', fmt: (v) => nl(v, 0), pak: (s) => s.item?.vijf?.bezoekers },
    { id: 'kliks_per_100', kop: 'Winkelkliks per 100 bezoekers', eenheid: 'winkelkliks per 100 bezoekers', fmt: (v) => nl(v, 1), pak: (s) => s.item?.vijf?.kliks_per_100 },
  ];
  const grafiek = (r) => {
    const punten = slots.map((s) => { const v = r.pak(s); return isGetal(v) ? v : null; });
    const aria = `${r.kop}: ${slots.map((s, i) => `week ${weekNr(s.week)} ${punten[i] === null ? 'geen cijfer' : r.fmt(punten[i])}`).join(', ')}.${alleMarks.length ? ` Wijzigingen live: ${alleMarks.map((m) => `${dagTekst(m.datum)} ${m.titel}`).join(', ')}.` : ''}`;
    const tip = (i) => {
      const s = slots[i];
      const regels = [`Week ${weekNr(s.week)}, ${dagTekst(s.van)} t/m ${dagTekst(s.tot)}`, punten[i] === null ? 'Geen cijfer' : `${r.fmt(punten[i])} ${r.eenheid}`];
      const ms = marks[i] || [];
      ms.slice(0, MAX_TITELS).forEach((m) => regels.push(`Live ${dagTekst(m.datum)}: ${m.titel}`));
      if (ms.length > MAX_TITELS) regels.push(`en nog ${ms.length - MAX_TITELS}`);
      return regels;
    };
    return html`<div class="wz-kaart">
      <h4 class="wz-kop">${r.kop}</h4>
      ${punten.some(isGetal)
        ? html`<${Grafiek} labels=${labels} reeksen=${[{ naam: r.kop, kleur, punten }]} marks=${marks} tip=${tip} aria=${aria} hoogte=${200} fmt=${r.fmt} klas="groot" />`
        : html`<${Mist} tekst="Nog geen cijfers over deze weken." />`}
    </div>`;
  };
  const c = w.content;
  const live = c && typeof c === 'object' && (isGetal(c.gidsen) || isGetal(c.lijstjes))
    ? `Live: ${[isGetal(c.gidsen) ? `${heel(c.gidsen)} ${c.gidsen === 1 ? 'gids' : 'gidsen'}` : null, isGetal(c.lijstjes) ? `${heel(c.lijstjes)} ${c.lijstjes === 1 ? 'lijstje' : 'lijstjes'}` : null].filter(Boolean).join(', ')}`
    : null;
  return html`<div>
    <p class="db-sub">De laatste ${slots.length === 1 ? 'week' : `${slots.length} weken`}. Een stip onderaan betekent: in die week ging er iets live. Tik op de grafiek om te zien wat.</p>
    <div class="wz-grid">${reeksen.map(grafiek)}</div>
    ${live ? html`<p class="sub db-live">${live}</p>` : null}
    ${alleMarks.length ? html`<details class="wz-lijst"><summary>Wat er live ging (${alleMarks.length})</summary>
      <ul>${alleMarks.slice().reverse().map((m) => html`<li><span class="wz-datum">${dagTekst(m.datum)}</span> ${m.titel}</li>`)}</ul>
    </details>` : html`<p class="sub">In deze weken ging er niets live dat Iris heeft genoteerd.</p>`}
  </div>`;
}

// ---------- 4. Google ----------

function Pijl({ verschil }) {
  if (verschil === null || verschil === undefined) return html`<span class="db-vs nieuw">nieuw</span>`;
  if (!isGetal(verschil)) return null;
  const d = Math.round(verschil * 10) / 10;
  if (d === 0) return html`<span class="db-vs gelijk">= gelijk</span>`;
  return html`<span class=${'db-vs ' + (d > 0 ? 'beter' : 'slechter')} aria-label=${`${d > 0 ? 'gestegen' : 'gedaald'} ${nl(Math.abs(d))} plaatsen`}>${d > 0 ? '▲' : '▼'} ${nl(Math.abs(d))}</span>`;
}

function BlokGoogle({ w }) {
  const g = w.google;
  if (!g) return html`<${Mist} tekst=${bronProbleem(w, 'searchconsole') || 'Search Console gaf geen cijfers voor deze week.'} />`;
  const v = g.vorige || {};
  const tegels = [
    { label: 'Vertoningen', nu: g.vertoningen, toen: v.vertoningen, fmt: (n) => heel(n), dec: 0 },
    { label: 'Kliks', nu: g.kliks, toen: v.kliks, fmt: (n) => heel(n), dec: 0 },
    { label: 'Gemiddelde positie', nu: g.positie, toen: v.positie, fmt: (n) => nl(n, 1), dec: 1, laag: true, eenheid: ' punt' },
  ];
  const top = Array.isArray(g.top10) ? g.top10.slice(0, 10) : [];
  const bijna = Array.isArray(g.bijna_raak) ? g.bijna_raak : [];
  return html`<div>
    <div class="gg-tegels">
      ${tegels.map((t) => html`<div class="gg-tegel">
        <div class="gg-label">${t.label}</div>
        <div class="gg-getal">${isGetal(t.nu) ? t.fmt(t.nu) : 'nog niet'}</div>
        <div><${Verschil} nu=${t.nu} toen=${t.toen} dec=${t.dec} laagIsBeter=${Boolean(t.laag)} eenheid=${t.eenheid || ''} duid=${Boolean(t.laag)} /></div>
      </div>`)}
    </div>
    <h4 class="db-kopje">De tien zoekwoorden met de meeste kliks</h4>
    ${top.length ? html`<ol class="zw-lijst">
      <li class="zw-rij zw-kop"><span>Zoekwoord</span><span>Positie</span><span>Verschil</span><span>Kliks</span></li>
      ${top.map((z) => html`<li class="zw-rij"><span class="zw-woord">${z.zoekwoord}</span><span>${isGetal(z.positie) ? nl(z.positie, 1) : ''}</span><span><${Pijl} verschil=${z.verschil} /></span><span>${isGetal(z.kliks) ? heel(z.kliks) : ''}</span></li>`)}
    </ol>` : html`<${Mist} tekst="Nog geen zoekwoorden met kliks." />`}
    <h4 class="db-kopje">Bijna raak: positie 11 tot en met 20</h4>
    ${bijna.length ? html`<ol class="zw-lijst bijna">
      <li class="zw-rij zw-kop"><span>Zoekwoord</span><span>Positie</span><span>Vertoningen</span></li>
      ${bijna.map((z) => html`<li class="zw-rij"><span class="zw-woord">${z.zoekwoord}</span><span>${isGetal(z.positie) ? nl(z.positie, 1) : ''}</span><span>${isGetal(z.vertoningen) ? heel(z.vertoningen) : ''}</span></li>`)}
    </ol>` : html`<${Mist} tekst="Geen zoekwoorden op positie 11 tot en met 20." />`}
  </div>`;
}

// ---------- 5. Waar komen de kliks vandaan? ----------

function Staafjes({ rijen }) {
  const max = Math.max(1, ...rijen.map((r) => r.n));
  return html`<ul class="st-lijst">
    ${rijen.map((r) => html`<li class="st-rij">
      <div class="st-kop"><span class="st-naam">${r.naam}</span><span class="st-aantal">${heel(r.n)} ${r.extra || null}</span></div>
      <div class="st-balk" role="img" aria-label=${`${r.naam}: ${heel(r.n)}`}><i style=${`width:${Math.max(r.n > 0 ? 1.5 : 0, (r.n / max) * 100)}%`}></i></div>
    </li>`)}
  </ul>`;
}

// Het verschil met de week ervoor, of "nieuw". Zonder meting van de week ervoor staat er niets.
function VerschilOfNieuw({ nu, toen, bekend, nieuw = 'nieuw' }) {
  if (!bekend) return null;
  return isGetal(toen) ? html`<${Verschil} nu=${nu} toen=${toen} dec=${0} />` : html`<span class="db-vs nieuw">${nieuw}</span>`;
}

function BlokKliks({ w, vorig }) {
  const k = w.kliks;
  if (!k || typeof k !== 'object') return html`<${Mist} tekst=${bronProbleem(w, 'umami') || 'Geen klikcijfers in deze week.'} />`;
  const vk = vorigeWeek(w, vorig)?.kliks;
  const plekkenOnbekend = k.per_plek === null || k.per_plek === undefined || typeof k.per_plek !== 'object';
  const plekken = plekkenOnbekend ? [] : Object.entries(k.per_plek).filter(([, n]) => isGetal(n)).sort((a, z) => z[1] - a[1]);
  const vorigePlekken = vk && vk.per_plek && typeof vk.per_plek === 'object' ? vk.per_plek : null;
  const paginasOnbekend = !Array.isArray(k.top_paginas);
  const paginas = paginasOnbekend ? [] : k.top_paginas.filter((p) => p && typeof p.pagina === 'string').slice(0, 5);
  const vorigePaginas = vk && Array.isArray(vk.top_paginas) ? vk.top_paginas : null;
  const totaal = plekken.reduce((s, [, n]) => s + n, 0);
  return html`<div>
    ${plekkenOnbekend ? html`<${Mist} tekst=${nietBereikbaarTekst(w)} />`
      : plekken.length ? html`<p class="db-sub">${heel(totaal)} winkelkliks, per plek op de site.</p><${Staafjes} rijen=${plekken.map(([naam, n]) => ({ naam, n, extra: html`<${VerschilOfNieuw} nu=${n} toen=${vorigePlekken ? vorigePlekken[naam] : null} bekend=${Boolean(vorigePlekken)} />` }))} />`
        : html`<${Mist} tekst="Nog geen winkelkliks in deze week." />`}
    <h4 class="db-kopje">De vijf beste pagina's</h4>
    ${paginasOnbekend ? html`<${Mist} tekst=${nietBereikbaarTekst(w)} />`
      : paginas.length ? html`<ol class="pg-lijst">${paginas.map((p) => {
        const toen = vorigePaginas ? vorigePaginas.find((x) => x && x.pagina === p.pagina) : null;
        return html`<li><span class="pg-naam">${p.pagina}</span><span class="pg-n">${isGetal(p.kliks) ? heel(p.kliks) : '?'} <${VerschilOfNieuw} nu=${p.kliks} toen=${toen ? toen.kliks : null} bekend=${Boolean(vorigePaginas) && isGetal(p.kliks)} nieuw="nieuw in de top 5" /></span></li>`;
      })}</ol>` : html`<${Mist} tekst="Nog geen pagina's met winkelkliks." />`}
  </div>`;
}

// ---------- 6. Herkomst en apparaat ----------

const HERKOMST = [['google', 'Google'], ['direct', 'Direct'], ['social', 'Social'], ['ai', 'AI-zoeken'], ['overig', 'Overig']];
const APPARAAT = [['telefoon', 'Telefoon'], ['computer', 'Computer'], ['tablet', 'Tablet']];

function Procenten({ koppen, nu, toen }) {
  return html`<ul class="st-lijst">
    ${koppen.filter(([k]) => isGetal(nu[k])).map(([k, naam]) => html`<li class="st-rij">
      <div class="st-kop"><span class="st-naam">${naam}</span><span class="st-aantal">${nl(nu[k], 1)}% <${Verschil} nu=${nu[k]} toen=${toen ? toen[k] : null} eenheid=" punt" /></span></div>
      <div class="st-balk" role="img" aria-label=${`${naam}: ${nl(nu[k], 1)} procent`}><i style=${`width:${Math.max(nu[k] > 0 ? 1.5 : 0, Math.min(100, nu[k]))}%`}></i></div>
    </li>`)}
  </ul>`;
}

function BlokHerkomst({ w, vorig }) {
  const h = w.herkomst;
  if (!h || typeof h !== 'object') return html`<${Mist} tekst=${bronProbleem(w, 'umami') || mistOfNiet(w, ['verwijzers', 'apparaat'], 'Geen herkomst in deze week.')} />`;
  const toen = vorig?.herkomst || null;
  return html`<div>
    <h4 class="db-kopje eerst">Waar bezoekers vandaan komen</h4>
    ${h.procent ? html`<${Procenten} koppen=${HERKOMST} nu=${h.procent} toen=${toen?.procent} />` : html`<${Mist} tekst=${mistOfNiet(w, ['verwijzers'], 'Geen herkomst in deze week.')} />`}
    <h4 class="db-kopje">Op welk apparaat</h4>
    ${h.apparaat ? html`<${Procenten} koppen=${APPARAAT} nu=${h.apparaat} toen=${toen?.apparaat} />` : html`<${Mist} tekst=${mistOfNiet(w, ['apparaat'], 'Geen apparaten in deze week.')} />`}
    ${toen ? html`<p class="sub">Het verschil is in procentpunten, tegenover week ${weekNr(vorig.week)}.</p>` : null}
  </div>`;
}

// ---------- 7. Lopende tests ----------

function BlokTests({ w }) {
  const tests = w.tests;
  if (tests === null || tests === undefined) return html`<${Mist} tekst=${bronProbleem(w, 'umami') || 'Geen testcijfers in deze week.'} />`;
  if (!tests.length) return html`<p class="db-leeg">Er loopt nu geen test.</p>`;
  return html`<div class="ts-lijst">
    ${tests.map((t) => {
      const varianten = Object.keys(t.bezoeken || {});
      const klein = varianten.length ? Math.min(...varianten.map((v) => (isGetal(t.bezoeken[v]) ? t.bezoeken[v] : 0))) : 0;
      const pct = isGetal(t.nodig_per_variant) && t.nodig_per_variant > 0 ? Math.min(100, (klein / t.nodig_per_variant) * 100) : null;
      return html`<article class="ts-test">
        <h4 class="ts-naam">${t.naam}</h4>
        ${pct !== null ? html`<div class="ts-voortgang">
          <div class="st-balk" role="img" aria-label=${`Voortgang: ${nl(pct, 0)} procent van de ${heel(t.nodig_per_variant)} bezoeken die elke variant nodig heeft`}><i style=${`width:${Math.max(pct > 0 ? 1.5 : 0, pct)}%`}></i></div>
          <div class="sub">${nl(pct, 0)}% van de ${heel(t.nodig_per_variant)} bezoeken die elke variant nodig heeft</div>
        </div>` : null}
        <ul class="ts-varianten">
          ${varianten.map((v) => {
            const bz = t.bezoeken[v];
            const kl = t.kliks ? t.kliks[v] : null;
            const per100 = isGetal(bz) && bz > 0 && isGetal(kl) ? (kl / bz) * 100 : null;
            return html`<li><b>Variant ${String(v).toUpperCase()}</b><span>${isGetal(bz) ? heel(bz) : '?'} bezoeken</span><span>${isGetal(kl) ? heel(kl) : '?'} winkelkliks</span><span>${per100 !== null ? `${nl(per100, 1)} per 100 bezoeken` : 'nog geen kliks per 100'}</span></li>`;
          })}
        </ul>
        ${t.uitkomst ? html`<p class="ts-uitkomst">${t.uitkomst}</p>` : null}
      </article>`;
    })}
  </div>`;
}

// ---------- alle zeven blokken ----------

export const BLOKKEN = ['doel', 'trechter', 'wijzigingen', 'google', 'kliks', 'herkomst', 'tests'];

// De zeven blokken, voor het item w. weken is de reeks tot en met w (oudste eerst).
// bevroren: in het weekrapport. Dan staat er geen ring met de stand van nu.
export function Blokken({ team, w, weken, bevroren = false }) {
  const d = w.duiding || {};
  const i = weken.findIndex((x) => x.week === w.week);
  const vorig = i > 0 ? weken[i - 1] : null;
  const wk = w.week;
  // Zonder Google blijft er een smalle balk over, onderaan. Zo staat er geen lege plek naast de trechter.
  return html`<div class=${'db-blokken' + (w.google ? '' : ' google-leeg')} style=${`--kleur:${team.cfg.kleur};--gloed:${team.cfg.gloed || '#C7A8FF'}`}>
    <${Blok} sleutel="doel" vraag="Halen we het doel?" duiding=${d.doel} team=${team} week=${wk} breed=${true}><${BlokDoel} w=${w} weken=${weken} team=${team} bevroren=${bevroren} /><//>
    <${Blok} sleutel="trechter" vraag="Waar haken mensen af?" duiding=${d.trechter} team=${team} week=${wk}><${BlokTrechter} w=${w} /><//>
    <${Blok} sleutel="wijzigingen" vraag="Wat deden onze wijzigingen?" duiding=${d.wijzigingen} team=${team} week=${wk} breed=${true}><${BlokWijzigingen} w=${w} weken=${weken} team=${team} /><//>
    <${Blok} sleutel="google" vraag="Google" duiding=${d.google} team=${team} week=${wk}><${BlokGoogle} w=${w} /><//>
    <${Blok} sleutel="kliks" vraag="Waar komen de kliks vandaan?" duiding=${d.kliks} team=${team} week=${wk}><${BlokKliks} w=${w} vorig=${vorig} /><//>
    <${Blok} sleutel="herkomst" vraag="Herkomst en apparaat" duiding=${d.herkomst} team=${team} week=${wk}><${BlokHerkomst} w=${w} vorig=${vorig} /><//>
    <${Blok} sleutel="tests" vraag="Lopende tests" duiding=${d.tests} team=${team} week=${wk} breed=${true}><${BlokTests} w=${w} /><//>
  </div>`;
}

// Welke week, wanneer gemaakt en wat er mist.
function KopregelInhoud({ team, w }) {
  const mist = Object.entries(w.bronnen || {}).filter(([, b]) => b && b.status !== 'ok').map(([k, b]) => {
    const naam = BRON_NAAM[k] || k;
    if (b.status === 'geen-sleutel') return `${naam}: wacht op de sleutel`;
    if (b.status === 'fout') return `${naam}: fout${b.melding ? `, ${b.melding}` : ''}`;
    return `${naam}: ${b.status}`;
  });
  const nb = nietBereikbaar(w).filter((k) => typeof k === 'string');
  if (nb.length) {
    const via = umamiVia(w);
    const enkel = nb.length === 1 && ['trechter', 'apparaat', 'land'].includes(nb[0]);
    mist.push(`Umami${via ? ` (via ${via})` : ''}: ${opsomming(nb.map((k) => UMAMI_MIST[k] || k))} ${enkel ? 'is' : 'zijn'} niet bereikbaar`);
  }
  const ev = w.events_maand;
  const evOk = ev && typeof ev === 'object' && isGetal(ev.aantal) && /^\d{4}-\d{2}$/.test(ev.maand || '');
  const evMaand = evOk ? MAAND_LANG[Number(ev.maand.slice(5)) - 1] : '';
  const evTot = evOk && ev.tot ? ` (tot ${dagTekst(ev.tot)})` : '';
  const evBoven = evOk && isGetal(ev.grens) && ev.aantal > ev.grens;
  return html`<section class="db-kop">
    <div class="db-week" style=${`background:${team.cfg.gloed || '#EEE'}`}>Week ${weekNr(w.week)}</div>
    <div class="db-periode">${w.van && w.tot ? `${dagTekst(w.van)} t/m ${dagTekst(w.tot, true)}` : ''}</div>
    ${w.gemaakt ? html`<div class="sub">Gemaakt ${langeDatum(w.gemaakt)}</div>` : null}
    ${evOk ? html`<div class="sub db-events">Umami: ${heel(ev.aantal)} van ${heel(EVENTS_PLAN)} events in ${evMaand}${evTot}</div>` : null}
    ${evBoven ? html`<ul class="db-mist-lijst db-waarschuwing" role="alert" aria-label="Let op"><li class="db-mist-kop">Let op</li><li>Umami zit boven de ${heel(ev.grens)} events in ${evMaand}: ${heel(ev.aantal)}${evTot}. Het gratis plan telt tot ${heel(EVENTS_PLAN)} events per maand.</li></ul>` : null}
    ${mist.length ? html`<ul class="db-mist-lijst" aria-label="Wat er mist"><li class="db-mist-kop">Wat er mist</li>${mist.map((m) => html`<li>${m}</li>`)}</ul>` : null}
  </section>`;
}

export function Kopregel({ team, w }) {
  return html`<${Vanger} sleutel=${w.week}><${KopregelInhoud} team=${team} w=${w} /><//>`;
}

// ---------- het tabblad Cijfers van Iris ----------

export function Dashboard({ team }) {
  const weken = reeksVan(team);
  if (!weken.length) {
    const run = team.cfg.status === 'actief' ? volgendeRun(team.cfg.ritme) : null;
    return html`<div class="db" style=${`--kleur:${team.cfg.kleur};--gloed:${team.cfg.gloed || '#C7A8FF'}`}>
      <${Leeg} titel="Het dashboard vult zich na de eerste weekrun"
        tekst=${`${team.cfg.naam} zet elke week de cijfers van ParfumPicker in een reeks. Daar tekent dit scherm zeven blokken mee.${run ? ` De eerste komt na haar weekrun van ${runTijd(run)}.` : ''}`} />
      ${team.cijfers?.doel ? html`<div class="glas-licht db-leeg-doel"><${DoelRing} team=${team} /></div>` : null}
    </div>`;
  }
  const w = weken[weken.length - 1];
  return html`<div class="db" style=${`--kleur:${team.cfg.kleur};--gloed:${team.cfg.gloed || '#C7A8FF'}`}>
    <${Kopregel} team=${team} w=${w} />
    <${Blokken} team=${team} w=${w} weken=${weken} />
  </div>`;
}
