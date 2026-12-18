// De gegevens achter de kaart van Groovy: plekken, standen, wat Tom moet doen, filters en sorteren.
// Hier staat geen enkele plek of coördinaat. Alles komt uit de privérepo, via het model.

import { conceptStatus, antwoordOp, wachtOpTom, CONCEPT_KLAAR } from './model.js';

// ---------- vaste waarden ----------

export const GROEPEN = [
  { k: 'open', l: 'Nog niet benaderd', c: '#FFFFFF', rand: '#A9AFB8', t: '#3A3A3C', bg: '#EEF0F3', statussen: ['nieuw', 'gevonden', 'onderzocht'] },
  { k: 'wacht', l: 'Wacht op antwoord', c: '#5FA3EE', rand: '#FFFFFF', t: '#0F4C96', bg: '#E3F0FD', statussen: ['benaderd', 'herinnerd'] },
  { k: 'gesprek', l: 'In gesprek', c: '#A52FAE', rand: '#FFFFFF', t: '#6B1872', bg: '#F6E3F7', statussen: ['gereageerd', 'in gesprek'] },
  { k: 'geboekt', l: 'Geboekt', c: '#11643A', rand: '#FFFFFF', t: '#0B4A2A', bg: '#DDF1E5', statussen: ['raak'] },
  { k: 'nee', l: 'Past niet', c: '#8A8F98', rand: '#FFFFFF', t: '#48484A', bg: '#ECEDEF', statussen: ['afgewezen', 'niet-meer-benaderen'] },
];
export const GROEP = Object.fromEntries(GROEPEN.map((g) => [g.k, g]));
// Welke status Tom zet als hij op de kaart een stand kiest. Ligt de plek al in die groep, dan verandert er niets.
export const STAND_STATUS = { open: 'nieuw', wacht: 'benaderd', gesprek: 'in gesprek', geboekt: 'raak', nee: 'afgewezen' };
export const KEUZE_KLEUR = '#F47230';
export const TODO_KLEUR = '#E5484D';
export const WACHT_KLEUR = '#3A3A3C';

export function groepVan(status) {
  const s = String(status || '').toLowerCase().trim();
  if (s === 'gesloten') return null;
  return (GROEPEN.find((g) => g.statussen.includes(s)) || GROEP.open).k;
}

export const FAMILIES = [
  { k: 'eten', l: 'Eten', soorten: ['restaurant', 'brasserie', 'eetcafe', 'lunchroom', 'grand-cafe'] },
  { k: 'cafe', l: 'Cafés en bars', soorten: ['cafe', 'muziekcafe', 'bar', 'proeflokaal', 'societeit'] },
  { k: 'feest', l: 'Trouwen en feest', soorten: ['trouwlocatie', 'landgoed', 'kasteel', 'boerderijlocatie', 'wijngaard', 'hotel'] },
  { k: 'buiten', l: 'Buiten en sport', soorten: ['paviljoen', 'golfclub', 'sportclub', 'recreatiepark'] },
  { k: 'event', l: 'Evenementen en podia', soorten: ['evenement', 'evenementenlocatie', 'podium', 'organisator'] },
  { k: 'overig', l: 'Overig', soorten: [] },
];
export const ICOON = {
  eten: 'M7 3v7M5 3v4a2 2 0 0 0 4 0V3M7 10v11M17 21V3c-2.2 1.2-3.5 3.6-3.5 6.5V13H17',
  cafe: 'M6 3h12l-1.4 8.2a4.7 4.7 0 0 1-9.2 0L6 3zM12 16v5M8.5 21h7',
  feest: 'M9.5 20a5 5 0 1 0 0-10a5 5 0 1 0 0 10zM14.5 20a5 5 0 1 0 0-10a5 5 0 1 0 0 10zM12 3l2 2.5-2 2-2-2z',
  buiten: 'M12 2.5l6 8.5h-3.5l5 6.5H4.5l5-6.5H6zM12 17.5v4',
  event: 'M9 18V5.5l11-2V16M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0zM20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0z',
  overig: 'M4 10.5L12 4l8 6.5V20H4zM10 20v-5h4v5',
};
export function familieVan(soort) {
  const s = String(soort || '').toLowerCase();
  return (FAMILIES.find((f) => f.soorten.includes(s)) || FAMILIES[FAMILIES.length - 1]).k;
}

export const SOORT_NAAM = {
  restaurant: 'Restaurant', brasserie: 'Brasserie', 'grand-cafe': 'Grand café', eetcafe: 'Eetcafé', cafe: 'Café', muziekcafe: 'Muziekcafé',
  lunchroom: 'Lunchroom', bar: 'Bar', proeflokaal: 'Proeflokaal', hotel: 'Hotel', trouwlocatie: 'Trouwlocatie', landgoed: 'Landgoed',
  kasteel: 'Kasteel', paviljoen: 'Paviljoen', golfclub: 'Golfclub', sportclub: 'Sportclub', societeit: 'Sociëteit',
  evenementenlocatie: 'Evenementenlocatie', boerderijlocatie: 'Boerderijlocatie', wijngaard: 'Wijngaard', recreatiepark: 'Recreatiepark',
  podium: 'Podium', evenement: 'Evenement', organisator: 'Organisator', tuincentrum: 'Tuincentrum', winkelcentrum: 'Winkelcentrum',
  zorginstelling: 'Zorginstelling', overig: 'Overig',
};
export const soortNaam = (s) => SOORT_NAAM[String(s || '').toLowerCase()] || (s ? s[0].toUpperCase() + s.slice(1) : 'Plek');

export const TIER = { S: { l: 'Top', n: 4 }, A: { l: 'Goed', n: 3 }, B: { l: 'Kan', n: 2 }, C: { l: 'Matig', n: 1 } };
export const sterren = (tier) => '★★★★'.slice(0, (TIER[tier] || { n: 0 }).n);
export const LIVE = { ja: 'Ja, programmeert het', soms: 'Soms', nee: 'Nee', onbekend: 'Onbekend' };

export const TODO_KORT = { concept: 'Concept van Groovy klaar, jij verstuurt', herinnering: 'Herinnering klaar, jij verstuurt', reactie: 'Reactie binnen, jij antwoordt' };
export const TODO_KOP = { concept: 'Concept van Groovy, klaar om te versturen', herinnering: 'Herinnering van Groovy, klaar om te versturen', reactie: 'Er is gereageerd' };

// Wat volgens de seizoenskalender van Groovy nu past, per maand (0 is januari).
const NU = [
  { maanden: [11, 0, 1], l: 'December tot februari: terrassen, zomerevenementen en bruiloften', segmenten: ['terras-zondagmiddag', 'evenement-seizoen', 'trouwlocatie', 'bureau-planner'], soorten: [] },
  { maanden: [2, 3], l: 'Maart en april: terrassen, Moederdag, Pinksteren en Vaderdag', segmenten: ['terras-zondagmiddag', 'diner-borrel'], soorten: ['golfclub', 'recreatiepark', 'paviljoen'] },
  { maanden: [4, 5, 6], l: 'Mei tot juli: de zomer en vroeg de kerst', segmenten: ['terras-zondagmiddag', 'evenement-seizoen'], soorten: ['tuincentrum'] },
  { maanden: [7, 8, 9], l: 'Augustus tot oktober: de kerst en de bedrijfsfeesten', segmenten: ['diner-borrel', 'zorg'], soorten: ['hotel', 'evenementenlocatie', 'tuincentrum'] },
  { maanden: [10], l: 'November: nieuwjaarsborrels en bruiloften van volgend jaar', segmenten: ['diner-borrel', 'trouwlocatie', 'bureau-planner'], soorten: [] },
];
export function nuSeizoen(d = new Date()) {
  return NU.find((n) => n.maanden.includes(d.getMonth())) || NU[0];
}

export const LENZEN = [
  ['alles', 'Alles'], ['todo', 'Te doen voor jou'], ['keuze', 'Keuze van Groovy'], ['open', 'Nog niet benaderd'],
  ['wacht', 'Wacht op antwoord'], ['gesprek', 'In gesprek'], ['geboekt', 'Geboekt'], ['nee', 'Past niet'],
];

export const RINGEN_KM = [10, 20, 30, 40];

// Het midden van de kaart staat in plekken-geo.json in de privérepo, net als alle punten: de code van de werkplek is openbaar.
// Ontbreekt het, dan nemen we het gemiddelde van de punten. Geeft null als er geen enkel punt is.
export function middenVan(team, plekken) {
  const c = team.centrum;
  if (c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lon))) return { lat: Number(c.lat), lon: Number(c.lon), naam: c.naam || '' };
  const met = plekken.filter((p) => p.lat != null);
  if (!met.length) return null;
  return { lat: met.reduce((s, p) => s + p.lat, 0) / met.length, lon: met.reduce((s, p) => s + p.lon, 0) / met.length, naam: '' };
}

// ---------- plekken uit het model ----------

const ingetrokken = (p) => String(p.waarde || '').toLowerCase() === 'ingetrokken';

// Maakt van de contactlijst, de coördinaten, de keuze, de concepten, de berichten en het postvak één lijst plekken.
export function maakPlekken(team) {
  const geo = team.geo || {};
  const verwerkt = team.verwerkt || {};
  const keuzeLijst = Array.isArray(team.keuze?.plekken) ? team.keuze.plekken : [];
  const keuze = Object.fromEntries(keuzeLijst.filter((k) => k && k.id).map((k) => [k.id, k]));

  // Concepten per plek, de nieuwste eerst (het id begint met de datum).
  const concepten = {};
  for (const c of team.concepten || []) {
    if (!c.contact) continue;
    (concepten[c.contact] ||= []).push({ c, s: conceptStatus(team, c) });
  }

  // Een open aanvraag: een bericht in #aanvragen over de plek waar Tom nog niet op antwoordde.
  const aanvragen = {};
  for (const b of team.berichten || []) {
    if (!b.contact || b.kanaal !== 'aanvragen') continue;
    (aanvragen[b.contact] ||= []).push(b);
  }

  // Wat Tom op de kaart deed (soort plek) en wat Groovy nog niet verwerkte.
  const vanTom = {};
  for (const p of team.postvak || []) {
    if (p.soort !== 'plek' || !p.contact) continue;
    (vanTom[p.contact] ||= []).push({ ...p, wacht: !verwerkt[p.id] });
  }

  const plekken = [];
  for (const r of team.contacten || []) {
    if (!r.id) continue;
    const statusLijst = String(r.status || '').toLowerCase().trim();
    const acties = vanTom[r.id] || [];
    const open = acties.filter((a) => a.wacht);
    let status = statusLijst;
    for (const a of open) if (a.actie === 'stand' && a.waarde) status = String(a.waarde).toLowerCase();

    const eigenConcepten = (concepten[r.id] || []).sort((a, b) => String(b.c.id).localeCompare(String(a.c.id)));
    // Tom markeerde een concept als verstuurd en Groovy zag het nog niet: dan wacht de plek op antwoord.
    const verstuurdWacht = eigenConcepten.find(({ s, c }) => s.door === 'tom' && ['verstuurd', 'aangepast verstuurd'].includes(s.status)
      && !verwerkt[s.entry?.id] && c.status === CONCEPT_KLAAR);
    if (verstuurdWacht && groepVan(status) === 'open') status = 'benaderd';

    const groep = groepVan(status);
    if (!groep) continue; // gesloten toont de kaart niet

    const g = geo[r.id];
    const opdrachtWacht = [...open].reverse().find((a) => a.actie === 'benaderen' || a.actie === 'overslaan');
    let opdracht = null;
    if (opdrachtWacht) opdracht = ingetrokken(opdrachtWacht) ? null : opdrachtWacht.actie;
    else if (/^benaderen\b/i.test(r.volgende_stap || '')) opdracht = 'benaderen';
    else if (/^overslaan\b/i.test(r.volgende_stap || '')) opdracht = 'overslaan';

    const k = keuze[r.id];
    const plek = {
      id: r.id,
      naam: r.organisatie || r.naam || r.id,
      soort: String(r.soort || '').toLowerCase(),
      fam: familieVan(r.soort),
      plaats: r.plaats || g?.woonplaats || '',
      tier: TIER[r.tier] ? r.tier : 'B',
      status, statusLijst, groep,
      lat: typeof g?.lat === 'number' ? g.lat : null,
      lon: typeof g?.lon === 'number' ? g.lon : null,
      precisie: g?.precisie || 'geen',
      km: typeof g?.km === 'number' ? g.km : null,
      email: r.email || (/@/.test(r.adres || '') ? r.adres : ''),
      live: String(r.live_muziek || 'onbekend').toLowerCase(),
      tags: String(r.tags || '').split(';').map((x) => x.trim()).filter(Boolean),
      segment: String(r.segment || '').toLowerCase(),
      keuze: k ? { nummer: Number(k.nummer) || 0, reden: String(k.reden || '') } : null,
      opdracht,
      opdrachtWacht: Boolean(opdrachtWacht),
      acties,
      wacht: open.length > 0 || Boolean(verstuurdWacht),
      concepten: eigenConcepten,
      aanvragen: aanvragen[r.id] || [],
      r,
    };
    plek.todo = todoVan(team, plek);
    plekken.push(plek);
  }
  return plekken;
}

// Wat Tom bij deze plek moet doen: een concept of herinnering versturen, of een reactie beantwoorden.
function todoVan(team, p) {
  const klaar = p.concepten.find(({ s }) => s.status === CONCEPT_KLAAR);
  if (klaar) return { soort: klaar.c.soort === 'herinnering' ? 'herinnering' : 'concept', concept: klaar.c };
  const laatste = p.aanvragen[p.aanvragen.length - 1] || null;
  const beantwoord = laatste && antwoordOp(team, laatste.id);
  if (laatste && wachtOpTom(laatste) && !beantwoord) return { soort: 'reactie', bericht: laatste, open: true };
  const standGezet = p.acties.some((a) => a.wacht && a.actie === 'stand');
  if (p.status === 'gereageerd' && !standGezet && !beantwoord) return { soort: 'reactie', bericht: laatste, open: false };
  return null;
}

// ---------- filters ----------

export const ALLE_FAMS = Object.fromEntries(FAMILIES.map((f) => [f.k, true]));
export const ALLE_TIERS = { S: true, A: true, B: true, C: true };

export function zoekTekst(p) {
  return `${p.naam} ${p.plaats} ${soortNaam(p.soort)} ${p.soort}`.toLowerCase();
}

export function basisOk(p, f, seizoen = nuSeizoen()) {
  if (!f.fams[p.fam] || !f.tiers[p.tier]) return false;
  if (f.mail && !p.email) return false;
  if (f.live && !['ja', 'soms'].includes(p.live)) return false;
  if (f.nu && !(seizoen.segmenten.includes(p.segment) || seizoen.soorten.includes(p.soort))) return false;
  const q = (f.q || '').trim().toLowerCase();
  if (q && !zoekTekst(p).includes(q)) return false;
  return true;
}

export function lensOk(p, lens) {
  if (lens === 'alles') return true;
  if (lens === 'todo') return Boolean(p.todo);
  if (lens === 'keuze') return Boolean(p.keuze);
  return p.groep === lens;
}

// ---------- sorteren ----------

const RANG = { S: 0, A: 1, B: 2, C: 3 };
const km = (p) => (p.km == null ? 999 : p.km);
const prio = (p) => (p.todo ? 0 : p.keuze ? 1 : 2);
export const SORTEREN = [
  ['slim', 'Wat nu eerst'], ['match', 'Beste match'], ['afstand', 'Dichtbij eerst'], ['naam', 'Naam'],
];
export function sorteer(lijst, hoe) {
  const f = {
    slim: (a, b) => prio(a) - prio(b) || (a.keuze && b.keuze ? a.keuze.nummer - b.keuze.nummer : 0) || RANG[a.tier] - RANG[b.tier] || km(a) - km(b),
    match: (a, b) => RANG[a.tier] - RANG[b.tier] || prio(a) - prio(b) || km(a) - km(b),
    afstand: (a, b) => km(a) - km(b),
    naam: (a, b) => a.naam.localeCompare(b.naam, 'nl'),
  }[hoe] || (() => 0);
  return lijst.slice().sort((a, b) => f(a, b) || a.naam.localeCompare(b.naam, 'nl'));
}

// ---------- voortgang ----------

// Hoe ver een plek kwam: 0 niet benaderd, 1 benaderd, 2 reactie, 3 geboekt. Een nee telt mee als er contact was.
export function fase(p) {
  if (p.groep === 'geboekt') return 3;
  if (p.groep === 'gesprek') return 2;
  if (p.groep === 'wacht') return 1;
  if (p.groep === 'nee') return p.r.laatste_contact ? 2 : 0;
  return 0;
}

export function voortgang(plekken) {
  const n = (min, lijst = plekken) => lijst.filter((p) => fase(p) >= min).length;
  const ringen = [[0, 10, 'Binnen 10 km'], [10, 20, '10 tot 20 km'], [20, 30, '20 tot 30 km'], [30, 1e9, 'Verder dan 30 km']]
    .map(([van, tot, l]) => {
      const g = plekken.filter((p) => p.km != null && p.km >= van && p.km < tot);
      return { l, n: g.length, benaderd: n(1, g) };
    }).filter((r) => r.n);
  const perSoort = FAMILIES.map((f) => {
    const g = plekken.filter((p) => p.fam === f.k);
    return { k: f.k, l: f.l, n: g.length, benaderd: n(1, g), reactie: n(2, g), geboekt: n(3, g) };
  });
  return { benaderd: n(1), reactie: n(2), geboekt: n(3), ringen, perSoort };
}

// ---------- bollen ----------

// Plekken per plaats, en plaatsen die elkaar op het scherm raken samen in één bol.
// punt(p) geeft de plek in pixels op het huidige zoomniveau.
export const bolStraal = (n) => 10 + 2.1 * Math.sqrt(n);
export function maakBollen(plekken, punt, ruimte = 10) {
  const per = new Map();
  for (const p of plekken) {
    if (p.lat == null) continue;
    const naam = p.plaats || 'Onbekend';
    const xy = punt(p);
    let c = per.get(naam);
    if (!c) per.set(naam, (c = { namen: [naam], n: 0, sx: 0, sy: 0, leden: [] }));
    c.n++; c.sx += xy.x; c.sy += xy.y; c.leden.push(p);
  }
  const lijst = [...per.values()].map((c) => ({ ...c, x: c.sx / c.n, y: c.sy / c.n })).sort((a, b) => b.n - a.n);
  const bollen = [];
  for (const c of lijst) {
    const raak = bollen.find((b) => Math.hypot(b.x - c.x, b.y - c.y) < bolStraal(b.n) + bolStraal(c.n) + ruimte);
    if (raak) {
      // Het midden schuift mee naar het gewicht van de plekken.
      raak.x = (raak.x * raak.n + c.x * c.n) / (raak.n + c.n);
      raak.y = (raak.y * raak.n + c.y * c.n) / (raak.n + c.n);
      raak.n += c.n;
      raak.leden.push(...c.leden);
      raak.namen.push(...c.namen);
    } else bollen.push({ ...c, leden: c.leden.slice(), namen: c.namen.slice() });
  }
  return bollen;
}

// Plekken op precies hetzelfde punt (zonder adres, in het midden van hun plaats) leggen we in een spiraal om dat punt,
// zodat je ze allemaal kunt aanklikken. Alleen voor de tekening: de coördinaten zelf blijven zoals PDOK ze gaf.
// Geeft per id de verschuiving in pixels, en de groepen van zes of meer (die krijgen een stippellijn eromheen).
export function spreiding(plekken, stap) {
  const per = new Map();
  for (const p of plekken) {
    if (p.lat == null) continue;
    const key = `${p.lat},${p.lon}`;
    if (!per.has(key)) per.set(key, []);
    per.get(key).push(p);
  }
  const uit = new Map();
  const groepen = [];
  for (const groep of per.values()) {
    if (groep.length === 1) { uit.set(groep[0].id, { dx: 0, dy: 0 }); continue; }
    groep.sort((a, b) => a.id.localeCompare(b.id));
    groep.forEach((p, i) => {
      const hoek = i * 2.39996;
      const r = stap * Math.sqrt(i);
      uit.set(p.id, { dx: Math.cos(hoek) * r, dy: Math.sin(hoek) * r });
    });
    if (groep.length >= 6) groepen.push({ lat: groep[0].lat, lon: groep[0].lon, n: groep.length, r: stap * Math.sqrt(groep.length - 1) + stap, plaats: groep[0].plaats });
  }
  uit.groepen = groepen;
  return uit;
}

export const getal = (n) => Number(n || 0).toLocaleString('nl-NL');
export const kmTekst = (k) => (k == null ? '' : `${String(k).replace('.', ',')} km`);
