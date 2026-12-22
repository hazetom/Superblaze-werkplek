// Hoe een plek ervoor staat: de lijst en het verloop uit de privérepo, met de klikken van Tom die nog
// verwerkt moeten worden er meteen in. De datarepo doet straks precies hetzelfde (scripts/plek-lib.mjs),
// dus wat je hier ziet, blijft staan als de klik verwerkt is. Hier staat geen enkele plek.

const DAG = /^\d{4}-\d{2}-\d{2}$/;
export const isDag = (x) => DAG.test(x || '') && !Number.isNaN(Date.parse(`${x}T12:00:00Z`)) && new Date(`${x}T12:00:00Z`).toISOString().slice(0, 10) === x;
export const vandaagIso = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(d);
const dagVol = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const dagTekst = (iso) => (isDag(iso) ? dagVol.format(new Date(`${iso}T12:00:00Z`)) : '');

export const SLOT = 'niet-meer-benaderen';
const KLAAR = 'klaar';
const VERSTUURD = ['verstuurd', 'aangepast verstuurd'];
// De klikken die puur administratie zijn. Een script zet ze binnen een paar minuten in de lijst, zonder AI.
export const ADMIN_ACTIES = ['stand', 'optreden', 'optreden-vervallen', 'optie', 'optie-vervallen', 'afspraak', 'favoriet', 'terugdraaien'];
// Wat er per plek is afgesproken (afspraken.json).
export const AFSPRAAK_VELDEN = ['aanleiding', 'datum', 'tijd', 'bezetting', 'prijs', 'open', 'geregeld'];

const klein = (x) => String(x || '').toLowerCase().trim();
const eenRegel = (x) => String(x || '').replace(/\s+/g, ' ').trim();
const dagVan = (p) => { const d = new Date(p.datum); return Number.isNaN(d.getTime()) ? vandaagIso() : vandaagIso(d); };

// De status van een concept: het bestand, of wat Tom erover zei en het team nog niet verwerkte.
// Is het verwerkt, dan telt wat er nu in het bestand staat. Zo wint een oude klik nooit van een later besluit.
function basisStatus(team, concept) {
  const lijst = (team.postvak || []).filter((p) => p.soort === 'concept-status' && p.op === concept.pad);
  const laatste = lijst[lijst.length - 1];
  if (!laatste || ['beantwoord', 'afgerond'].includes(concept.status)) return { status: concept.status, door: 'team' };
  if (team.verwerkt?.[laatste.id] && concept.status !== laatste.status) return { status: concept.status, door: 'team' };
  return { status: laatste.status, door: 'tom', datum: laatste.datum, tekst: laatste.tekst, entry: laatste };
}

export function conceptStatus(team, concept) {
  const s = basisStatus(team, concept);
  const anders = standVan(team).concept.get(concept.pad);
  if (!anders) return s;
  if (anders.status === KLAAR) return s.status === 'niet versturen' ? { status: KLAAR, door: 'team' } : s;
  return s.status === KLAAR ? anders : s;
}

// De dag van de herinnering, zoals herinneringOp in scripts/plek-lib.mjs: na tien dagen, en rond de jaarwisseling op 7 januari.
export function herinneringOp(dag) {
  const d = new Date(Date.parse(`${dag}T12:00:00Z`) + 10 * 86400000).toISOString().slice(0, 10);
  const [j, md] = [Number(d.slice(0, 4)), d.slice(5)];
  if (md >= '12-24') return `${j + 1}-01-07`;
  return md <= '01-03' ? `${j}-01-07` : d;
}

// De actieve optredens in een lijst gebeurtenissen: ingevoerd en niet vervallen, oudste eerst.
export function optredensUit(gebeurtenissen) {
  const lijst = gebeurtenissen.filter((v) => v.soort === 'optreden');
  for (const x of gebeurtenissen.filter((v) => v.soort === 'optreden-vervallen')) {
    const i = lijst.findIndex((o) => o.datum === x.datum);
    if (i >= 0) lijst.splice(i, 1);
  }
  return lijst.slice().sort((a, b) => a.datum.localeCompare(b.datum));
}

// De opties van een plek, oudste dag eerst: een dag die vastgehouden wordt maar nog niet geboekt is. Een optreden op die dag,
// een vervallen optie en elk nee maken er een eind aan. Zelfde regels als optiesVan in scripts/plek-lib.mjs.
export function optiesUit(gebeurtenissen) {
  let lijst = [];
  for (const v of gebeurtenissen) {
    if (['optie', 'optie-vervallen', 'optreden'].includes(v.soort)) lijst = lijst.filter((o) => o.datum !== v.datum);
    else if (['nu-niet', 'niet-meer', 'past-niet'].includes(v.soort)) lijst = [];
    if (v.soort === 'optie') lijst.push(v);
  }
  return lijst.sort((a, b) => a.datum.localeCompare(b.datum));
}

// Moet Tom hier nog antwoorden?
const tomAanZet = (r) => (klein(r.status) === 'gereageerd' ? !/^wacht op hen/i.test(r.volgende_stap || '') : /^tom is aan zet/i.test(r.volgende_stap || ''));

const cache = new WeakMap();

// Geeft per team: rijen (id -> rij zoals hij nu is), verloop (id -> gebeurtenissen), concept (pad -> status door een klik)
// en wacht (de id's met een klik die nog verwerkt moet worden).
export function standVan(team) {
  let s = cache.get(team);
  if (!s) { s = bereken(team); cache.set(team, s); }
  return s;
}

function bereken(team) {
  const verwerkt = team.verwerkt || {};
  const rijen = new Map();
  for (const r of team.contacten || []) if (r.id) rijen.set(r.id, r);
  const uit = { rijen, verloop: new Map(), concept: new Map(), wacht: new Set(), afspraken: new Map(Object.entries(team.afspraken || {})) };
  if (!team.verloop) return uit;

  const teruggedraaid = new Set(team.verloop.filter((v) => v.soort === 'teruggedraaid').map((v) => v.tekst));
  const van = (id) => { if (!uit.verloop.has(id)) uit.verloop.set(id, []); return uit.verloop.get(id); };
  for (const v of team.verloop) if (v.soort !== 'teruggedraaid' && !(v.bron && teruggedraaid.has(v.bron))) van(v.contact).push(v);

  const open = (team.postvak || []).filter((p) => !verwerkt[p.id]);
  const openIds = new Set(open.map((p) => p.id));
  const openTerug = new Set(open.filter((p) => p.soort === 'plek' && p.actie === 'terugdraaien').map((p) => p.waarde));

  const zet = (id, op) => rijen.set(id, { ...rijen.get(id), ...op });
  const sluit = (id, welke, klik) => {
    for (const c of team.concepten || []) {
      if (c.contact !== id || !welke(c) || basisStatus(team, c).status !== KLAAR) continue;
      uit.concept.set(c.pad, { status: 'niet versturen', door: 'tom', datum: klik.datum, entry: klik });
    }
  };
  const alles = () => true;
  const herinnering = (c) => c.soort === 'herinnering';

  // Eén gebeurtenis, op dezelfde manier als de datarepo hem straks in de lijst zet.
  const gebeurt = (klik, g) => {
    const id = klik.contact;
    const r = rijen.get(id);
    const nl = dagTekst(g.datum);
    const boekingen = optredensUit(van(id));
    const op = {};
    switch (g.soort) {
      case 'antwoord':
        op.status = boekingen.length || r.status === 'raak' ? 'raak' : 'in gesprek';
        op.volgende_stap = klik.aan_zet === 'zij' ? `Wacht op hen (${nl})` : `Tom is aan zet: antwoorden (${nl})`;
        op.volgende_datum = '';
        op.laatste_contact = g.datum;
        sluit(id, herinnering, klik);
        break;
      case 'nu-niet':
        if (!isDag(klik.vanaf)) return;
        Object.assign(op, { status: 'nu-niet', volgende_datum: klik.vanaf, volgende_stap: `Opnieuw voorstellen vanaf ${dagTekst(klik.vanaf)}`, laatste_contact: g.datum });
        sluit(id, alles, klik);
        break;
      case 'niet-meer':
        Object.assign(op, { status: SLOT, volgende_datum: '', volgende_stap: `Niet meer mailen: ze vroegen erom (${nl})`, tier: 'C', laatste_contact: g.datum });
        sluit(id, alles, klik);
        break;
      case 'past-niet':
        Object.assign(op, { status: 'afgewezen', volgende_datum: '', volgende_stap: `Past niet bij ons: besluit van Tom (${nl})` });
        sluit(id, alles, klik);
        break;
      case 'optreden': {
        // Een optreden dat al geweest is, verdringt een later optreden niet.
        const laatste = [...boekingen.map((o) => o.datum), g.datum].sort().pop();
        Object.assign(op, { status: 'raak', volgende_datum: laatste, volgende_stap: `Optreden op ${dagTekst(laatste)}`, laatste_contact: dagVan(klik) });
        sluit(id, herinnering, klik);
        break;
      }
      case 'optreden-vervallen': {
        const rest = boekingen.filter((o) => o.datum !== g.datum).map((o) => o.datum);
        const laatste = rest[rest.length - 1] || '';
        Object.assign(op, { status: laatste ? 'raak' : 'in gesprek', volgende_datum: laatste, volgende_stap: laatste ? `Optreden op ${dagTekst(laatste)}` : `Optreden van ${nl} vervallen. Wacht op hen` });
        break;
      }
      case 'optie':
      case 'optie-vervallen': {
        const nu = optiesUit(van(id));
        if (g.soort === 'optie' && boekingen.some((o) => o.datum === g.datum)) return;
        if (g.soort === 'optie-vervallen' && !nu.some((o) => o.datum === g.datum)) return;
        const rest = nu.map((o) => o.datum).filter((d) => d !== g.datum).concat(g.soort === 'optie' ? g.datum : []).sort();
        if (g.soort === 'optie') { op.laatste_contact = dagVan(klik); sluit(id, herinnering, klik); }
        // Een geboekte plek blijft geboekt. Moet Tom nog antwoorden, dan blijft dat staan.
        if (boekingen.length || r.status === 'raak') break;
        op.volgende_datum = '';
        if (tomAanZet(r)) break;
        op.status = 'in gesprek';
        op.volgende_stap = rest.length ? `Wacht op hen: optie op ${dagTekst(rest[0])}` : `Wacht op hen: de optie van ${nl} is vervallen`;
        break;
      }
      default:
    }
    zet(id, op);
    van(id).push({ contact: id, datum: g.datum, soort: g.soort, tekst: eenRegel(klik.tekst), bron: klik.id, wacht: true });
  };

  const terug = (klik) => {
    const t = team.terug?.[klik.waarde];
    if (!t || (t.soort === 'niet-meer' && !klik.van_slot)) return;
    const r = rijen.get(t.contact);
    if (!r) return;
    const op = {};
    for (const [k, v] of Object.entries(t.voor || {})) if (r[k] === t.na?.[k]) op[k] = v;
    zet(t.contact, op);
    uit.verloop.set(t.contact, van(t.contact).filter((v) => v.bron !== klik.waarde));
    for (const f of Object.keys(t.concepten || {})) uit.concept.set(`teams/${team.id}/te-versturen/${f}`, { status: KLAAR });
    uit.wacht.add(t.contact);
  };

  // Wat Tom invulde bij De afspraak. Een lege waarde maakt het veld leeg.
  const spraakAf = (klik) => {
    const paren = Object.entries(klik.velden || {}).map(([k, v]) => [k, eenRegel(v)]);
    if (!paren.length || paren.some(([k, v]) => !AFSPRAAK_VELDEN.includes(k) || v.length > 300 || (['datum', 'geregeld'].includes(k) && v && !isDag(v)))) return;
    const a = { ...(uit.afspraken.get(klik.contact) || {}) };
    const vanTom = new Set(a.van_tom || []);
    for (const [k, v] of paren) {
      if (v) { a[k] = v; vanTom.add(k); } else { delete a[k]; vanTom.delete(k); }
    }
    delete a.van_tom;
    if (vanTom.size) a.van_tom = AFSPRAAK_VELDEN.filter((k) => vanTom.has(k));
    uit.afspraken.set(klik.contact, a);
  };

  const SOORT = { 'in gesprek': 'antwoord', 'nu-niet': 'nu-niet', [SLOT]: 'niet-meer', afgewezen: 'past-niet' };
  for (const p of open) {
    if (p.soort === 'plek' && ADMIN_ACTIES.includes(p.actie)) {
      // Een klik en zijn terugdraaien die allebei nog openstaan: er is niets gebeurd.
      if (openTerug.has(p.id)) continue;
      if (p.actie === 'terugdraaien') { if (!openIds.has(p.waarde)) terug(p); continue; }
      const r = rijen.get(p.contact);
      if (!r) continue;
      uit.wacht.add(p.contact);
      if (p.actie === 'afspraak') { spraakAf(p); continue; }
      if (p.actie === 'favoriet') { zet(p.contact, { favoriet: p.waarde === 'aan' ? 'ja' : '' }); continue; }
      if (klein(r.status) === SLOT && p.waarde !== SLOT && !p.van_slot) continue;
      if (p.actie === 'stand') {
        if (SOORT[p.waarde]) gebeurt(p, { soort: SOORT[p.waarde], datum: dagVan(p) });
        else zet(p.contact, { status: p.waarde });
      } else if (isDag(p.waarde)) gebeurt(p, { soort: p.actie, datum: p.waarde });
    } else if (p.soort === 'concept-status' && VERSTUURD.includes(p.status)) {
      // Tom drukte op "Ik heb hem verstuurd": vanaf dat moment is de plek benaderd.
      const c = (team.concepten || []).find((x) => x.pad === p.op);
      const r = c?.contact ? rijen.get(c.contact) : null;
      if (!r || c.status !== KLAAR || basisStatus(team, c).entry?.id !== p.id) continue;
      const dag = dagVan(p);
      const soort = herinnering(c) ? 'herinnerd' : 'gemaild';
      uit.wacht.add(c.contact);
      if (!van(c.contact).some((v) => v.soort === soort && v.datum === dag)) {
        van(c.contact).push({ contact: c.contact, datum: dag, soort, tekst: verstuurdTekst(c, soort), bron: p.id, wacht: true });
      }
      const s = klein(r.status);
      if (['gereageerd', 'in gesprek', 'raak', 'benaderd', 'herinnerd', 'afgewezen', SLOT].includes(s) && !(s === 'benaderd' && soort === 'herinnerd')) continue;
      zet(c.contact, { status: soort === 'herinnerd' ? 'herinnerd' : 'benaderd', laatste_contact: dag, volgende_datum: soort === 'herinnerd' ? '' : herinneringOp(dag), volgende_stap: soort === 'herinnerd' ? 'Laten rusten als er geen antwoord komt' : `Herinnering op ${dagTekst(herinneringOp(dag))} als er geen antwoord is` });
    }
  }
  return uit;
}

function verstuurdTekst(c, soort) {
  const kanaal = klein(c.kanaal || 'mail');
  if (kanaal === 'mail') return `${soort === 'herinnerd' ? 'Herinnering' : 'Gemaild'} naar ${c.adres || 'hun adres'}`;
  if (kanaal.startsWith('dm')) return soort === 'herinnerd' ? 'Herinnering via een DM' : 'Een DM gestuurd';
  return soort === 'herinnerd' ? 'Herinnering via hun formulier' : 'Via hun formulier gestuurd';
}

// De contactlijst zoals hij nu is, met de klikken van Tom erin.
export function contactenNu(team) {
  if (!team.verloop) return team.contacten || [];
  const { rijen } = standVan(team);
  return (team.contacten || []).map((r) => (r.id ? rijen.get(r.id) || r : r));
}

// Hoeveel optredens Tom invoerde: dat telt voor het doel van Groovy. Zonder verloop: null.
export function aantalOptredens(team) {
  if (!team.verloop) return null;
  let n = 0;
  for (const lijst of standVan(team).verloop.values()) n += optredensUit(lijst).length;
  return n;
}

// De laatste klik van Tom op deze plek die nog terug te draaien is, of null.
export function laatsteKlik(team, id) {
  const plek = (team.postvak || []).filter((p) => p.soort === 'plek');
  const terug = new Set(plek.filter((p) => p.actie === 'terugdraaien').map((p) => p.waarde));
  const lijst = plek.filter((p) => p.contact === id && ['stand', 'optreden', 'optreden-vervallen', 'optie', 'optie-vervallen'].includes(p.actie) && !terug.has(p.id));
  const k = lijst[lijst.length - 1];
  return k && (!team.verwerkt?.[k.id] || team.terug?.[k.id]) ? k : null;
}
