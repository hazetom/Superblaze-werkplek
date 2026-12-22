// Alles over één plek op één pagina: hoe ver we zijn, wat ze schreven, wat Groovy klaarzette, de afspraak, wat er gebeurde
// en het gesprek met Groovy over deze plek. De app verstuurt nooit iets, en schrijft alleen in het postvak.

import { useState, useRef } from '../vendor/hooks.js';
import { html, Md, PaginaKnop, Antwoord, AntwoordForm, Bijlagen, leesStatus } from './onderdelen.js';
import { Avatar } from './avatars.js';
import { kopieer, wanneer } from './util.js';
import { antwoordOp, ingetrokkenDoor, snelleLijn, CONCEPT_KLAAR } from './model.js';
import { vandaagIso, dagTekst, isDag } from './plek-stand.js';
import { TODO_KOP } from './kaart-data.js';
import { TierPil, OverPlek, Notitie, Gebeurd, geschiedenis } from './kaart.js';
import { ConceptTaak, plekSchrijver } from './plek-taak.js';
import { gmailLink } from './concepten.js';
import { scoutVan, weekNr } from './scout-data.js';
import { STAPPEN, stapVan, pilVan, plekSub, leesVoorstel, gesprekVan, dagKort, overDagen, dagenTot, getalWoord, hoofd } from './vandaag-data.js';

export function Pil({ pil }) {
  return html`<span class=${`kt-p kt-${pil[1]}`}>${pil[0]}</span>`;
}

// In welk kanaal een vraag bij een plek terechtkomt. Tom ziet dat niet, Groovy wel.
const vraagKanaal = (team) => ['aanvragen', 'vragen'].find((k) => (team.cfg.kanalen || []).includes(k)) || (team.cfg.kanalen || ['updates'])[0];

export function Dossier({ p, team, ctx }) {
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState(null);
  const [form, setForm] = useState(null); // anders, kanniet
  const [tekst, setTekst] = useState('');
  const [gekopieerd, setGekopieerd] = useState(false);
  const schrijfPlek = plekSchrijver(team, ctx);
  const naam = team.cfg.naam;
  const nu = vandaagIso();
  const stap = stapVan(p, nu);
  const zet = p.aanZet;
  const b = zet?.bericht || null;
  const v = b ? leesVoorstel(b) : null;
  const gesprek = gesprekVan(team, p.id).filter((x) => x.id !== b?.id);
  const laatst = gesprek[gesprek.length - 1];
  const schrijft = Boolean(b && laatst?.van === 'tom' && String(laatst.datum) > String(b.datum));
  const scout = scoutVan(team, p.id);
  const open = p.concepten.filter(({ s }) => s.status === CONCEPT_KLAAR).map(({ c }) => c);
  const concepten = p.slot ? [] : open;
  const komt = p.optredens.find((o) => o.datum >= nu) || null;

  const doe = async (fn, klaar) => {
    setBezig(true);
    try { await fn(); if (klaar) setMelding(klaar); return true; } catch (e) { return false; /* de app toont de fout al */ } finally { setBezig(false); }
  };
  const vraag = (t) => ctx.schrijfPostvak(team.id, { soort: 'bericht', kanaal: vraagKanaal(team), contact: p.id, tekst: t }, `Tom aan ${naam} over ${p.naam}`);
  const geantwoord = () => doe(() => (zet.open && b
    ? ctx.schrijfPostvak(team.id, { soort: 'antwoord', op: b.id, tekst: 'Ik heb geantwoord.' }, `Tom: geantwoord (${p.naam})`)
    : schrijfPlek(p, 'stand', 'in gesprek', { aan_zet: 'zij', tekst: 'Tom heeft geantwoord' })), 'Mooi. Nu zijn zij aan zet.');
  const openForm = (welke, begin) => { setForm(form === welke ? null : welke); setTekst(begin); };
  const stuurForm = async () => {
    const t = form === 'anders' ? `Maak een ander voorstel voor deze mail: ${tekst.trim()}` : tekst.trim();
    if (await doe(() => vraag(t), `${naam} schrijft een nieuw voorstel. Het komt hier te staan.`)) { setForm(null); setTekst(''); }
  };
  const kopie = async (t) => {
    if (!await kopieer(t)) { ctx.toon('Kopiëren lukte niet. Selecteer de tekst zelf.', 'fout'); return; }
    setGekopieerd(true);
    setTimeout(() => setGekopieerd(false), 1800);
  };

  // De check die Tom zelf al deed, bijvoorbeeld aan de telefoon. Het concept gaat dan niet meer weg.
  const geregeld = (c) => doe(async () => {
    await schrijfPlek(p, 'afspraak', '', { velden: { geregeld: c?.optreden || komt.datum } });
    if (c) await ctx.schrijfPostvak(team.id, { soort: 'concept-status', op: c.pad, status: 'niet versturen', tekst: 'Is al geregeld.' }, `Tom: is al geregeld (${p.naam})`);
  }, `Genoteerd. ${naam} stuurt hier niets meer voor.${c?.gmail_concept ? ' Het mailtje staat nog in Gmail: gooi het daar weg.' : ''}`);
  const check = concepten.find((c) => c.soort === 'check');
  const wachtOpCheck = komt && !check && dagenTot(komt.datum, nu) <= 7 && p.afspraak.geregeld !== komt.datum && !p.concepten.some(({ c }) => c.soort === 'check' && c.optreden === komt.datum);

  const toonAfspraak = zet || ['gesprek', 'geboekt'].includes(p.groep) || p.opties.length || p.optredens.length || Object.keys(p.afspraak).length > 0;

  return html`<div class="kt-dossier" data-plek=${p.id}>
    <div class="kt-kop"><h2>${p.naam}</h2><${Pil} pil=${pilVan(p)} /></div>
    <div class="sub">${plekSub(p)}${komt ? `. ${hoofd(overDagen(komt.datum, nu))} spelen jullie hier` : ''}${p.wordtVerwerkt ? html` <span class="kr-wacht">wordt verwerkt</span>` : null}</div>
    ${stap >= 0 ? html`<ol class="kt-stap" aria-label="Hoe ver we zijn">${STAPPEN.map((l, i) => html`<li class=${i === stap ? 'ja' : ''} aria-current=${i === stap ? 'step' : undefined}>${l}</li>`)}</ol>` : null}
    ${melding ? html`<div class="kr-klaar" role="status">${melding}</div>` : null}

    ${zet ? html`<section>
      ${v?.zij ? html`<h3>Zij schreven</h3><div class="kt-mail">${v.zij}</div>` : null}
      ${b ? html`
        ${v.voorstel ? html`<h3>${naam} zette klaar</h3><div class="kt-mail wij"><${Md} tekst=${v.voorstel} /></div>` : null}
        ${v.rest ? html`${v.voorstel || v.zij ? null : html`<h3>${naam} zegt</h3>`}<div class=${v.voorstel || v.zij ? 'kt-noot' : 'kt-mail wij'}><${Md} tekst=${v.rest} /></div>` : null}
        ${v.voorstel ? html`<div class="sub">${/\[[^\]]+\]/.test(v.voorstel) ? 'Wat tussen haken staat, vul jij in. ' : ''}${v.inGmail ? `Verstuur je het in Gmail, dan ziet ${naam} dat vanzelf.` : 'Dit voorstel staat niet in Gmail. Kopieer de tekst.'}</div>` : null}`
        : html`<div class="kt-mail">Ze reageerden. Antwoord ze zelf, vanuit je mail of met een telefoontje.</div>`}
      ${schrijft ? html`<div class="kt-schrijft">${ctx.wacht?.[team.id] ? `${naam} leest je bericht nu.` : `${naam} heeft je laatste bericht hieronder. Zijn antwoord komt bij het gesprek.`}</div>` : null}
      <div class="knoppen">
        ${v?.gmail ? html`<a class="knop p" href=${v.gmail} target="_blank" rel="noopener noreferrer">Open in Gmail</a>` : null}
        ${v?.voorstel && !v.inGmail ? html`<button type="button" class="knop" onClick=${() => kopie(v.voorstel)}>${gekopieerd ? 'Gekopieerd' : 'Kopieer tekst'}</button>`
          : !v?.gmail && p.email ? html`<button type="button" class="knop" onClick=${() => kopie(p.email)}>${gekopieerd ? 'Gekopieerd' : 'Kopieer mailadres'}</button>` : null}
        ${b ? html`<button type="button" class="knop" aria-expanded=${form === 'anders'} onClick=${() => openForm('anders', '')}>Anders schrijven</button>
          <button type="button" class="knop" aria-expanded=${form === 'kanniet'} onClick=${() => openForm('kanniet', 'We kunnen dan niet. Schrijf een vriendelijk antwoord dat we die dag niet kunnen, en vraag of een andere dag ook past.')}>Kunnen we niet</button>` : null}
        <button type="button" class=${v?.gmail ? 'knop' : 'knop p'} disabled=${bezig} onClick=${geantwoord}>Ik heb geantwoord</button>
      </div>
      ${form ? html`<div class="kt-form">
        <label class="form-label" for="kt-anders">${form === 'anders' ? 'Wat moet er anders?' : `Dit vraag je aan ${naam}`}</label>
        <textarea id="kt-anders" rows="3" value=${tekst} placeholder=${form === 'anders' ? 'Bijvoorbeeld: korter, en vraag of ze een trio of een duo willen' : ''} onInput=${(e) => setTekst(e.target.value)}></textarea>
        <div class="knoppen"><button type="button" class="knop p" disabled=${bezig || !tekst.trim()} onClick=${stuurForm}>${bezig ? 'Bezig...' : `Vraag het ${naam}`}</button>
          <button type="button" class="knop" onClick=${() => setForm(null)}>Annuleer</button></div>
      </div>` : null}
    </section>` : null}

    ${concepten.map((c) => html`<section key=${c.pad}>
      <h3>${{ check: 'De laatste check', bedankje: 'Een bedankje', herinnering: `${naam} zette een herinnering klaar` }[c.soort] || `${naam} zette klaar`}</h3>
      <div class="kt-taak"><${ConceptTaak} team=${team} ctx=${ctx} c=${c} plekNaam=${p.naam} email=${p.email} opMelding=${setMelding} gmailEerst=${true} /></div>
      ${c.soort === 'check' ? html`<div class="knoppen"><button type="button" class="knop" disabled=${bezig} onClick=${() => geregeld(c)}>Is al geregeld</button></div>
        <div class="sub kt-onder">Na afloop zet ${naam} een bedankje klaar, met de vraag of ze jullie nog eens willen.</div>` : null}
    </section>`)}

    ${wachtOpCheck ? html`<section><h3>De laatste check</h3>
      <div class="kt-mail wij">Er staat nog geen mailtje klaar. Vraag zelf vanaf hoe laat jullie kunnen opbouwen en of er stroom is, of vraag ${naam} hieronder om een mailtje.</div>
      <div class="knoppen"><button type="button" class="knop p" disabled=${bezig} onClick=${() => geregeld(null)}>Is al geregeld</button></div>
    </section>` : null}

    ${toonAfspraak ? html`<${Afspraak} p=${p} nu=${nu} doe=${doe} bezig=${bezig} schrijfPlek=${schrijfPlek} />` : null}

    <section><h3>Wat er gebeurde</h3>
      ${p.gebeurd.length ? html`<dl class="kt-dl">${p.gebeurd.map((x) => html`<dt>${x.d}</dt><dd>${x.t}</dd>`)}</dl>` : html`<div class="sub">Nog geen contact gehad.</div>`}
      <${Hierna} p=${p} naam=${naam} nu=${nu} />
    </section>

    <${Gesprek} p=${p} team=${team} ctx=${ctx} gesprek=${gesprek} vraag=${vraag} naam=${naam} />

    <section class="kt-gebeurd"><${Gebeurd} p=${p} team=${team} bezig=${bezig} doe=${doe} schrijfPlek=${schrijfPlek} />
      <${PlakReactie} p=${p} team=${team} ctx=${ctx} doe=${doe} bezig=${bezig} naam=${naam} /></section>

    <details class="kt-meer"><summary>Contact en achtergrond</summary>
      <div class="kr-rijpillen"><${TierPil} tier=${p.tier} lang=${true} /></div>
      <div class="kt-links">
        ${p.r.kennismakingslink ? html`<${PaginaKnop} link=${p.r.kennismakingslink} klein=${true} />` : null}
        ${p.lat != null ? html`<a class="knop klein" href=${`#/t/${team.id}/tab/kaart/${encodeURIComponent(p.id)}`}>Toon op de kaart</a>` : null}
        ${scout ? html`<a class="knop klein" href=${scout.href}>Scoutrapport week ${weekNr(scout.week)}</a>` : null}
      </div>
      <${OverPlek} p=${p} ctx=${ctx} />
      <div class="kr-sectie"><div class="kr-bloknaam">Alles op een rij</div>
        <ul class="kr-hist">${geschiedenis(team, p).map((h) => html`<li><span class="kr-histdatum">${h.d}</span><span>${h.t}${h.wacht ? html` <span class="kr-wacht">wacht op ${naam}</span>` : null}</span></li>`)}</ul></div>
      <${Notitie} p=${p} bezig=${bezig} doe=${doe} schrijfPlek=${schrijfPlek} />
    </details>
  </div>`;
}

function Hierna({ p, naam, nu }) {
  const d = p.r.volgende_datum;
  const t = p.aanZet || p.concept ? ''
    : p.groep === 'wacht' && p.status === 'benaderd' && isDag(d) && d >= nu ? `Komt er geen antwoord, dan zet ${naam} rond ${dagTekst(d)} een herinnering klaar.`
    : p.groep === 'nuniet' && isDag(d) ? (d > nu ? `${naam} probeert het weer vanaf ${dagTekst(d)}.` : `${naam} mag het weer proberen.`)
    : p.groep === 'gesprek' ? 'Zij zijn aan zet.' : '';
  return t ? html`<div class="sub kt-onder">${t}</div>` : null;
}

// ---------- de afspraak ----------

const VELDEN = [
  ['aanleiding', 'Aanleiding', 'Bijvoorbeeld: zomerborrel'], ['datum', 'Datum', ''], ['tijd', 'Tijd', '17.00 tot 19.30'],
  ['bezetting', 'Bezetting', 'Duo of trio'], ['prijs', 'Prijs', 'Alleen jij vult dit in'], ['open', 'Nog open', 'Opbouwtijd, stroom'],
];

function Afspraak({ p, nu, doe, bezig, schrijfPlek }) {
  const a = p.afspraak;
  const [op, setOp] = useState(false);
  const [w, setW] = useState({});
  const komt = p.optredens.find((o) => o.datum >= nu) || null;
  const vast = komt || p.opties[0] || null;
  // Een dag uit een oude afspraak telt niet meer als er intussen een andere dag vaststaat.
  const dag = vast && !(isDag(a.datum) && a.datum === vast.datum) && (!isDag(a.datum) || a.datum < nu) ? vast.datum : a.datum || p.optredens[p.optredens.length - 1]?.datum || '';
  const stand = komt ? `Geboekt voor ${dagKort(komt.datum, nu)}` : p.opties.length ? `Optie op ${p.opties.map((o) => dagKort(o.datum, nu)).join(' en ')}` : p.optredens.length ? 'Gespeeld' : 'Nog niets vast';
  const rijen = [
    ['Aanleiding', a.aanleiding || (vast?.tekst || '')],
    ['Datum', [dagKort(dag, nu), a.tijd].filter(Boolean).join(', ') || html`<span class="kt-leeg">Nog open</span>`],
    ['Bezetting', a.bezetting || html`<span class="kt-leeg">Nog kiezen: duo of trio</span>`],
    ['Prijs', a.prijs || html`<span class="kt-leeg">Vul jij in</span>`],
    ['Afspraak', stand],
    ['Nog open', a.open || ''],
  ].filter(([, t]) => t);
  const bewerk = () => { setW(Object.fromEntries(VELDEN.map(([k]) => [k, a[k] || '']))); setOp(true); };
  const velden = Object.fromEntries(Object.entries(w).filter(([k, t]) => t.trim() !== (a[k] || '')).map(([k, t]) => [k, t.trim()]));
  const bewaar = async () => { if (await doe(() => schrijfPlek(p, 'afspraak', '', { velden }), 'De afspraak is bijgewerkt.')) setOp(false); };

  return html`<section><div class="kt-kop"><h3>De afspraak</h3>${op ? null : html`<button type="button" class="link" onClick=${bewerk}>Aanpassen</button>`}</div>
    ${op ? html`<div class="kt-form kt-velden">
      ${VELDEN.map(([k, l, hint]) => html`<label key=${k}><span class="form-label">${l}</span>
        <input type=${k === 'datum' ? 'date' : 'text'} name=${k} maxlength="300" placeholder=${hint} value=${w[k]} onInput=${(e) => setW({ ...w, [k]: e.target.value })} /></label>`)}
      <div class="sub">Staat de dag vast? Kies dan hieronder ook Optie of Geboekt.</div>
      <div class="knoppen"><button type="button" class="knop p" disabled=${bezig || !Object.keys(velden).length} onClick=${bewaar}>${bezig ? 'Bezig...' : 'Bewaar'}</button>
        <button type="button" class="knop" onClick=${() => setOp(false)}>Annuleer</button></div>
    </div>` : html`<dl class="kt-dl">${rijen.map(([l, t]) => html`<dt>${l}</dt><dd>${t}</dd>`)}</dl>`}
  </section>`;
}

// ---------- het gesprek over deze plek ----------

function Gesprek({ p, team, ctx, gesprek, vraag, naam }) {
  const [tekst, setTekst] = useState('');
  const [bezig, setBezig] = useState(false);
  const vak = useRef(null);
  const snel = snelleLijn(ctx.model, team.id);
  const kan = tekst.trim() && !bezig;
  const stuur = async () => {
    if (!kan) return;
    setBezig(true);
    try { await vraag(tekst.trim()); setTekst(''); if (vak.current) vak.current.style.height = ''; } catch (e) { /* de melding staat al op het scherm */ } finally { setBezig(false); }
  };
  const wacht = ctx.wacht?.[team.id];
  return html`<section class="kt-gesprek"><h3>Vraag ${naam} iets over deze plek</h3>
    ${gesprek.length ? html`<ol>${gesprek.map((x) => html`<li key=${x.id} class=${x.van}>
      <div class="kt-wie">${x.van === 'tom' ? 'Jij' : naam}, ${wanneer(x.datum)}</div>
      ${x.titel ? html`<b>${x.titel}</b>` : null}<${Md} tekst=${x.tekst || ''} />
      ${x.van === 'tom' && !leesStatus(team, x, ctx).klaar ? html`<div class="leesstatus">${leesStatus(team, x, ctx).tekst}</div>` : null}</li>`)}</ol>` : null}
    ${wacht && gesprek.some((x) => x.id === wacht.id) ? html`<div class="leest" role="status"><${Avatar} team=${team.id} size=${24} /><span>${naam} leest het</span><span class="puntjes" aria-hidden="true"><i></i><i></i><i></i></span></div>` : null}
    <div class="kt-vraag"><textarea ref=${vak} rows="2" aria-label=${`Vraag ${naam} iets over ${p.naam}`} placeholder="Typ hier. Het gesprek blijft bij deze plek staan." value=${tekst}
        onInput=${(e) => { setTekst(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(e.target.scrollHeight + 2, 200)}px`; }}
        onKeyDown=${(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) stuur(); }}></textarea>
      <button type="button" class="knop p" disabled=${!kan} onClick=${stuur}>${bezig ? '…' : 'Stuur'}</button></div>
    ${snel.aan ? null : html`<div class="sub kt-onder">${naam} leest dit bij zijn volgende ronde.</div>`}
  </section>`;
}

// Een antwoord dat niet in de Gmail van Groovy binnenkwam, zoals via een DM of aan de telefoon.
function PlakReactie({ p, team, ctx, doe, bezig, naam }) {
  const [tekst, setTekst] = useState(null);
  const verstuurd = p.concepten.find(({ s }) => ['verstuurd', 'aangepast verstuurd'].includes(s.status));
  if (!verstuurd || !['wacht', 'stil', 'gesprek'].includes(p.groep)) return null;
  const stuur = async () => {
    if (await doe(() => ctx.schrijfPostvak(team.id, { soort: 'reactie', op: verstuurd.c.pad, kanaal: vraagKanaal(team), contact: p.id, tekst: tekst.trim() }, `Tom: reactie van ${p.naam}`), `Doorgegeven. ${naam} maakt een voorstel voor je antwoord.`)) setTekst(null);
  };
  if (tekst === null) return html`<button type="button" class="link" onClick=${() => setTekst('')}>Kwam hun antwoord ergens anders binnen? Plak het hier</button>`;
  return html`<div class="kt-form"><label class="form-label" for="kt-plak">Plak het antwoord dat je kreeg</label>
    <textarea id="kt-plak" rows="4" value=${tekst} onInput=${(e) => setTekst(e.target.value)}></textarea>
    <div class="knoppen"><button type="button" class="knop p" disabled=${bezig || !tekst.trim()} onClick=${stuur}>Doorgeven</button><button type="button" class="knop" onClick=${() => setTekst(null)}>Annuleer</button></div></div>`;
}

// ---------- een stapel mails, een los concept en een besluit ----------

export function Stapel({ x, team, ctx }) {
  const [op, setOp] = useState(false);
  const [melding, setMelding] = useState(null);
  const naam = team.cfg.naam;
  const n = x.concepten.length;
  const account = x.concepten.find((c) => gmailLink(c));
  const gmail = account ? gmailLink({ gmail_account: account.gmail_account }) : null;
  const alles = x.inGmail === n;
  return html`<div class="kt-dossier">
    <div class="kt-kop"><h2>${x.naam}</h2><${Pil} pil=${x.pil} /></div>
    <div class="sub">${x.regel}</div>
    ${melding ? html`<div class="kr-klaar" role="status">${melding}</div>` : null}
    <h3>${naam} zegt</h3>
    <div class="kt-mail wij">${alles ? `Alle ${getalWoord(n)} staan als concept in Gmail. Verstuur je ze, dan zie ik dat vanzelf. Je hoeft niets af te vinken.`
      : x.inGmail ? `${hoofd(getalWoord(x.inGmail))} van de ${getalWoord(n)} staan als concept in Gmail. Wat je daar verstuurt, zie ik vanzelf. De rest staat alleen hier.`
      : 'Deze staan niet in Gmail. Kopieer de tekst, en druk na het versturen op de knop.'}</div>
    <div class="knoppen">
      ${gmail ? html`<a class="knop p" href=${gmail} target="_blank" rel="noopener noreferrer">Open Gmail</a>` : null}
      <button type="button" class=${gmail ? 'knop' : 'knop p'} aria-expanded=${op} onClick=${() => setOp(!op)}>${op ? 'Verberg ze' : 'Bekijk ze hier'}</button>
    </div>
    ${op ? html`<div class="kt-stapel">${x.concepten.map((c) => html`<details key=${c.pad}><summary><b>${c.organisatie || c.aan}</b><span class="sub">${c.adres}</span></summary>
      <${ConceptTaak} team=${team} ctx=${ctx} c=${c} plekNaam=${c.organisatie || c.aan} opMelding=${setMelding} gmailEerst=${true} />
      ${c.contact ? html`<a class="link" href=${`#/t/${team.id}/tab/pijplijn/${encodeURIComponent(c.contact)}`}>Open het dossier ›</a>` : null}</details>`)}</div>` : null}
  </div>`;
}

export function LosConcept({ x, team, ctx }) {
  const [melding, setMelding] = useState(null);
  return html`<div class="kt-dossier"><div class="kt-kop"><h2>${x.naam}</h2><${Pil} pil=${x.pil} /></div><div class="sub">${x.regel}</div>
    ${melding ? html`<div class="kr-klaar" role="status">${melding}</div>` : null}
    <h3>${TODO_KOP[x.concept.soort] || TODO_KOP.concept}</h3>
    <div class="kt-taak"><${ConceptTaak} team=${team} ctx=${ctx} c=${x.concept} plekNaam=${x.naam} opMelding=${setMelding} gmailEerst=${true} /></div></div>`;
}

export function BerichtDetail({ b, pil, regel, team, ctx }) {
  const naam = team.cfg.naam;
  const antwoord = antwoordOp(team, b.id);
  const weg = !antwoord ? ingetrokkenDoor(team, b.id) : null;
  const v = leesVoorstel(b);
  return html`<div class="kt-dossier" data-bericht=${b.id}>
    <div class="kt-kop"><h2>${b.titel || 'Een vraag van Groovy'}</h2>${pil ? html`<${Pil} pil=${pil} />` : null}</div>
    <div class="sub">${isDag(b.deadline) ? regel : `Gevraagd ${wanneer(b.datum)}`}</div>
    <h3>${naam} zegt</h3>
    <div class="kt-mail wij"><${Md} tekst=${b.tekst || ''} /><${Bijlagen} lijst=${b.bijlagen} ctx=${ctx} /></div>
    ${b.als_je_niets_doet ? html`<div class="kt-noot"><b>Doe je niets:</b> ${b.als_je_niets_doet}</div>` : null}
    ${v.gmail ? html`<div class="knoppen"><a class="knop p" href=${v.gmail} target="_blank" rel="noopener noreferrer">Open in Gmail</a></div>` : null}
    ${antwoord ? html`<${Antwoord} team=${team} b=${b} a=${antwoord} ctx=${ctx} />`
      : weg ? html`<div class="ingetrokken">Niet meer nodig: ${naam} trok dit in, ${wanneer(weg.datum)}.</div>`
      : html`<h3>Jouw keuze</h3><${AntwoordForm} team=${team} b=${b} ctx=${ctx} />`}
  </div>`;
}
