// De gegevens achter de kaart van Groovy: plekken, standen, wat Tom moet doen, filters en sorteren.
// Hier staat geen enkele plek of coördinaat. Alles komt uit de privérepo, via het model.

import { conceptStatus, antwoordOp, wachtOpTom, ingetrokkenDoor, CONCEPT_KLAAR } from './model.js';
import { standVan, optredensUit, optiesUit, dagTekst, vandaagIso, isDag, SLOT } from './plek-stand.js';

// ---------- vaste waarden ----------

// De standen. Kleur en icoon zeggen hetzelfde, dan hangt het niet alleen aan kleur.
// Oranje (keuze van Groovy) ligt te dicht bij het geel van Nu niet en komt daarom alleen voor bij Nog niet benaderd.
export const GROEPEN = [
  { k: 'gesprek', l: 'In gesprek', c: '#A52FAE', rand: '#A52FAE', t: '#6B1872', bg: '#F6E3F7', statussen: ['gereageerd', 'in gesprek'], i: 'M5 6h14v9h-8l-4 3.5V15H5z' },
  { k: 'geboekt', l: 'Geboekt', c: '#11643A', rand: '#11643A', t: '#0B4A2A', bg: '#DDF1E5', statussen: ['raak'], i: 'M5.5 12.5l4.5 4.5 8.5-9.5' },
  { k: 'wacht', l: 'Wacht op antwoord', c: '#5FA3EE', rand: '#5FA3EE', t: '#0F4C96', bg: '#E3F0FD', statussen: ['benaderd', 'herinnerd'], i: 'M4 7h16v11H4zM4.5 7.5L12 13.5l7.5-6' },
  { k: 'nuniet', l: 'Nu niet, later weer', kort: 'Nu niet', c: '#D99A00', rand: '#D99A00', t: '#5E4300', bg: '#FFF1CC', statussen: ['nu-niet'], i: 'M12 7v5.5l3.5 2M12 3.8a8.2 8.2 0 1 0 0 16.4a8.2 8.2 0 1 0 0-16.4z', donker: true },
  { k: 'stil', l: 'Geen antwoord', c: '#FFFFFF', rand: '#7FA9D6', t: '#2F4A66', bg: '#EDF3F9', statussen: [], i: '' },
  { k: 'nooit', l: 'Niet meer mailen', c: '#3A3A3C', rand: '#3A3A3C', t: '#1C1C1E', bg: '#E4E4E7', statussen: [SLOT], i: 'M7 7l10 10M17 7L7 17' },
  { k: 'nee', l: 'Past niet bij ons', c: '#8A8F98', rand: '#8A8F98', t: '#48484A', bg: '#ECEDEF', statussen: ['afgewezen'], i: '' },
  { k: 'open', l: 'Nog niet benaderd', c: '#FFFFFF', rand: '#A9AFB8', t: '#3A3A3C', bg: '#EEF0F3', statussen: ['nieuw', 'gevonden', 'onderzocht'], i: '' },
];
export const GROEP = Object.fromEntries(GROEPEN.map((g) => [g.k, g]));
// Een optie is geen stand van een plek, maar heeft wel een kleur en een icoon: een dag die vastgehouden wordt.
GROEP.optie = { k: 'optie', l: 'Optie', c: '#0E7C86', rand: '#0E7C86', t: '#0A4F56', bg: '#DDF1F3', statussen: [], i: 'M5 7h14v12H5zM5 11h14M9 4.5v4M15 4.5v4' };
// De vijf standen in de rij boven de kaart, en de standen van plekken waar wij iets mee hebben.
export const STANDEN = ['gesprek', 'geboekt', 'wacht', 'nuniet', 'stil'];
export const ONS = [...STANDEN, 'nooit'];
export const KEUZE_KLEUR = '#F47230';
export const TODO_KLEUR = '#E5484D';
export const HART_KLEUR = '#D6336C';
export const HART = 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z';
// Zo lang na ons laatste bericht noemen we het Geen antwoord.
export const STIL_NA_DAGEN = 30;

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

export const TODO_KOP = { check: 'De laatste check, klaar om te versturen', bedankje: 'Een bedankje, klaar om te versturen', concept: 'Bericht van Groovy, klaar om te versturen', herinnering: 'Herinnering van Groovy, klaar om te versturen', opnieuw: 'Nieuw bericht van Groovy, klaar om te versturen', reactie: 'Jij bent aan zet' };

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

// Nog niet benaderd: drie lagen, hooguit één tegelijk aan.
export const LAGEN = [['top', 'Topkansen', ['S']], ['goed', 'Alle goede', ['S', 'A']], ['alles', 'Hele database', null]];
export function laagOk(p, laag) {
  if (!laag || ONS.includes(p.groep)) return false;
  if (laag === 'alles') return true;
  return p.groep === 'open' && LAGEN.find(([k]) => k === laag)[2].includes(p.tier);
}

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

const MAAND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
// "22 dec", en met het jaar erbij als het niet dit jaar is.
export function kortDag(iso, nu = vandaagIso()) {
  if (!isDag(iso)) return '';
  const [j, m, d] = iso.split('-').map(Number);
  return `${d} ${MAAND[m - 1]}${String(j) !== nu.slice(0, 4) ? ` ${j}` : ''}`;
}
const zin = (x) => { const t = String(x || '').trim(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };

// Eén gebeurtenis uit het verloop in gewone woorden.
function gebeurtenisTekst(v, nu) {
  const t = String(v.tekst || '').trim();
  switch (v.soort) {
    case 'gemaild': return t || 'Gemaild';
    case 'herinnerd': return t || 'Herinnering gestuurd';
    case 'antwoord': if (/^Tom heeft geantwoord/.test(t)) return t;
      return t ? `Antwoord: ${t}` : 'Positief antwoord';
    case 'nu-niet': return t ? `Antwoord: ${t}` : 'Nu niet, later weer';
    case 'niet-meer': return t ? `Niet meer mailen: ${t}` : 'Niet meer mailen';
    case 'past-niet': return t ? `Past niet bij ons: ${t}` : 'Past niet bij ons';
    case 'van-slot': return 'Van het slot gehaald';
    case 'optreden': return `${v.datum > nu ? 'Geboekt' : 'Gespeeld'}${t ? `: ${t}` : ''}`;
    case 'optreden-vervallen': return 'Optreden vervallen';
    case 'optie': return `Optie op deze dag${t ? `: ${t}` : ''}`;
    case 'optie-vervallen': return 'Optie vervallen';
    case 'automatisch': return t || 'Automatisch antwoord';
    case 'niet-bezorgd': return t || 'De mail kwam terug';
    default: return zin(t || v.soort);
  }
}
const EERST = { gemaild: 0, herinnerd: 1 };

// De gebeurtenissen van een plek op volgorde, klaar om te tonen: { d, t, datum, soort, wacht }.
export function verloopVan(lijst, nu = vandaagIso()) {
  return lijst.map((v, i) => ({ v, i }))
    .filter(({ v }) => isDag(v.datum))
    .sort((a, b) => a.v.datum.localeCompare(b.v.datum) || (EERST[a.v.soort] ?? 2) - (EERST[b.v.soort] ?? 2) || a.i - b.i)
    .map(({ v }) => ({ d: kortDag(v.datum, nu), t: gebeurtenisTekst(v, nu), datum: v.datum, soort: v.soort, wacht: Boolean(v.wacht) }));
}

const dagenGeleden = (iso, nu) => Math.round((Date.parse(`${nu}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`)) / 86400000);

const maakCache = new WeakMap();
// Maakt van de contactlijst, het verloop, de coördinaten, de keuze, de concepten, de berichten en het postvak één lijst plekken.
export function maakPlekken(team) {
  let uit = maakCache.get(team);
  if (!uit) { uit = bouwPlekken(team); maakCache.set(team, uit); }
  return uit;
}

function bouwPlekken(team) {
  const nu = vandaagIso();
  const geo = team.geo || {};
  const verwerkt = team.verwerkt || {};
  const stand = standVan(team);
  const keuzeLijst = Array.isArray(team.keuze?.plekken) ? team.keuze.plekken : [];
  const keuze = Object.fromEntries(keuzeLijst.filter((k) => k && k.id).map((k) => [k.id, k]));

  // Concepten per plek, de nieuwste eerst (het id begint met de datum).
  const concepten = {};
  for (const c of team.concepten || []) {
    if (!c.contact) continue;
    (concepten[c.contact] ||= []).push({ c, s: conceptStatus(team, c) });
  }

  // Berichten in #aanvragen over een plek.
  const aanvragen = {};
  for (const b of team.berichten || []) {
    if (!b.contact || b.kanaal !== 'aanvragen') continue;
    (aanvragen[b.contact] ||= []).push(b);
  }

  // Wat Tom op de kaart deed (soort plek) en wat nog niet verwerkt is.
  const vanTom = {};
  for (const p of team.postvak || []) {
    if (p.soort !== 'plek' || !p.contact) continue;
    (vanTom[p.contact] ||= []).push({ ...p, wacht: !verwerkt[p.id] });
  }

  const plekken = [];
  for (const oud of team.contacten || []) {
    if (!oud.id) continue;
    const r = stand.rijen.get(oud.id) || oud;
    const status = String(r.status || '').toLowerCase().trim();
    let groep = groepVan(status);
    if (!groep) continue; // gesloten toont de kaart niet

    const acties = vanTom[r.id] || [];
    const open = acties.filter((a) => a.wacht);
    const eigenConcepten = (concepten[r.id] || []).sort((a, b) => String(b.c.id).localeCompare(String(a.c.id)));
    const klaar = groep === 'nooit' ? null : eigenConcepten.find(({ s }) => s.status === CONCEPT_KLAAR)?.c || null;
    const gebeurd = stand.verloop.get(r.id) || [];
    const optredens = optredensUit(gebeurd);
    const opties = optiesUit(gebeurd).filter((o) => o.datum >= nu);

    // Geen antwoord rekenen we uit: lang geleden gemaild, niets terug, en er staat geen herinnering meer klaar.
    if (groep === 'wacht') {
      const onze = gebeurd.filter((v) => ['gemaild', 'herinnerd'].includes(v.soort)).map((v) => v.datum).concat(isDag(r.laatste_contact) ? r.laatste_contact : []).sort();
      const laatst = onze[onze.length - 1];
      if (laatst && dagenGeleden(laatst, nu) > STIL_NA_DAGEN && !klaar) groep = 'stil';
    }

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
      status, groep,
      lat: typeof g?.lat === 'number' ? g.lat : null,
      lon: typeof g?.lon === 'number' ? g.lon : null,
      precisie: g?.precisie || 'geen',
      km: typeof g?.km === 'number' ? g.km : null,
      email: r.email || (/@/.test(r.adres || '') ? r.adres : ''),
      live: String(r.live_muziek || 'onbekend').toLowerCase(),
      tags: String(r.tags || '').split(';').map((x) => x.trim()).filter(Boolean),
      segment: String(r.segment || '').toLowerCase(),
      // Het nummer van Groovy's keuze verdwijnt zodra we de plek benaderd hebben.
      keuze: k && groep === 'open' ? { nummer: Number(k.nummer) || 0, reden: String(k.reden || '') } : null,
      favoriet: /^(ja|aan)$/i.test(r.favoriet || ''),
      slot: groep === 'nooit',
      ons: ONS.includes(groep),
      optredens,
      opties,
      afspraak: stand.afspraken.get(r.id) || {},
      gebeurd: verloopVan(gebeurd, nu),
      opdracht,
      opdrachtWacht: Boolean(opdrachtWacht),
      acties,
      // Een klik die een script binnen een paar minuten in de lijst zet, en iets waar Groovy zelf naar kijkt.
      wordtVerwerkt: stand.wacht.has(r.id),
      concepten: eigenConcepten,
      concept: klaar,
      aanvragen: aanvragen[r.id] || [],
      r,
    };
    plek.aanZet = aanZetVan(team, plek);
    plekken.push(plek);
  }
  return plekken;
}

// Moet Tom hier antwoorden? Geeft { bericht, open } of null. Een klaarstaand concept telt niet: dat staat in #te-versturen.
function aanZetVan(team, p) {
  if (!['gesprek', 'geboekt', 'wacht', 'stil'].includes(p.groep)) return null;
  // De laatste vraag telt. Een gewoon bericht erna (een antwoord op iets wat Tom vroeg) verandert niet wie er aan zet is.
  const vragen = p.aanvragen.filter((b) => ['vraag', 'besluit'].includes(b.soort) && !ingetrokkenDoor(team, b.id));
  const laatste = vragen[vragen.length - 1] || p.aanvragen[p.aanvragen.length - 1] || null;
  const beantwoord = laatste && antwoordOp(team, laatste.id);
  const stap = String(p.r.volgende_stap || '');
  const zij = /^wacht op hen/i.test(stap);
  const laatsteStand = p.acties.filter((a) => a.actie === 'stand').pop();
  const klikNa = laatste && laatsteStand && new Date(laatsteStand.datum) > new Date(laatste.datum);
  if (laatste && wachtOpTom(laatste) && !beantwoord && !(klikNa && zij)) return { bericht: laatste, open: true };
  const vers = beantwoord && !team.verwerkt?.[beantwoord.id];
  if (/^tom is aan zet/i.test(stap) && !vers) return { bericht: laatste, open: false };
  if (p.status === 'gereageerd' && !zij && !beantwoord) return { bericht: laatste, open: false };
  return null;
}

// De stand in woorden voor het kaartje: bij een optreden ook of het nog komt of al geweest is.
export function standTekst(p, nu = vandaagIso()) {
  const l = GROEP[p.groep].l;
  if (p.groep === 'gesprek' && p.opties.length) return `${l}, optie op ${dagTekst(p.opties[0].datum)}`;
  if (p.groep !== 'geboekt' || !p.optredens.length) return l;
  const komt = p.optredens.find((o) => o.datum >= nu);
  const o = komt || p.optredens[p.optredens.length - 1];
  const n = p.optredens.length;
  return `${komt ? 'Geboekt' : 'Gespeeld'}, ${dagTekst(o.datum)}${n > 1 ? ` · ${n} keer` : ''}`;
}

// Wat er hierna gebeurt: { kop, t }. De kop is leeg als Tom zelf aan zet is.
export function hierna(p, nu = vandaagIso()) {
  const r = p.r;
  if (p.aanZet) return { kop: '', t: 'Jij bent aan zet: antwoorden.' };
  if (p.concept) return { kop: '', t: `${p.concept.soort === 'herinnering' ? 'Er staat een herinnering' : 'Er staat een bericht'} klaar, jij verstuurt.` };
  const stap = String(r.volgende_stap || '').trim();
  switch (p.groep) {
    case 'nuniet': return { kop: 'Hierna:', t: isDag(r.volgende_datum) && r.volgende_datum > nu ? `Groovy probeert het weer vanaf ${dagTekst(r.volgende_datum)}` : 'Groovy mag het weer proberen' };
    case 'nooit': return { kop: '', t: 'Op slot. Niemand maakt hier nog een bericht voor.' };
    case 'nee': return { kop: '', t: 'Ons eigen oordeel. Groovy benadert deze plek niet.' };
    case 'stil': return { kop: 'Hierna:', t: 'Groovy laat deze plek rusten' };
    case 'geboekt': {
      const komt = p.optredens.find((o) => o.datum >= nu);
      return komt ? { kop: 'Hierna:', t: `Optreden op ${dagTekst(komt.datum)}` } : null;
    }
    case 'gesprek': return { kop: 'Hierna:', t: !stap || /^wacht op hen/i.test(stap) ? `Zij zijn aan zet${p.opties.length ? `, optie op ${dagTekst(p.opties[0].datum)}` : ''}` : stap };
    case 'wacht': return { kop: 'Hierna:', t: stap || 'Groovy houdt het antwoord in de gaten' };
    default:
      if (p.opdracht === 'benaderen') return { kop: 'Hierna:', t: 'Groovy schrijft een bericht' };
      if (p.opdracht === 'overslaan') return { kop: 'Hierna:', t: 'Groovy slaat deze plek over' };
      if (/^ander adres zoeken/i.test(stap)) return { kop: 'Hierna:', t: 'Groovy zoekt een ander adres' };
      return p.keuze ? { kop: '', t: `Keuze ${p.keuze.nummer} van Groovy deze week` } : null;
  }
}

// Wat er het laatst gebeurde, in één korte regel voor de lijst.
export function laatste(p, nu = vandaagIso()) {
  const komt = p.gebeurd.find((v) => v.soort === 'optreden' && v.datum >= nu) || p.gebeurd.find((v) => v.soort === 'optie' && p.opties.some((o) => o.datum === v.datum));
  const v = komt || p.gebeurd.filter((x) => x.datum <= nu).pop() || p.gebeurd[p.gebeurd.length - 1];
  if (!v) return '';
  return `${v.d}: ${v.t.replace(/ naar \S+@\S+/, '').replace(/^Antwoord: /, '')}`;
}
const laatsteDag = (p) => (p.gebeurd.length ? p.gebeurd[p.gebeurd.length - 1].datum : p.r.laatste_contact || '');

// De lijst links: dezelfde plekken als op de kaart, in groepjes. Binnen een groep het nieuwste eerst.
export function groepeer(plekken) {
  const nieuwst = (a, b) => String(laatsteDag(b)).localeCompare(String(laatsteDag(a))) || a.naam.localeCompare(b.naam, 'nl');
  const uit = [];
  const zet = plekken.filter((p) => p.aanZet).sort(nieuwst);
  if (zet.length) uit.push({ k: 'zet', l: 'Jij bent aan zet', plekken: zet });
  for (const k of ONS) {
    const g = plekken.filter((p) => p.groep === k && !p.aanZet).sort(nieuwst);
    if (g.length) uit.push({ k, l: GROEP[k].l, plekken: g });
  }
  return uit;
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

// ---------- sorteren ----------

const RANG = { S: 0, A: 1, B: 2, C: 3 };
const km = (p) => (p.km == null ? 999 : p.km);
const prio = (p) => (p.aanZet ? 0 : p.ons ? 1 : p.keuze ? 2 : 3);
export const SORTEREN = [
  ['match', 'Beste match'], ['slim', 'Wat nu eerst'], ['afstand', 'Dichtbij eerst'], ['naam', 'Naam'],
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

// Hoe ver een plek kwam: 0 niet benaderd, 1 benaderd, 2 reactie, 3 geboekt. Een nee is ook een reactie.
export function fase(p) {
  if (p.groep === 'geboekt' || p.optredens.length) return 3;
  const had = (...soorten) => p.gebeurd.some((v) => soorten.includes(v.soort));
  if (p.groep === 'gesprek' || p.groep === 'nuniet' || had('antwoord', 'nu-niet', 'niet-meer')) return 2;
  if (p.groep === 'nooit') return 2;
  if (p.groep === 'wacht' || p.groep === 'stil') return 1;
  // Een mail die terugkwam, bereikte niemand.
  const bericht = p.gebeurd.filter((v) => ['gemaild', 'herinnerd', 'niet-bezorgd'].includes(v.soort)).pop();
  if (bericht && bericht.soort !== 'niet-bezorgd') return 1;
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
  return { benaderd: n(1), reactie: n(2), geboekt: n(3), gesprek: plekken.filter((p) => p.groep === 'gesprek').length, optredens: plekken.reduce((t, p) => t + p.optredens.length, 0), ringen, perSoort };
}

// ---------- bollen ----------

// Plekken per plaats, en plaatsen die elkaar op het scherm raken samen in één bol.
// punt(p) geeft de plek in pixels op het huidige zoomniveau.
export const bolStraal = (n) => 9 + 1.15 * Math.sqrt(n);
export function maakBollen(plekken, punt, ruimte = 4) {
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

// ---------- pins uit elkaar ----------

// Hoe belangrijk een plek is voor de kleur van een samengevoegde pin: aan zet, in gesprek, geboekt, dan de rest.
const BELANG = ['nooit', 'stil', 'nuniet', 'wacht', 'geboekt', 'gesprek'];
export const belang = (p) => (p.aanZet ? 100 : 0) + BELANG.indexOf(p.groep);
export const PIN_R = 12;
const straalVan = (n, groep) => (n > 1 ? 14 : groep === 'stil' ? 6 : PIN_R);
const MAX_SCHUIF = 34; // verder van zijn plek mag een pin niet komen
const SAMEN_VANAF = 5; // zoveel pins vlak bij elkaar gaan nog los, meer niet

// Legt de pins op het scherm. Pins die elkaar raken schuiven een stukje uit elkaar; pas als dat niet meer gaat, worden ze
// samen één pin met een aantal. vast: bollen waar een pin niet overheen mag ({ x, y, r }).
// Geeft [{ leden, x, y, r }], de belangrijkste plek vooraan in leden.
export function legPins(plekken, punt, vast = []) {
  const punten = plekken.map((p) => ({ p, ...punt(p) })).sort((a, b) => belang(b.p) - belang(a.p) || a.p.id.localeCompare(b.p.id));
  let groepen = [];
  for (const q of punten) {
    const bij = groepen.find((g) => Math.hypot(g.x0 - q.x, g.y0 - q.y) < 2 * PIN_R + 4);
    if (bij) bij.leden.push(q); else groepen.push({ x0: q.x, y0: q.y, leden: [q] });
  }
  // Een paar pins bij elkaar kunnen los blijven, een hele kluit niet.
  groepen = groepen.flatMap((g) => (g.leden.length <= SAMEN_VANAF ? g.leden.map((q) => ({ x0: q.x, y0: q.y, leden: [q] })) : [g]));
  const midden = (g) => {
    g.x0 = g.leden.reduce((t, q) => t + q.x, 0) / g.leden.length;
    g.y0 = g.leden.reduce((t, q) => t + q.y, 0) / g.leden.length;
  };
  groepen.forEach(midden);
  for (let ronde = 0; ; ronde++) {
    groepen.forEach((g, i) => {
      g.r = straalVan(g.leden.length, g.leden[0].p.groep);
      // Precies op elkaar: elk een eigen kant op, altijd dezelfde.
      g.x = g.x0 + Math.cos(i * 2.4) * 0.5;
      g.y = g.y0 + Math.sin(i * 2.4) * 0.5;
    });
    duwUitElkaar(groepen, vast);
    // Wie te ver weg moest of nog ergens op ligt, gaat samen met zijn dichtste buur.
    const samen = new Set();
    let anders = false;
    for (const g of groepen) {
      if (samen.has(g)) continue;
      const buren = groepen.filter((b) => b !== g && !samen.has(b));
      const klem = Math.hypot(g.x - g.x0, g.y - g.y0) > MAX_SCHUIF || buren.some((b) => Math.hypot(b.x - g.x, b.y - g.y) < b.r + g.r - 3);
      if (!klem || !buren.length) continue;
      const b = buren.reduce((a, c) => (Math.hypot(c.x0 - g.x0, c.y0 - g.y0) < Math.hypot(a.x0 - g.x0, a.y0 - g.y0) ? c : a));
      if (Math.hypot(b.x0 - g.x0, b.y0 - g.y0) > 90) continue; // die hoort hier niet bij
      g.leden.push(...b.leden);
      g.leden.sort((x, y) => belang(y.p) - belang(x.p) || x.p.id.localeCompare(y.p.id));
      midden(g);
      samen.add(b);
      samen.add(g);
      b.weg = true;
      anders = true;
    }
    if (!anders || ronde > 30) break;
    groepen = groepen.filter((g) => !g.weg);
  }
  return groepen.map((g) => ({ leden: g.leden.map((q) => q.p), x: g.x, y: g.y, r: g.r }));
}

function duwUitElkaar(pins, vast) {
  for (let t = 0; t < 40; t++) {
    let bewoog = false;
    for (const a of pins) {
      for (const b of vast) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy) || 0.1;
        const n = a.r + b.r + 2;
        if (d < n) { a.x += (dx / d) * (n - d); a.y += (dy / d) * (n - d); bewoog = true; }
      }
    }
    for (let i = 0; i < pins.length; i++) {
      for (let j = i + 1; j < pins.length; j++) {
        const a = pins[i];
        const b = pins[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const n = a.r + b.r + 3;
        if (Math.abs(dx) >= n || Math.abs(dy) >= n) continue;
        const d = Math.hypot(dx, dy) || 0.1;
        if (d >= n) continue;
        const f = (n - d) / 2 / d;
        a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f;
        bewoog = true;
      }
    }
    if (!bewoog) break;
  }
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
