// Het team van een teamleider: zijn helpers (.claude/agents/<team>-<rol>.md in de datarepo).
// Teamleden zijn alleen een rol met een icoon, standaard ingeklapt. Verbruik staat er alleen bij als het opvalt.

import { useState } from '../vendor/hooks.js';
import { html } from './onderdelen.js';
import { parseFrontmatter } from './util.js';

const DAG = 24 * 60 * 60 * 1000;

// Een paar lijnen per soort rol. Geen eigen icoon? Dan een stip.
const ICOON = {
  verkenner: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5"/>',
  radar: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/>',
  schrijver: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
  redacteur: '<path d="M5 12l4 4 10-10"/>',
  reviewer: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  analist: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  techniek: '<path d="M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9a4 4 0 0 0-2-2z"/>',
  seo: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5M8 10.5h5"/>',
  bouwer: '<path d="M3 21l9-9M12 6l6 6 3-3-6-6z"/>',
  conversie: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  aanbod: '<path d="M3 12l9-9h8v8l-9 9z"/><circle cx="16" cy="8" r="1.5"/>',
  data: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3 3 7 3s7-1.3 7-3"/>',
  verbinder: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
};

function Icoon({ rol }) {
  const pad = ICOON[rol] || '<circle cx="12" cy="12" r="4"/>';
  return html`<svg class="hp-icoon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" dangerouslySetInnerHTML=${{ __html: pad }}></svg>`;
}

// De helpers van een team uit de teksten van de datarepo.
export function helpersVan(teamId, teksten) {
  const uit = [];
  for (const [pad, tekst] of Object.entries(teksten || {})) {
    const m = pad.match(/^\.claude\/agents\/([a-z0-9]+)-([a-z0-9-]+)\.md$/);
    if (!m || m[1] !== teamId) continue;
    const { meta, body } = parseFrontmatter(tekst);
    const kop = `## Lessen van `;
    const i = body.indexOf(kop);
    const lessen = i < 0 ? [] : body.slice(i).split('\n').filter((r) => /^[-*]\s+\S/.test(r));
    const beschrijving = String(meta.description || '');
    const wanneer = (beschrijving.match(/Gebruik (?:hem|haar)\s+([^.]+)\./) || [])[1] || '';
    uit.push({
      id: meta.name || `${m[1]}-${m[2]}`, rol: m[2], naam: m[2].charAt(0).toUpperCase() + m[2].slice(1).replace(/-/g, ' '),
      model: String(meta.model || '').toLowerCase(), wat: beschrijving.replace(/\s*Gebruik (?:hem|haar)[^.]+\.\s*$/, '').replace(/^De [a-z -]+ van [A-Z][a-z]+\.\s*/i, ''),
      wanneer, lessen: lessen.length,
    });
  }
  return uit.sort((a, b) => a.naam.localeCompare(b.naam));
}

// Inzetten per helper uit coaching.md: deze week, en het gemiddelde per week over de vier weken ervoor.
export function inzetten(coaching, nu = new Date()) {
  const per = {};
  for (const r of String(coaching || '').split('\n')) {
    const v = r.replace(/^\s*-\s*/, '').split('|').map((x) => x.trim());
    if (v.length < 4 || !/^\d{4}-\d{2}-\d{2}$/.test(v[0])) continue;
    const dagen = (nu - new Date(`${v[0]}T12:00:00`)) / DAG;
    if (dagen < -1 || dagen > 35) continue;
    const x = (per[v[1]] ||= { week: 0, ervoor: 0 });
    if (dagen <= 7) x.week += 1; else x.ervoor += 1;
  }
  for (const x of Object.values(per)) x.gemiddeld = x.ervoor / 4;
  return per;
}

// Valt het verbruik op? Alleen dan tonen we het. Opus telt zwaarder.
export function valtOp(h, telling) {
  const t = telling?.[h.id];
  if (!t || !t.week) return null;
  const grens = h.model === 'opus' ? 3 : 12;
  if (t.week > grens) return `${t.week} keer ingezet deze week`;
  if (t.ervoor >= 2 && t.week >= 4 && t.week > 2 * t.gemiddeld) return `${t.week} keer deze week, meestal ${Math.round(t.gemiddeld)}`;
  return null;
}

export function Helpers({ team, teksten }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const lijst = helpersVan(team.id, teksten);
  if (!lijst.length) return null;
  const telling = inzetten(teksten?.[`teams/${team.id}/coaching.md`]);
  const opvallend = lijst.filter((h) => valtOp(h, telling));
  return html`<div class="zb-groep hp">
    <button type="button" class="zb-label hp-kop" aria-expanded=${open} onClick=${() => setOpen(!open)}>
      <span>TEAM</span><span class="hp-telling">${lijst.length} ${lijst.length === 1 ? 'helper' : 'helpers'}${opvallend.length ? html` <span class="hp-let" title="Verbruik valt op">!</span>` : null}</span><span class="hp-pijl" aria-hidden="true">${open ? '▾' : '▸'}</span>
    </button>
    ${open ? html`<div class="hp-lijst">
      ${lijst.map((h) => {
        const op = valtOp(h, telling);
        const uit = detail === h.id;
        return html`<div class=${'hp-rol' + (uit ? ' open' : '')}>
          <button type="button" class="hp-rij" aria-expanded=${uit} onClick=${() => setDetail(uit ? null : h.id)}>
            <${Icoon} rol=${h.rol} /><span class="hp-naam">${h.naam}</span>${op ? html`<span class="hp-let" title=${op}>!</span>` : null}<span class="zb-klein">${h.model.charAt(0).toUpperCase() + h.model.slice(1)}</span>
          </button>
          ${uit ? html`<div class="hp-uitleg">
            ${h.wat ? html`<p>${h.wat}</p>` : null}
            ${h.wanneer ? html`<p><b>Wanneer:</b> ${h.wanneer}.</p>` : null}
            <p>${h.lessen ? `${h.lessen} ${h.lessen === 1 ? 'les' : 'lessen'} van ${team.cfg.naam}.` : `Nog geen lessen van ${team.cfg.naam}.`}</p>
            ${op ? html`<p class="hp-opval"><b>Valt op:</b> ${op}.</p>` : null}
          </div>` : null}
        </div>`;
      })}
      <div class="zb-klein hp-noot">Draaien alleen als ${team.cfg.naam} ze inzet.</div>
    </div>` : null}
  </div>`;
}
