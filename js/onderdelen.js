// Onderdelen die op meer plekken terugkomen: berichten, antwoorden, ringen.

import { h } from '../vendor/preact.js';
import { useState } from '../vendor/hooks.js';
import htm from '../vendor/htm.js';
import { Avatar } from './avatars.js';
import { md, wanneer, volgendeRun, veiligeUrl, runTijd, kennismakingsLink, nogNietVersturen, datumLang } from './util.js';
import { antwoordOp, gelezen, ingetrokkenDoor } from './model.js';

export const html = htm.bind(h);

export function Md({ tekst, klasse = '' }) {
  return html`<div class=${'md ' + klasse} dangerouslySetInnerHTML=${{ __html: md(tekst) }}></div>`;
}

export const SOORT_LABEL = {
  update: 'UPDATE', vraag: 'VRAAG', besluit: 'BESLUIT', concept: 'CONCEPTEN',
  waarschuwing: 'LET OP', weekrapport: 'WEEKRAPPORT', advies: 'ADVIES',
};

export function Ring({ pct, kleur, maat = 78, label }) {
  const r = 32;
  const omtrek = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct || 0));
  return html`<span class="ring" style=${`width:${maat}px;height:${maat}px`}>
    <svg viewBox="0 0 80 80" width=${maat} height=${maat} role="img" aria-label=${label || `${Math.round(p)} procent van het doel`}>
      <circle cx="40" cy="40" r=${r} fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="9" />
      <circle cx="40" cy="40" r=${r} fill="none" stroke=${kleur} stroke-width="9" stroke-linecap="round"
        stroke-dasharray=${`${(omtrek * p) / 100} ${omtrek}`} transform="rotate(-90 40 40)" />
    </svg>
    <span class="ring-pct">${Math.round(p)}%</span>
  </span>`;
}

export function Teller({ n, rood }) {
  if (!n) return null;
  return html`<span class=${'teller' + (rood ? ' rood' : '')}>${n}</span>`;
}

export function leesStatus(team, entry, ctx) {
  const tijd = gelezen(team, entry.id);
  const naam = team.cfg.naam;
  if (tijd) return { klaar: true, tekst: `Gelezen door ${naam}, ${wanneer(tijd)}` };
  if (ctx?.wacht?.[team.id]?.id === entry.id) return { klaar: false, tekst: `${naam} leest het nu, via de snelle lijn` };
  if (team.cfg.status === 'actief') {
    const v = volgendeRun(team.cfg.ritme);
    return { klaar: false, tekst: v ? `${naam} leest dit bij de volgende run: ${runTijd(v)}` : `${naam} leest dit bij de volgende run` };
  }
  return { klaar: false, tekst: `${naam} draait nu niet. Het staat klaar voor de volgende run.` };
}

export function Bericht({ team, b, ctx, toonTeam = false }) {
  if (b.van === 'tom') return html`<${TomBericht} team=${team} b=${b} ctx=${ctx} />`;
  const antwoord = antwoordOp(team, b.id);
  const ingetrokken = !antwoord ? ingetrokkenDoor(team, b.id) : null;
  const label = SOORT_LABEL[b.soort] || String(b.soort || '').toUpperCase();
  const run = veiligeUrl(b.run);
  // Het advies van Athena staat in de map van het team dat ze controleerde.
  const vanAthena = b.van === 'athena';
  return html`<article class=${'bericht soort-' + b.soort}>
    <${Avatar} team=${vanAthena ? 'athena' : team.id} size=${34} />
    <div class="bericht-lijf">
      <div class="bericht-kop">
        <span class="wie">${vanAthena ? 'Athena' : team.cfg.naam}</span>
        ${toonTeam ? html`<span class="kanaal-tag">#${b.kanaal}</span>` : null}
        <span class="tijd">${wanneer(b.datum)}</span>
        <span class=${'label l-' + b.soort}>${label}</span>
      </div>
      ${b.titel ? html`<div class="bericht-titel">${b.titel}</div>` : null}
      ${b.tekst ? html`<${Md} tekst=${b.tekst} />` : null}
      ${b.soort === 'besluit' && b.als_je_niets_doet ? html`<div class="niets">Als je niets doet: ${b.als_je_niets_doet}</div>` : null}
      <${Bijlagen} lijst=${b.bijlagen} ctx=${ctx} />
      ${(b.soort === 'besluit' || b.soort === 'vraag') && b.wacht_op_tom !== false
        ? (antwoord ? html`<${Antwoord} team=${team} b=${b} a=${antwoord} ctx=${ctx} />`
          : ingetrokken ? html`<div class="ingetrokken">Niet meer nodig: ${team.cfg.naam} trok dit in, ${wanneer(ingetrokken.datum)}${ingetrokken.titel ? html` (<b>${ingetrokken.titel}</b>)` : ''}.</div>`
          : html`<${AntwoordForm} team=${team} b=${b} ctx=${ctx} />`)
        : null}
      ${run ? html`<a class="run-link" href=${run} target="_blank" rel="noopener noreferrer">Bekijk de run</a>` : null}
    </div>
  </article>`;
}

// Een bijlage. Een tekstbestand (.md of .txt) opent in de werkplek zelf: GitHub zet losse regels achter elkaar,
// zoals een ondertekening. Andere bestanden openen op GitHub.
export function Bijlagen({ lijst, ctx }) {
  const [open, setOpen] = useState(null);
  const [inhoud, setInhoud] = useState({});
  if (!Array.isArray(lijst) || !lijst.length || !ctx?.gh) return null;
  const toon = async (p) => {
    if (open === p) { setOpen(null); return; }
    setOpen(p);
    if (inhoud[p] !== undefined) return;
    try {
      const { tekst } = await ctx.gh.bestand(p);
      setInhoud((x) => ({ ...x, [p]: tekst.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '') }));
    } catch (e) {
      setInhoud((x) => ({ ...x, [p]: null }));
    }
  };
  return html`<div class="bijlagen">${lijst.map((p) => {
    const naam = String(p).split('/').pop().replace(/^\d{4}-\d{2}-\d{2}T\d{4,6}-tom-[a-z-]+?-[a-z0-9]{4}-/, '');
    if (!/\.(md|txt)$/i.test(p)) return html`<a href=${ctx.gh.bekijkUrl(p)} target="_blank" rel="noopener noreferrer" title=${p}>📎 ${naam}</a>`;
    return html`<button type="button" class=${'bijlage-knop' + (open === p ? ' aan' : '')} aria-expanded=${open === p} title=${p} onClick=${() => toon(p)}>📎 ${naam}</button>`;
  })}</div>
  ${open ? html`<div class="bijlage-inhoud">
    ${inhoud[open] === undefined ? html`<div class="sub">Even laden...</div>`
      : inhoud[open] === null ? html`<div class="sub">Openen lukte niet.</div>`
      : html`<${Md} tekst=${inhoud[open]} />`}
    <a class="sub" href=${ctx.gh.bekijkUrl(open)} target="_blank" rel="noopener noreferrer">Op GitHub ↗</a>
  </div>` : null}`;
}

function TomBericht({ team, b, ctx }) {
  const s = leesStatus(team, b, ctx);
  return html`<article class="bericht van-tom">
    <${Avatar} team="tom" size=${34} />
    <div class="bericht-lijf">
      <div class="bericht-kop"><span class="wie">Jij</span><span class="tijd">${wanneer(b.datum)}</span></div>
      <${Md} tekst=${b.tekst} />
      <${Bijlagen} lijst=${b.bijlagen} ctx=${ctx} />
      <div class=${'leesstatus' + (s.klaar ? ' klaar' : '')}>${s.tekst}</div>
    </div>
  </article>`;
}

export function Antwoord({ team, b, a, ctx }) {
  const s = leesStatus(team, a, ctx);
  const keuze = (b.opties || []).find((o) => o.id === a.keuze);
  return html`<div class="antwoord">
    <div class="antwoord-kop">Jouw antwoord, ${wanneer(a.datum)}</div>
    ${keuze ? html`<div class="keuze">Je koos: <b>${keuze.label}</b></div>` : null}
    ${a.tekst ? html`<${Md} tekst=${a.tekst} />` : null}
    <div class=${'leesstatus' + (s.klaar ? ' klaar' : '')}>${s.tekst}</div>
  </div>`;
}

export function AntwoordForm({ team, b, ctx }) {
  const opties = Array.isArray(b.opties) ? b.opties : [];
  const [keuze, setKeuze] = useState(null);
  const [tekst, setTekst] = useState('');
  const [bezig, setBezig] = useState(false);
  // Een eigen antwoord mag ook zonder een van de knoppen.
  const kan = (keuze || tekst.trim()) && !bezig;
  const stuur = async () => {
    if (!kan) return;
    setBezig(true);
    try {
      await ctx.schrijfPostvak(team.id, { soort: 'antwoord', op: b.id, keuze: keuze || undefined, tekst: tekst.trim() || undefined },
        `Tom antwoordt ${team.cfg.naam}: ${b.titel || b.id}`);
    } catch (e) {
      setBezig(false);
    }
  };
  return html`<div class="antwoord-form">
    ${opties.length ? html`<div class="opties" role="group" aria-label="Kies een optie">
      ${opties.map((o) => html`<button type="button" class=${'knop' + (keuze === o.id ? ' p' : '')} aria-pressed=${keuze === o.id} onClick=${() => setKeuze(keuze === o.id ? null : o.id)}>${o.label}</button>`)}
    </div>` : null}
    <textarea rows="2" placeholder=${opties.length ? 'Kies hierboven, of schrijf je eigen antwoord' : 'Je antwoord'} value=${tekst} onInput=${(e) => setTekst(e.target.value)}></textarea>
    <div class="knoppen"><button type="button" class="knop p" disabled=${!kan} onClick=${stuur}>${bezig ? 'Bezig...' : keuze ? 'Verstuur je keuze' : 'Verstuur antwoord'}</button></div>
  </div>`;
}

// De knop naar de persoonlijke kennismakingspagina van een plek (Groovy). Zo ziet Tom wat de plek te zien krijgt.
export function PaginaKnop({ link, klein = false }) {
  const url = kennismakingsLink(link);
  if (!url) return null;
  return html`<a class=${'knop' + (klein ? ' klein' : '')} href=${url} target="_blank" rel="noopener noreferrer" title="Hun persoonlijke kennismakingspagina op groove21.nl">Bekijk hun pagina ↗</a>`;
}

// Een concept dat pas later de deur uit mag (versturen_vanaf).
export function VanafRegel({ c }) {
  const d = nogNietVersturen(c);
  if (!d) return null;
  return html`<div class="vanaf-regel" role="note"><b>Verstuur op of na ${datumLang(d)}.</b> Eerder leest bijna niemand zulke mail.</div>`;
}

export function Leeg({ titel, tekst }) {
  return html`<div class="leeg"><div class="leeg-titel">${titel}</div>${tekst ? html`<p>${tekst}</p>` : null}</div>`;
}
