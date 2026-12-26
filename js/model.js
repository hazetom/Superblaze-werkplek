// Leest de datarepo in en maakt er één overzicht van.
// GitHub is de enige bron. De app onthoudt alleen bestanden die al eens zijn opgehaald.

import { parseJSON, parseFrontmatter, parseCSV, datum, beginVanWeek, zelfdeDag } from './util.js';
import { conceptStatus, aantalOptredens } from './plek-stand.js';

export { conceptStatus };

const CACHE = 'sb:blob:';

const RELEVANT = [
  /^bedrijf\.json$/,
  /^teams\/[a-z0-9-]+\/(stand\.md|logboek\.md|besluiten\.md|cijfers\.json|cijfers-reeks\.json|verwerkt\.json|contacten\.csv)$/,
  // Voor de kaart: waar de plekken liggen, de witte vlekken en de keuze van de week.
  /^teams\/[a-z0-9-]+\/(plekken-geo|witte-vlekken|keuze)\.json$/,
  // Wat er per plek gebeurde en is afgesproken, en hoe het was voor een klik van Tom (om terug te draaien).
  /^teams\/[a-z0-9-]+\/(verloop\.csv|terugdraaien\.json|afspraken\.json)$/,
  /^teams\/[a-z0-9-]+\/(berichten|postvak)\/[^/]+\.json$/,
  // Het scoutrapport van Groovy: één bestand per week.
  /^teams\/[a-z0-9-]+\/scout\/\d{4}-W\d{2}\.json$/,
  // Het weekrapport van Iris: één bestand per week.
  /^teams\/[a-z0-9-]+\/weekrapport\/\d{4}-W\d{2}\.md$/,
  /^teams\/[a-z0-9-]+\/te-versturen\/[^/]+\.md$/,
  // Het team van een teamleider: zijn helpers en het coachinglogboek.
  /^\.claude\/agents\/[a-z0-9-]+\.md$/,
  /^teams\/[a-z0-9-]+\/coaching\.md$/,
];

export const SOORTEN = ['update', 'vraag', 'besluit', 'concept', 'waarschuwing', 'weekrapport', 'advies'];
export const CONCEPT_KLAAR = 'klaar';
export const CONCEPT_EIND = ['verstuurd', 'aangepast verstuurd', 'niet versturen', 'beantwoord', 'afgerond'];

function uitCache(sha) {
  try { return localStorage.getItem(CACHE + sha); } catch (e) { return null; }
}

function naarCache(sha, tekst) {
  try { localStorage.setItem(CACHE + sha, tekst); } catch (e) { /* vol: dan niet bewaren */ }
}

function ruimCacheOp(houden) {
  try {
    const weg = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE) && !houden.has(k.slice(CACHE.length))) weg.push(k);
    }
    weg.forEach((k) => localStorage.removeItem(k));
  } catch (e) { /* niet erg */ }
}

export function wisCache() {
  ruimCacheOp(new Set());
}

async function metMaximaal(lijst, n, fn) {
  let i = 0;
  const werkers = Array.from({ length: Math.min(n, lijst.length) }, async () => {
    while (i < lijst.length) {
      const item = lijst[i++];
      await fn(item);
    }
  });
  await Promise.all(werkers);
}

export async function laadAlles(gh) {
  const boom = await gh.tree();
  const nodig = boom.filter((b) => RELEVANT.some((r) => r.test(b.path)));
  const teksten = {};
  const shas = {};
  await metMaximaal(nodig, 8, async (b) => {
    let t = uitCache(b.sha);
    if (t === null) {
      t = await gh.blobText(b.sha);
      naarCache(b.sha, t);
    }
    teksten[b.path] = t;
    shas[b.path] = b.sha;
  });
  ruimCacheOp(new Set(nodig.map((b) => b.sha)));
  return bouwModel(teksten, shas);
}

export function bouwModel(teksten, shas = {}) {
  const fouten = [];
  const bedrijf = parseJSON(teksten['bedrijf.json'] ?? '');
  if (!bedrijf || !Array.isArray(bedrijf.teams)) {
    return { bedrijf: null, teams: {}, volgorde: [], fouten: ['bedrijf.json ontbreekt of klopt niet.'], teksten, shas };
  }
  const teams = {};
  for (const cfg of bedrijf.teams) {
    teams[cfg.id] = {
      id: cfg.id, cfg, stand: '', logboek: '', besluiten: '', cijfers: null, reeks: null, verwerkt: {},
      berichten: [], postvak: [], concepten: [], contacten: [], fouten: [],
      geo: null, centrum: null, vlekken: null, keuze: null, scout: [], weekrapporten: [],
      verloop: null, terug: null, afspraken: null,
    };
  }

  for (const [pad, tekst] of Object.entries(teksten)) {
    const m = pad.match(/^teams\/([a-z0-9-]+)\/(.+)$/);
    if (!m) continue;
    const team = teams[m[1]];
    if (!team) continue;
    const rest = m[2];
    if (rest === 'stand.md') team.stand = tekst;
    else if (rest === 'logboek.md') team.logboek = tekst;
    else if (rest === 'besluiten.md') team.besluiten = tekst;
    else if (rest === 'cijfers.json') team.cijfers = parseJSON(tekst) ?? null;
    else if (rest === 'cijfers-reeks.json') {
      // De cijferreeks van Iris: één item per week, oudste eerst. Zonder geldige weken is er geen reeks.
      const r = parseJSON(tekst);
      if (r && Array.isArray(r.weken)) team.reeks = { ...r, weken: r.weken.filter((x) => x && typeof x.week === 'string').sort((a, b) => a.week.localeCompare(b.week)) };
      else team.fouten.push(`${pad}: geen geldige cijferreeks`);
    }
    else if (rest === 'verwerkt.json') team.verwerkt = (parseJSON(tekst) || {}).postvak || {};
    else if (rest === 'contacten.csv') team.contacten = parseCSV(tekst);
    else if (rest === 'verloop.csv') team.verloop = parseCSV(tekst);
    else if (rest === 'afspraken.json') team.afspraken = parseJSON(tekst)?.plekken || null;
    else if (rest === 'terugdraaien.json') team.terug = parseJSON(tekst) || null;
    else if (rest === 'plekken-geo.json') { const g = parseJSON(tekst); team.geo = g?.plekken || null; team.centrum = g?.centrum || null; }
    else if (rest === 'witte-vlekken.json') team.vlekken = parseJSON(tekst)?.vlekken || null;
    else if (rest === 'keuze.json') team.keuze = parseJSON(tekst) || null;
    else if (rest.startsWith('scout/')) {
      const r = parseJSON(tekst);
      const week = rest.slice('scout/'.length).replace(/\.json$/, '');
      if (!r || typeof r !== 'object') team.fouten.push(`${pad}: geen geldig scoutrapport`);
      else team.scout.push({ ...r, week, pad });
    }
    else if (rest.startsWith('weekrapport/')) {
      const { meta, body } = parseFrontmatter(tekst);
      const week = rest.slice('weekrapport/'.length).replace(/\.md$/, '');
      team.weekrapporten.push({ ...meta, week, tekst: body, pad });
    }
    else if (rest.startsWith('berichten/')) {
      const b = parseJSON(tekst);
      const fout = controleerBericht(b);
      if (fout) team.fouten.push(`${pad}: ${fout}`);
      else team.berichten.push({ ...b, pad });
    } else if (rest.startsWith('postvak/')) {
      const p = parseJSON(tekst);
      if (!p || !p.id || !p.soort) team.fouten.push(`${pad}: geen geldig bericht van Tom`);
      else team.postvak.push({ ...p, pad });
    } else if (rest.startsWith('te-versturen/')) {
      const { meta, body } = parseFrontmatter(tekst);
      const id = meta.id || rest.slice('te-versturen/'.length).replace(/\.md$/, '');
      team.concepten.push({ ...meta, id, tekst: body, pad, status: (meta.status || 'klaar').toLowerCase() });
    }
  }

  const opDatum = (a, b) => (datum(a.datum) || 0) - (datum(b.datum) || 0);
  for (const t of Object.values(teams)) {
    t.berichten.sort(opDatum);
    t.postvak.sort(opDatum);
    t.concepten.sort((a, b) => String(b.id).localeCompare(String(a.id)));
    t.scout.sort((a, b) => b.week.localeCompare(a.week));
    t.weekrapporten.sort((a, b) => b.week.localeCompare(a.week));
    fouten.push(...t.fouten);
  }

  return { bedrijf, teams, volgorde: bedrijf.teams.map((c) => c.id), fouten, teksten, shas };
}

function controleerBericht(b) {
  if (!b || typeof b !== 'object') return 'geen geldige json';
  if (!b.id) return 'id ontbreekt';
  if (!b.kanaal) return 'kanaal ontbreekt';
  if (!b.soort) return 'soort ontbreekt';
  if (!datum(b.datum)) return 'datum ontbreekt of klopt niet';
  if (!b.titel && !b.tekst) return 'titel en tekst ontbreken';
  if (b.soort === 'besluit' && !b.als_je_niets_doet) return 'besluit zonder "als_je_niets_doet"';
  return null;
}

// ---------- afgeleide gegevens ----------

export function antwoordOp(team, berichtId) {
  const lijst = team.postvak.filter((p) => p.soort === 'antwoord' && p.op === berichtId);
  return lijst[lijst.length - 1] || null;
}

// Het doel van een team. Bij Groovy telt een optreden zodra Tom het op de kaart invoerde.
export function doelVan(team) {
  const doel = team.cijfers?.doel;
  const n = aantalOptredens(team);
  return doel && n !== null ? { ...doel, huidig: n } : doel;
}

export function reactiesOp(team, concept) {
  return team.postvak.filter((p) => p.soort === 'reactie' && p.op === concept.pad);
}

export function wachtOpTom(b) {
  return (b.soort === 'besluit' || b.soort === 'vraag') && b.wacht_op_tom !== false;
}

// Het latere bericht waarmee het team dit besluit of deze vraag introk (trekt_in), of null.
export function ingetrokkenDoor(team, berichtId) {
  return team.berichten.find((b) => Array.isArray(b.trekt_in) && b.trekt_in.includes(berichtId) && b.id !== berichtId) || null;
}

export function openItems(team) {
  const vragen = team.berichten.filter((b) => wachtOpTom(b) && !antwoordOp(team, b.id) && !ingetrokkenDoor(team, b.id));
  const concepten = team.concepten.filter((c) => conceptStatus(team, c).status === CONCEPT_KLAAR);
  return { vragen, concepten, totaal: vragen.length + concepten.length };
}

// Groovy heeft een eigen indeling: een boekingskantoor in plaats van kanalen (indeling in bedrijf.json).
export function isKantoor(team) {
  return team?.cfg?.indeling === 'boekingskantoor' && Boolean(team.verloop);
}

export function openPerKanaal(team, kanaal) {
  const { vragen, concepten } = openItems(team);
  let n = vragen.filter((b) => b.kanaal === kanaal).length;
  if (kanaal === 'te-versturen') n += concepten.length;
  return n;
}

// De snelle lijn: een GitHub Action die binnen een paar minuten antwoordt (zie scripts/lijn.mjs in de datarepo).
export const SNEL = ['bericht', 'antwoord', 'reactie'];

export function viaGithub(model) {
  return { snelle_lijn: false, vaste_runs: false, per_dag: 20, minuten_per_maand: 2000, ...(model?.bedrijf?.via_github || {}) };
}

// Houdt een script de mail van dit team bij? Dan ziet het team vanzelf wat Tom verstuurde (via_github.mail in bedrijf.json).
export function houdtMailBij(model, teamId) {
  return (viaGithub(model).mail || []).includes(teamId);
}

// Een extra run ("Nu aan de slag", in het scoutrapport "Nu uitvoeren"): kan het voor dit team?
export function kanExtraRun(team, model) {
  const c = team.cfg;
  return c.status === 'actief' && team.id !== 'bouwer' && Boolean(c.taak || viaGithub(model).snelle_lijn);
}

// De extra run die Tom vandaag al vroeg, of null. Hooguit één per dag.
export function extraRunVandaag(team, nu = new Date()) {
  return team.postvak.find((p) => p.soort === 'start' && datum(p.datum) && zelfdeDag(datum(p.datum), nu)) || null;
}

// Hoeveel berichten Tom vandaag via de snelle lijn aan dit team stuurde.
export function snelVandaag(team, nu = new Date()) {
  const dag = nu.toDateString();
  return team.postvak.filter((p) => SNEL.includes(p.soort) && p.datum && new Date(p.datum).toDateString() === dag).length;
}

// Antwoordt dit team op een nieuw bericht via de snelle lijn?
export function snelleLijn(model, teamId) {
  const g = viaGithub(model);
  const team = model?.teams?.[teamId];
  if (!g.snelle_lijn || !team || team.cfg.status !== 'actief') return { aan: false, g };
  return { aan: snelVandaag(team) < g.per_dag, vol: snelVandaag(team) >= g.per_dag, g };
}

export function gelezen(team, postvakId) {
  return team.verwerkt?.[postvakId] || null;
}

// Logboekregels: "- 2026-12-28 23:41 | samenvatting | link"
export function logRegels(team) {
  const regels = [];
  for (const r of String(team.logboek || '').split(/\r?\n/)) {
    const m = r.match(/^\s*[-*]\s*(\d{4}-\d{2}-\d{2})[ T](\d{1,2}:\d{2})\s*\|\s*(.*?)\s*(?:\|\s*(\S+)\s*)?$/);
    if (!m) continue;
    regels.push({ datum: new Date(`${m[1]}T${m[2].padStart(5, '0')}:00`), tekst: m[3], link: m[4] || null });
  }
  return regels.sort((a, b) => b.datum - a.datum);
}

export function runsDezeWeek(team, nu = new Date()) {
  const begin = beginVanWeek(nu);
  return logRegels(team).filter((r) => r.datum >= begin && r.datum <= nu).length;
}

export function laatsteRun(team) {
  return logRegels(team)[0] || null;
}

export function weekrapport(model) {
  const max = model.teams.max;
  if (!max) return null;
  const lijst = max.berichten.filter((b) => b.soort === 'weekrapport');
  return lijst[lijst.length - 1] || null;
}

export function verbruik(model) {
  const max = model.teams.max;
  if (!max) return null;
  const lijst = max.postvak.filter((p) => p.soort === 'verbruik' && typeof p.procent === 'number');
  return lijst[lijst.length - 1] || null;
}

export function kanaalBerichten(team, kanaal) {
  const vanTeam = team.berichten.filter((b) => b.kanaal === kanaal).map((b) => ({ ...b, van: b.van === 'athena' ? 'athena' : 'team' }));
  const vanTom = team.postvak.filter((p) => p.soort === 'bericht' && p.kanaal === kanaal).map((p) => ({ ...p, van: 'tom' }));
  return [...vanTeam, ...vanTom].sort((a, b) => (datum(a.datum) || 0) - (datum(b.datum) || 0));
}
