// Het takenpaneel bij een concept: kopiëren, Gmail openen en "Ik heb hem verstuurd".
// Staat op de kaart en in het scoutrapport. De app verstuurt nooit zelf iets.

import { useState } from '../vendor/hooks.js';
import { html, Md, PaginaKnop, VanafRegel } from './onderdelen.js';
import { kopieer, kopieerConcept, veiligeUrl } from './util.js';
import { gmailLink, paginaVan, MailNoot } from './concepten.js';
import { conceptStatus, CONCEPT_KLAAR } from './model.js';
import { standVan, SLOT, ADMIN_ACTIES } from './plek-stand.js';

export const KANAAL_KNOP = { contactformulier: 'Open formulier', formulier: 'Open formulier', 'dm-instagram': 'Open Instagram', 'dm-facebook': 'Open Facebook', 'dm-linkedin': 'Open LinkedIn' };

// Schrijft een klik over een plek in het postvak. Klikken op de stand zijn administratie: een script zet ze binnen een paar
// minuten in de lijst. De rest leest Groovy.
export const plekSchrijver = (team, ctx) => (p, actie, waarde = '', extra = {}) => {
  const velden = Object.fromEntries(Object.entries(extra).filter(([, x]) => x !== '' && x !== undefined && x !== null));
  return ctx.schrijfPostvak(team.id, { soort: 'plek', contact: p.id, actie, waarde, ...velden },
    `Tom: ${actie}${waarde ? ` ${waarde}` : ''} (${p.naam})`, [],
    ADMIN_ACTIES.includes(actie) ? 'Opgeslagen. Het staat binnen een paar minuten in de lijst van Groovy.' : 'Opgeslagen. Groovy verwerkt het bij zijn volgende run.');
};

// gmailEerst: Open in Gmail is dan de eerste, zwarte knop (het boekingskantoor).
export function ConceptTaak({ team, ctx, c, plekNaam, email = '', opMelding, gmailEerst = false }) {
  const [bezig, setBezig] = useState(false);
  const [gekopieerd, setGekopieerd] = useState(null);
  const kanaal = (c.kanaal || 'mail').toLowerCase();
  const adres = kanaal === 'mail' ? (c.adres || email) : (veiligeUrl(c.adres) || '');
  const link = kanaal !== 'mail' ? veiligeUrl(c.adres) : null;
  const gmail = gmailLink(c);
  const herinnering = c.soort === 'herinnering';

  const kopie = async (tekst, wat) => {
    const ok = await (wat === 'tekst' ? kopieerConcept(tekst || '') : kopieer(tekst || ''));
    if (!ok) { ctx.toon('Kopiëren lukte niet. Selecteer de tekst zelf.', 'fout'); return; }
    setGekopieerd(wat);
    setTimeout(() => setGekopieerd((x) => (x === wat ? null : x)), 1800);
  };

  const verstuur = async () => {
    setBezig(true);
    try {
      await ctx.schrijfPostvak(team.id, { soort: 'concept-status', op: c.pad, status: 'verstuurd' },
        `Tom: verstuurd (${c.organisatie || plekNaam})`, [], team.verloop ? 'Opgeslagen. De plek staat nu op de kaart.' : `Opgeslagen. ${team.cfg.naam} zet de plek bij zijn volgende run op Wacht op antwoord.`);
      opMelding?.(['check', 'bedankje'].includes(c.soort) ? 'Verstuurd. Mooi, dit is geregeld.' : herinnering ? `Herinnering verstuurd. ${team.cfg.naam} laat deze plek nu rusten tot er antwoord komt.` : 'Verstuurd. De stand staat nu op Wacht op antwoord.');
    } catch (e) {
      /* de app toont de fout al */
    } finally {
      setBezig(false);
    }
  };

  // Staat de plek op slot, dan is er geen bericht meer. Een concept dat niet meer klaarstaat, kun je lezen maar niet nog eens afvinken.
  if (standVan(team).rijen.get(c.contact)?.status === SLOT) return html`<div class="pt"><p class="sub">Deze plek staat op slot: niet meer mailen. Er gaat geen bericht meer heen.</p></div>`;
  const { status } = conceptStatus(team, c);
  if (status !== CONCEPT_KLAAR) {
    return html`<div class="pt"><div class="kr-taakreden">Dit bericht staat op "${status}".</div><div class="kr-taaktekst md-in"><${Md} tekst=${c.tekst || ''} /></div></div>`;
  }

  return html`<div class="pt">
    ${c.reden ? html`<div class="kr-taakreden"><b>Waarom ${team.cfg.naam} deze koos:</b> ${c.reden}</div>` : null}
    ${c.adres || c.onderwerp ? html`<div class="kr-taakmeta">${c.adres ? html`<div><b>Aan:</b> ${c.adres}</div>` : null}${c.onderwerp ? html`<div><b>Onderwerp:</b> ${c.onderwerp}</div>` : null}</div>` : null}
    <${VanafRegel} c=${c} />
    <div class="kr-taaktekst md-in"><${Md} tekst=${c.tekst || ''} /></div>
    <${MailNoot} team=${team} ctx=${ctx} c=${c} />
    <div class="knoppen">
      ${gmail && gmailEerst ? html`<a class="knop p" href=${gmail} target="_blank" rel="noopener noreferrer">Open in Gmail</a>` : null}
      <button type="button" class="knop" onClick=${() => kopie(c.tekst, 'tekst')}>${gekopieerd === 'tekst' ? 'Gekopieerd' : 'Kopieer tekst'}</button>
      ${adres ? html`<button type="button" class="knop" onClick=${() => kopie(adres, 'adres')}>${gekopieerd === 'adres' ? 'Gekopieerd' : 'Kopieer adres'}</button>` : null}
      ${gmail && !gmailEerst ? html`<a class="knop" href=${gmail} target="_blank" rel="noopener noreferrer">Open in Gmail</a>` : null}
      ${link ? html`<a class="knop" href=${link} target="_blank" rel="noopener noreferrer">${KANAAL_KNOP[kanaal] || 'Open link'}</a>` : null}
      <${PaginaKnop} link=${paginaVan(team, c)} />
      <button type="button" class=${gmail && gmailEerst ? 'knop' : 'knop p'} disabled=${bezig} onClick=${verstuur}>${herinnering ? 'Herinnering verstuurd' : 'Ik heb hem verstuurd'}</button>
    </div>
  </div>`;
}
