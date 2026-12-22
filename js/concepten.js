// #te-versturen: concepten die Tom zelf verstuurt.
// De app verstuurt nooit iets. Hij opent je mail of kopieert de tekst.

import { useState } from '../vendor/hooks.js';
import { html, Md, Leeg, PaginaKnop, VanafRegel } from './onderdelen.js';
import { conceptStatus, reactiesOp, houdtMailBij, CONCEPT_KLAAR } from './model.js';
import { wanneer, kopieerConcept, veiligeUrl, meervoud, platteTekst } from './util.js';

const KANAAL_LABEL = {
  mail: 'MAIL', contactformulier: 'CONTACTFORMULIER',
  'dm-instagram': 'DM · INSTAGRAM', 'dm-linkedin': 'DM · LINKEDIN', 'dm-facebook': 'DM · FACEBOOK', dm: 'DM',
};

// Wat het team vanzelf ziet en wat niet. Een mail die via Gmail gaat, ziet het script. Een formulier of DM nooit.
export function MailNoot({ team, ctx, c }) {
  if (!houdtMailBij(ctx.model, team.id)) return null;
  const naam = team.cfg.naam;
  if ((c.kanaal || 'mail').toLowerCase() === 'mail') return html`<p class="mail-noot">Verstuur je hem in Gmail? Dan ziet ${naam} dat vanzelf.</p>`;
  return html`<p class="mail-noot let-op">Dit gaat niet via Gmail, dus ${naam} ziet het niet. Druk na het versturen zelf op de knop.</p>`;
}

export function Concepten({ team, ctx }) {
  const [filter, setFilter] = useState('klaar');
  const alle = team.concepten.map((c) => ({ c, s: conceptStatus(team, c) }));
  const klaar = alle.filter((x) => x.s.status === CONCEPT_KLAAR);
  const verstuurd = alle.filter((x) => ['verstuurd', 'aangepast verstuurd', 'beantwoord'].includes(x.s.status));
  const lijst = filter === 'klaar' ? klaar : filter === 'verstuurd' ? verstuurd : alle;

  if (!alle.length) {
    return html`<${Leeg} titel="Nog geen concepten" tekst=${`${team.cfg.naam} zet hier concepten klaar. Jij verstuurt ze.`} />`;
  }

  return html`<div class="concepten">
    <div class="filters" role="group" aria-label="Filter">
      ${[['klaar', `Klaar (${klaar.length})`], ['verstuurd', `Verstuurd (${verstuurd.length})`], ['alles', `Alles (${alle.length})`]].map(([id, label]) => html`
        <button type="button" class=${'pil' + (filter === id ? ' aan' : '')} aria-pressed=${filter === id} onClick=${() => setFilter(id)}>${label}</button>`)}
    </div>
    ${lijst.length ? lijst.map(({ c, s }) => html`<${Concept} key=${c.pad} team=${team} c=${c} s=${s} ctx=${ctx} />`)
      : html`<p class="rustig">${filter === 'klaar' ? 'Niets meer te versturen.' : 'Nog niets.'}</p>`}
    ${filter === 'klaar' && klaar.length ? html`<p class="rustig">${meervoud(klaar.length, 'concept', 'concepten')}. ${houdtMailBij(ctx.model, team.id) ? `Wat je in Gmail verstuurt, ziet ${team.cfg.naam} vanzelf. Bij een formulier of DM druk je zelf op Verstuurd.` : `Markeer na het versturen wat je deed, dan weet ${team.cfg.naam} het bij de volgende run.`}</p>` : null}
  </div>`;
}

function Concept({ team, c, s, ctx }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(null); // 'aangepast' | 'niet' | 'reactie'
  const [tekst, setTekst] = useState('');
  const [bezig, setBezig] = useState(false);
  const [gekopieerd, setGekopieerd] = useState(false);
  const reacties = reactiesOp(team, c);
  const kanaal = (c.kanaal || 'mail').toLowerCase();
  const isMail = kanaal === 'mail';
  const adresUrl = !isMail ? veiligeUrl(c.adres) : null;
  const naam = team.cfg.naam;

  const mailto = isMail && c.adres
    ? `mailto:${encodeURIComponent(c.adres).replace(/%40/g, '@')}?subject=${encodeURIComponent(c.onderwerp || '')}&body=${encodeURIComponent(platteTekst(c.tekst))}`
    : null;
  const gmail = gmailLink(c);

  const kopie = async () => {
    const ok = await kopieerConcept(c.tekst || '');
    setGekopieerd(ok);
    if (ok) setTimeout(() => setGekopieerd(false), 2500);
    if (!ok) ctx.toon('Kopiëren lukte niet. Selecteer de tekst zelf.', 'fout');
    return ok;
  };

  const openDm = async () => {
    await kopie();
    if (adresUrl) window.open(adresUrl, '_blank', 'noopener');
  };

  const zet = async (status, extra = {}) => {
    setBezig(true);
    try {
      await ctx.schrijfPostvak(team.id, { soort: 'concept-status', op: c.pad, status, ...extra },
        `Tom: ${status} (${c.organisatie || c.aan || c.id})`);
      setForm(null);
      setTekst('');
    } finally {
      setBezig(false);
    }
  };

  const reactie = async () => {
    if (!tekst.trim()) return;
    setBezig(true);
    try {
      const kanaal = (team.cfg.kanalen || []).includes('reacties') ? 'reacties' : (team.cfg.kanalen || []).includes('aanvragen') ? 'aanvragen' : 'updates';
      await ctx.schrijfPostvak(team.id, { soort: 'reactie', op: c.pad, kanaal, tekst: tekst.trim() },
        `Tom: reactie van ${c.organisatie || c.aan || c.id}`);
      setForm(null);
      setTekst('');
    } finally {
      setBezig(false);
    }
  };

  const status = s.status;
  const label = [KANAAL_LABEL[kanaal] || kanaal.toUpperCase(), c.soort === 'herinnering' ? 'HERINNERING' : null, c.spoor ? c.spoor.toUpperCase() : null, c.segment ? c.segment.toUpperCase() : null,
    c.variant === 'moment' ? 'MOMENT' : c.variant ? `VARIANT ${c.variant.toUpperCase()}` : null].filter(Boolean).join(' · ');
  const bron = veiligeUrl(c.bron);
  const lang = (c.tekst || '').length > 280;

  return html`<div class=${'concept' + (status !== CONCEPT_KLAAR ? ' afgehandeld' : '')}>
    <div class="concept-kop">
      <span class="lab">${label}</span>
      <span class=${'concept-status s-' + status.replace(/\s/g, '-')}>${statusTekst(status)}${s.datum ? `, ${wanneer(s.datum)}` : ''}</span>
    </div>
    <div class="concept-aan"><b>Aan:</b> ${[c.aan, c.organisatie].filter(Boolean).join(', ')}</div>
    ${c.adres ? html`<div class="concept-regel"><b>${isMail ? 'Adres' : 'Profiel of formulier'}:</b> ${adresUrl ? html`<a href=${adresUrl} target="_blank" rel="noopener noreferrer">${c.adres}</a>` : c.adres}</div>` : null}
    ${c.onderwerp ? html`<div class="concept-regel"><b>Onderwerp:</b> ${c.onderwerp}</div>` : null}
    ${c.reden ? html`<div class="concept-reden">Waarom: ${c.reden}</div>` : null}
    ${status === CONCEPT_KLAAR ? html`<${VanafRegel} c=${c} />` : null}
    <div class=${'concept-tekst' + (open || !lang ? '' : ' kort')}><${Md} tekst=${c.tekst} /></div>
    ${lang ? html`<button type="button" class="link" onClick=${() => setOpen(!open)}>${open ? 'Minder' : 'Toon alles'}</button>` : null}
    ${bron ? html`<div class="concept-bron">Adres gevonden op: <a href=${bron} target="_blank" rel="noopener noreferrer">${bron.replace(/^https?:\/\//, '').slice(0, 60)}</a></div>` : null}

    ${status === CONCEPT_KLAAR && !form && !isMail ? html`<${MailNoot} team=${team} ctx=${ctx} c=${c} />` : null}
    ${status === CONCEPT_KLAAR && !form ? html`<div class="knoppen">
      ${gmail ? html`<a class="knop p" href=${gmail} target="_blank" rel="noopener noreferrer" title=${`Het concept staat klaar in ${c.gmail_account}`}>Open in Gmail</a>` : null}
      ${mailto ? html`<a class=${'knop' + (gmail ? '' : ' p')} href=${mailto}>Open in je mail</a>` : null}
      ${!isMail ? html`<button type="button" class="knop p" onClick=${openDm}>${adresUrl ? (kanaal === 'contactformulier' ? 'Kopieer en open formulier' : 'Kopieer en open profiel') : 'Kopieer tekst'}</button>` : null}
      ${isMail ? html`<button type="button" class="knop" onClick=${kopie}>${gekopieerd ? 'Gekopieerd' : 'Kopieer tekst'}</button>` : null}
      <button type="button" class="knop" disabled=${bezig} onClick=${() => zet('verstuurd')}>Verstuurd</button>
      <button type="button" class="knop" onClick=${() => { setForm('aangepast'); setTekst(c.tekst || ''); }}>Aangepast verstuurd</button>
      <${PaginaKnop} link=${paginaVan(team, c)} />
      <button type="button" class="knop zacht" onClick=${() => setForm('niet')}>Niet versturen</button>
    </div>` : null}

    ${['verstuurd', 'aangepast verstuurd', 'beantwoord'].includes(status) && !form ? html`<div class="knoppen">
      <button type="button" class="knop" onClick=${() => setForm('reactie')}>Reactie ontvangen</button>
    </div>` : null}

    ${s.tekst && status === 'niet versturen' ? html`<div class="concept-reden">Reden: ${s.tekst}</div>` : null}
    ${reacties.map((r) => html`<div class="reactie"><div class="antwoord-kop">Reactie, doorgegeven ${wanneer(r.datum)}</div><${Md} tekst=${r.tekst} /></div>`)}

    ${form ? html`<div class="antwoord-form">
      <label class="form-label">${form === 'aangepast' ? 'De tekst die je echt verstuurde' : form === 'niet' ? `Waarom niet? Dan leert ${naam} ervan.` : 'Plak het antwoord dat je kreeg'}</label>
      <textarea rows=${form === 'niet' ? 2 : 6} value=${tekst} onInput=${(e) => setTekst(e.target.value)}></textarea>
      <div class="knoppen">
        <button type="button" class="knop p" disabled=${bezig || (form !== 'aangepast' && !tekst.trim())}
          onClick=${() => (form === 'reactie' ? reactie() : zet(form === 'aangepast' ? 'aangepast verstuurd' : 'niet versturen', { tekst: tekst.trim() || undefined }))}>
          ${bezig ? 'Bezig...' : 'Opslaan'}</button>
        <button type="button" class="knop" onClick=${() => { setForm(null); setTekst(''); }}>Annuleer</button>
      </div>
    </div>` : null}
  </div>`;
}

// De kennismakingslink bij een concept: uit de tekst, of anders die van de plek in contacten.csv.
export function paginaVan(team, c) {
  const uitTekst = (String(c?.tekst || '').match(/https:\/\/groove21\.nl\/kennismaking\/\?[^\s)\]]+/) || [])[0];
  if (uitTekst) return uitTekst;
  const r = c?.contact ? team.contacten.find((x) => x.id === c.contact) : null;
  return r?.kennismakingslink || null;
}

// Het team zette het concept ook klaar in Gmail. De link opent dat concept, of anders de map Concepten.
export function gmailLink(c) {
  const account = String(c.gmail_account || '').trim();
  if (!/^[^@\s/?#&]+@[^@\s/?#&]+\.[a-z]{2,}$/i.test(account)) return null;
  const id = String(c.gmail_concept || '').trim();
  const naar = /^[A-Za-z0-9_-]{6,64}$/.test(id) ? `#drafts?compose=${id}` : '#drafts';
  return `https://mail.google.com/mail/?authuser=${encodeURIComponent(account)}${naar}`;
}

function statusTekst(s) {
  return { klaar: 'Klaar om te versturen', verstuurd: 'Verstuurd', 'aangepast verstuurd': 'Aangepast verstuurd',
    'niet versturen': 'Niet versturen', beantwoord: 'Beantwoord', afgerond: 'Afgerond' }[s] || s;
}
