// Wat er bij het boekingskantoor van Groovy op Tom wacht, wat er vanzelf loopt, de agenda en het gesprek per plek.
// Alleen rekenen, geen schermen. Hier staat geen enkele plek: alles komt uit de privérepo, via het model.

import { openItems, isKantoor, conceptStatus, kanaalBerichten, CONCEPT_KLAAR } from './model.js';
import { maakPlekken, kortDag, soortNaam } from './kaart-data.js';
import { vandaagIso, isDag, dagTekst, standVan, SLOT } from './plek-stand.js';
import { nogNietVersturen, datumLang, volgendeRun, runTijd, datum } from './util.js';

const GETAL = ['nul', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf'];
export const getalWoord = (n) => GETAL[n] || String(n);
export const hoofd = (t) => { const s = String(t ?? ''); return s.startsWith('één') ? `Eén${s.slice(3)}` : s.charAt(0).toUpperCase() + s.slice(1); };
const plekkenTekst = (n) => `${getalWoord(n)} ${n === 1 ? 'plek' : 'plekken'}`;

export const dagenTot = (iso, nu = vandaagIso()) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${nu}T12:00:00Z`)) / 86400000);
export function overDagen(iso, nu = vandaagIso()) {
  const n = dagenTot(iso, nu);
  if (n === 0) return 'vandaag';
  if (n === 1) return 'morgen';
  if (n === -1) return 'gisteren';
  return n > 0 ? `over ${getalWoord(n)} dagen` : `${getalWoord(-n)} dagen geleden`;
}
const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
// "za 12 jun", met het jaar erbij als het niet dit jaar is.
export const dagKort = (iso, nu = vandaagIso()) => (isDag(iso) ? `${DAGEN[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${kortDag(iso, nu)}` : '');

export const isMail = (c) => (c.kanaal || 'mail').toLowerCase() === 'mail';
const BIJ_OPTREDEN = ['check', 'bedankje'];
const WEEK2 = 14;

// ---------- een antwoord dat binnenkwam ----------

// Een bericht over een antwoord heeft een vaste vorm (scripts/mailbij.mjs): wat ze schreven, het voorstel als citaat en de
// link naar de mail. Staat het er anders, dan blijft alles in rest.
export function leesVoorstel(b) {
  const tekst = String(b?.tekst || '').replace(/\r\n/g, '\n');
  const uit = { zij: '', voorstel: '', gmail: null, inGmail: /staat als concept in de draad/i.test(tekst), rest: '' };
  const rest = [];
  const citaat = [];
  for (const regel of tekst.split('\n')) {
    const zij = regel.match(/^\*\*Wat ze schreven:\*\*\s*(.+)$/i);
    const link = regel.match(/^\[Open de mail in Gmail\]\((https:\/\/mail\.google\.com\/[^)\s]+)\)\.?\s*$/i);
    if (zij && !uit.zij) uit.zij = hoofd(zij[1].trim());
    else if (link) uit.gmail = link[1];
    else if (/^\*\*Mijn (nieuwe )?voorstel\*\*/i.test(regel)) { /* de kop staat al op het scherm */ }
    else if (/^>/.test(regel)) citaat.push(regel.replace(/^>\s?/, ''));
    else rest.push(regel);
  }
  uit.voorstel = citaat.join('\n').trim();
  uit.rest = rest.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return uit;
}

// ---------- hoe ver een plek is ----------

export const STAPPEN = ['Benaderd', 'In gesprek', 'Optie', 'Geboekt', 'Gespeeld'];
// Op welke stap een plek staat: 0 tot en met 4, of -1 als er geen stap bij hoort (nog niet benaderd, of een nee).
export function stapVan(p, nu = vandaagIso()) {
  if (p.optredens.some((o) => o.datum >= nu)) return 3;
  if (p.opties.length) return 2;
  if (p.optredens.length) return 4;
  if (p.groep === 'geboekt') return 3;
  if (p.groep === 'gesprek' || p.aanZet) return 1;
  return ['wacht', 'stil'].includes(p.groep) ? 0 : -1;
}
const STAP_PIL = [['Wacht op antwoord', 'bl'], ['In gesprek', 'pa'], ['Optie', 'te'], ['Geboekt', 'gr'], ['Gespeeld', 'gr']];
export function pilVan(p) {
  const s = stapVan(p);
  if (p.groep === 'stil' && s === 0) return ['Geen antwoord', 'gy'];
  if (s >= 0) return STAP_PIL[s];
  return { nuniet: ['Nu niet', 'ge'], nooit: ['Niet meer mailen', 'zw'], nee: ['Past niet bij ons', 'gy'] }[p.groep] || ['Nog niet benaderd', 'gy'];
}
export const plekSub = (p) => [soortNaam(p.soort), p.plaats].filter(Boolean).join(' · ');

// De concepten rond een optreden: de laatste check of het bedankje.
const bijOptreden = (p, soort, dag) => p.concepten.filter(({ c }) => c.soort === soort && (c.optreden === dag || (!c.optreden && p.optredens.length === 1)));

// ---------- Vandaag ----------

const cache = new WeakMap();
export function vandaagVan(team) {
  let uit = cache.get(team);
  if (!uit) { uit = bouwVandaag(team); cache.set(team, uit); }
  return uit;
}

function bouwVandaag(team) {
  const nu = vandaagIso();
  const plekken = maakPlekken(team);
  const perId = new Map(plekken.map((p) => [p.id, p]));
  const open = openItems(team);
  const antwoorden = [];
  const versturen = [];
  const beslissen = [];
  const optreden = [];
  const later = []; // concepten die pas op of na een dag weg mogen
  const checkKomt = [];

  // Eerst antwoorden: elke plek waar Tom aan zet is, en een aanvraag van iemand die nog niet in de lijst staat.
  for (const p of plekken) {
    if (!p.aanZet) continue;
    const b = p.aanZet.bericht;
    const v = b ? leesVoorstel(b) : null;
    antwoorden.push({ key: `p-${p.id}`, naam: p.naam, regel: v?.zij || b?.titel || 'Ze reageerden. Antwoord ze zelf.', pil: pilVan(p), plek: p, ts: b ? Number(datum(b.datum)) : 0, min: 3 });
  }
  antwoorden.sort((a, b) => a.ts - b.ts); // wie het langst wacht eerst

  for (const b of open.vragen) {
    if (b.contact && perId.get(b.contact)?.aanZet) continue; // staat al bij de plek
    const aanvraag = b.kanaal === 'aanvragen';
    const dag = isDag(b.deadline) ? b.deadline : '';
    const pil = dag ? [dag < nu ? 'Verlopen' : `Deadline ${kortDag(dag, nu)}`, dag >= nu && dagenTot(dag, nu) <= 7 ? 'ro' : 'ge'] : aanvraag ? ['Aanvraag', 'pa'] : b.soort === 'besluit' ? ['Besluit', 'ge'] : ['Vraag', 'gy'];
    const zij = aanvraag ? leesVoorstel(b).zij : '';
    (aanvraag ? antwoorden : beslissen).push({
      key: `b-${b.id}`, naam: b.titel || 'Een vraag van Groovy', bericht: b, pil, dag, min: 2,
      regel: dag && dag >= nu ? `Kan nog tot ${dagTekst(dag)}, ${overDagen(dag, nu)}` : zij || eersteZin(b.tekst),
    });
  }
  // Wat het eerst verloopt bovenaan, dan het nieuwste.
  beslissen.sort((a, b) => (a.dag || '9').localeCompare(b.dag || '9') || String(b.bericht.datum).localeCompare(String(a.bericht.datum)));

  // Versturen: mails in Gmail in één stapel, een formulier of DM apart, want die ziet Groovy niet vanzelf.
  const mails = [];
  const herinneringen = [];
  for (const c of [...open.concepten].reverse()) {
    if (BIJ_OPTREDEN.includes(c.soort) && perId.has(c.contact)) continue; // die staan bij het optreden
    if (standVan(team).rijen.get(c.contact)?.status === SLOT) continue;
    if (nogNietVersturen(c)) { later.push(c); continue; }
    if (isMail(c)) (c.soort === 'herinnering' ? herinneringen : mails).push(c);
    else versturen.push(losConcept(c, perId));
  }
  const stapel = (key, lijst, een, meer, uitleg) => {
    if (!lijst.length) return;
    if (lijst.length === 1) { versturen.unshift(losConcept(lijst[0], perId)); return; }
    const inGmail = lijst.filter((c) => c.gmail_concept).length;
    versturen.unshift({ key, naam: `${lijst.length} ${meer}`, regel: uitleg(lijst), concepten: lijst, inGmail, pil: [inGmail === lijst.length ? 'Klaar in Gmail' : 'Klaar', 'bl'], min: Math.max(2, lijst.length / 2) });
  };
  stapel('herinneringen', herinneringen, 'herinnering', 'herinneringen', () => 'Voor plekken die nog niet reageerden');
  stapel('mails', mails, 'nieuwe mail', 'nieuwe mails', (l) => l.slice(0, 2).map((c) => naamVan(c, perId)).join(', ') + (l.length > 2 ? ` en ${getalWoord(l.length - 2)} andere` : ''));

  // Voor een optreden: de laatste check in de twee weken ervoor, het bedankje erna.
  for (const p of plekken) {
    for (const o of p.optredens) {
      const d = dagenTot(o.datum, nu);
      const check = bijOptreden(p, 'check', o.datum);
      const klaar = check.find(({ s, c }) => s.status === CONCEPT_KLAAR && !nogNietVersturen(c));
      const gedaan = check.some(({ s }) => s.status !== CONCEPT_KLAAR) || p.afspraak.geregeld === o.datum;
      if (d >= 0 && d <= WEEK2 && (klaar || !gedaan)) {
        if (klaar || d <= 7) optreden.push({ key: `o-${p.id}`, naam: p.naam, regel: d === 0 ? 'Vandaag spelen jullie hier' : `${hoofd(overDagen(o.datum, nu))} spelen jullie hier`, plek: p, pil: ['Geboekt', 'gr'], dag: o.datum, min: 2 });
        else checkKomt.push(p);
      }
      const bedankt = bijOptreden(p, 'bedankje', o.datum).find(({ s, c }) => s.status === CONCEPT_KLAAR && !nogNietVersturen(c));
      if (d < 0 && bedankt) optreden.push({ key: `o-${p.id}`, naam: p.naam, regel: `Jullie speelden hier ${overDagen(o.datum, nu)}. Er staat een bedankje klaar`, plek: p, pil: ['Gespeeld', 'gr'], dag: o.datum, min: 1 });
    }
  }
  optreden.sort((a, b) => a.dag.localeCompare(b.dag));

  const groepen = [['Eerst antwoorden', antwoorden], ['Versturen', versturen], ['Beslissen', beslissen], ['Voor een optreden', optreden]]
    .map(([l, items]) => ({ l, items: items.filter((x, i) => items.findIndex((y) => y.key === x.key) === i) })).filter((g) => g.items.length);
  const items = groepen.flatMap((g) => g.items);
  return { groepen, items, n: items.length, minuten: items.reduce((t, x) => t + x.min, 0), vanzelf: vanzelfVan(team, plekken, later, checkKomt, nu) };
}

const naamVan = (c, perId) => perId.get(c.contact)?.naam || c.organisatie || c.aan || c.id;
const KANAAL_REGEL = { contactformulier: ['Via hun contactformulier', 'Formulier'], formulier: ['Via hun contactformulier', 'Formulier'] };
function losConcept(c, perId) {
  const kanaal = (c.kanaal || 'mail').toLowerCase();
  const [regel, pil] = isMail(c)
    ? [c.soort === 'herinnering' ? 'Een herinnering' : c.soort === 'opnieuw' ? 'Een nieuw bericht, ze zeiden eerder nu niet' : 'Een nieuwe mail', c.gmail_concept ? 'Klaar in Gmail' : 'Klaar']
    : KANAAL_REGEL[kanaal] || ['Een persoonlijk bericht', 'DM'];
  return { key: `c-${c.id}`, naam: naamVan(c, perId), regel, pil: [pil, 'bl'], concept: c, plek: perId.get(c.contact) || null, min: 2 };
}
function eersteZin(tekst) {
  // Een vet kopje vooraan, zoals "Wat ik zie.", zegt nog niets.
  const plat = String(tekst || '').replace(/^\s*\*\*[^*]{1,30}\*\*\s*/, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
  const zin = (plat.match(/^.{15,}?[.?!](?=\s|$)/) || [plat])[0];
  return zin.length > 110 ? `${zin.slice(0, 107).replace(/\s+\S*$/, '')}...` : zin;
}

// Wat loopt zonder dat Tom iets hoeft te doen, in gewone zinnen.
function vanzelfVan(team, plekken, later, checkKomt, nu) {
  const uit = [];
  const wacht = plekken.filter((p) => p.groep === 'wacht' && !p.aanZet);
  if (wacht.length) {
    const eerste = wacht.map((p) => p.r.volgende_datum).filter((d) => isDag(d) && d >= nu).sort()[0];
    uit.push(`${hoofd(plekkenTekst(wacht.length))} ${wacht.length === 1 ? 'wacht' : 'wachten'} op antwoord.${eerste ? ` De ${wacht.length === 1 ? '' : 'eerste '}herinnering komt rond ${dagTekst(eerste)}.` : ''}`);
  }
  const zij = plekken.filter((p) => p.groep === 'gesprek' && !p.aanZet);
  if (zij.length) uit.push(`Bij ${plekkenTekst(zij.length)} zijn zij aan zet.`);
  const optie = plekken.filter((p) => p.opties.length);
  if (optie.length) uit.push(`Er ${optie.length === 1 ? 'staat' : 'staan'} bij ${plekkenTekst(optie.length)} een optie open.`);
  if (later.length) {
    const eerst = later.map((c) => nogNietVersturen(c)).sort()[0];
    uit.push(`${hoofd(getalWoord(later.length))} ${later.length === 1 ? 'bericht staat' : 'berichten staan'} klaar voor later, vanaf ${datumLang(eerst)}.`);
  }
  if (checkKomt.length) uit.push(`Groovy zet nog een laatste check klaar voor ${checkKomt.map((p) => p.naam).join(' en ')}.`);
  const schrijf = plekken.filter((p) => p.opdracht === 'benaderen' && !p.concept && p.groep === 'open');
  if (schrijf.length) uit.push(`Groovy schrijft een bericht voor ${plekkenTekst(schrijf.length)} die jij koos.`);
  const nuniet = plekken.filter((p) => p.groep === 'nuniet');
  if (nuniet.length) uit.push(nuniet.length === 1 ? 'Eén plek zei "nu niet" en komt later terug.' : `${hoofd(plekkenTekst(nuniet.length))} zeiden "nu niet" en komen later terug.`);
  const run = team.cfg.status === 'actief' ? volgendeRun(team.cfg.ritme) : null;
  if (run) uit.push(`De volgende ronde van Groovy: ${runTijd(run)}.`);
  return uit;
}

export function duurTekst(min) {
  if (min <= 5) return 'een paar minuten';
  if (min <= 12) return 'ongeveer tien minuten';
  if (min <= 20) return 'ongeveer een kwartier';
  if (min <= 40) return 'ongeveer een half uur';
  if (min <= 75) return 'ongeveer een uur';
  return 'meer dan een uur';
}

// Wat er open staat voor Tom, voor de tellers. Bij het boekingskantoor telt een stapel mails als één ding.
export function openVoorTom(team) {
  const open = openItems(team);
  return isKantoor(team) ? { ...open, totaal: vandaagVan(team).n } : open;
}

// Welke plek hoort er bij een gekozen kaart? Zo blijft het dossier staan als de kaart uit de lijst verdwijnt.
export function plekBijKey(team, key) {
  const perId = new Map(maakPlekken(team).map((p) => [p.id, p]));
  if (/^[po]-/.test(key)) return perId.get(key.slice(2)) || null;
  if (key.startsWith('c-')) return perId.get(team.concepten.find((c) => c.id === key.slice(2))?.contact) || null;
  return null;
}

// ---------- het gesprek over één plek ----------

export function gesprekVan(team, id) {
  const vanTom = team.postvak.filter((p) => p.soort === 'bericht' && p.contact === id).map((p) => ({ ...p, van: 'tom' }));
  // Een antwoord van de plek met een voorstel erbij staat al bovenaan het dossier.
  const vanTeam = team.berichten.filter((b) => b.contact === id && b.kanaal !== 'te-versturen' && !b.draad && b.soort !== 'besluit').map((b) => ({ ...b, van: 'team' }));
  return [...vanTom, ...vanTeam].sort((a, b) => (datum(a.datum) || 0) - (datum(b.datum) || 0));
}

// Alle berichten van en aan Groovy, in alle kanalen door elkaar, oudste eerst.
export function alleBerichten(team, kanalen) {
  return kanalen.flatMap((k) => kanaalBerichten(team, k)).sort((a, b) => (datum(a.datum) || 0) - (datum(b.datum) || 0));
}

// ---------- pijplijn ----------

export function pijplijnVan(team) {
  const plekken = maakPlekken(team).filter((p) => p.ons || p.groep === 'nee' || stapVan(p) >= 0);
  const nieuwst = (p) => (p.gebeurd.length ? p.gebeurd[p.gebeurd.length - 1].datum : p.r.laatste_contact || '');
  const sorteer = (l) => l.slice().sort((a, b) => nieuwst(b).localeCompare(nieuwst(a)) || a.naam.localeCompare(b.naam, 'nl'));
  const rest = plekken.filter((p) => !p.aanZet);
  const groepen = [
    ['zet', 'Jij bent aan zet', plekken.filter((p) => p.aanZet)],
    ['gesprek', 'In gesprek', rest.filter((p) => stapVan(p) === 1)],
    ['optie', 'Optie', rest.filter((p) => stapVan(p) === 2)],
    ['geboekt', 'Geboekt', rest.filter((p) => stapVan(p) === 3)],
    ['gespeeld', 'Gespeeld', rest.filter((p) => stapVan(p) === 4)],
    ['benaderd', 'Benaderd, wacht op antwoord', rest.filter((p) => p.groep === 'wacht' && stapVan(p) === 0)],
    ['stil', 'Geen antwoord', rest.filter((p) => p.groep === 'stil' && stapVan(p) === 0)],
    ['nuniet', 'Nu niet, later weer', rest.filter((p) => p.groep === 'nuniet' && stapVan(p) < 0)],
    ['nooit', 'Niet meer mailen', rest.filter((p) => p.groep === 'nooit' && stapVan(p) < 0)],
    ['nee', 'Past niet bij ons', rest.filter((p) => p.groep === 'nee' && stapVan(p) < 0)],
  ].map(([k, l, lijst]) => ({ k, l, plekken: sorteer(lijst) })).filter((g) => g.plekken.length);
  return { groepen, plekken, perStap: STAPPEN.map((_, i) => plekken.filter((p) => stapVan(p) === i).length) };
}

// ---------- agenda ----------

// Alles met een dag, in tijdvolgorde: { dag, naam, regel, pil, plek?, bericht?, key? }.
export function agendaVan(team) {
  const nu = vandaagIso();
  const plekken = maakPlekken(team);
  const komt = [];
  const geweest = [];
  const bundel = (soort) => { const m = new Map(); return { zet: (dag, x) => { if (!m.has(dag)) m.set(dag, []); m.get(dag).push(x); }, uit: (maak) => { for (const [dag, l] of m) komt.push({ dag, ...maak(l), soort }); } }; };
  const herinner = bundel('stil');
  const weer = bundel('stil');
  const weg = bundel('stil');
  const namen = (l) => l.slice(0, 3).join(', ') + (l.length > 3 ? ` en nog ${l.length - 3}` : '');

  for (const p of plekken) {
    const a = p.afspraak;
    const wat = (dag, tekst) => [a.datum === dag ? a.tijd : '', a.datum === dag ? a.aanleiding : '', tekst].filter(Boolean).join(' · ') || plekSub(p);
    for (const o of p.optredens) {
      const x = { dag: o.datum, naam: p.naam, regel: wat(o.datum, o.tekst), plek: p, key: p.id };
      if (o.datum >= nu) komt.push({ ...x, pil: ['Geboekt', 'gr'] }); else geweest.push({ ...x, pil: ['Gespeeld', 'gy'] });
    }
    for (const o of p.opties) komt.push({ dag: o.datum, naam: p.naam, regel: wat(o.datum, o.tekst), plek: p, key: p.id, pil: ['Optie', 'te'] });
    if (isDag(a.datum) && a.datum >= nu && ['gesprek', 'geboekt', 'wacht', 'stil'].includes(p.groep) && ![...p.optredens, ...p.opties].some((o) => o.datum === a.datum)) {
      komt.push({ dag: a.datum, naam: p.naam, regel: wat(a.datum, 'deze dag noemden ze'), plek: p, key: p.id, pil: ['Gevraagd', 'pa'] });
    }
    const volgende = p.r.volgende_datum;
    if (isDag(volgende) && volgende >= nu) {
      if (p.groep === 'wacht' && p.status === 'benaderd') herinner.zet(volgende, p.naam);
      if (p.groep === 'nuniet') weer.zet(volgende, p.naam);
    }
  }
  for (const b of openItems(team).vragen) if (isDag(b.deadline) && b.deadline >= nu) komt.push({ dag: b.deadline, naam: b.titel, regel: 'Tot en met deze dag kun je kiezen', bericht: b, key: `b-${b.id}`, pil: ['Deadline', 'ro'] });
  for (const c of team.concepten) {
    const dag = nogNietVersturen(c);
    if (dag && conceptStatus(team, c).status === CONCEPT_KLAAR) weg.zet(dag, plekken.find((p) => p.id === c.contact)?.naam || c.organisatie || c.aan);
  }
  herinner.uit((l) => ({ naam: l.length === 1 ? 'Tijd voor een herinnering' : `Tijd voor ${getalWoord(l.length)} herinneringen`, regel: namen(l), pil: ['Groovy', 'gy'] }));
  weer.uit((l) => ({ naam: `${hoofd(plekkenTekst(l.length))} ${l.length === 1 ? 'mag' : 'mogen'} weer benaderd worden`, regel: namen(l), pil: ['Groovy', 'gy'] }));
  weg.uit((l) => ({ naam: `${hoofd(getalWoord(l.length))} ${l.length === 1 ? 'bericht mag' : 'berichten mogen'} de deur uit`, regel: namen(l), pil: ['Versturen', 'bl'] }));

  const opDag = (a, b) => a.dag.localeCompare(b.dag) || a.naam.localeCompare(b.naam, 'nl');
  const maanden = [];
  for (const x of komt.sort(opDag)) {
    const m = x.dag.slice(0, 7);
    if (maanden[maanden.length - 1]?.m !== m) maanden.push({ m, l: hoofd(new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`))), items: [] });
    maanden[maanden.length - 1].items.push(x);
  }
  return { maanden, geweest: geweest.sort((a, b) => opDag(b, a)), dagen: komt.filter((x) => x.plek).length };
}
