// Tabbladen naast de kanalen: pijplijn, contacten en de taart.

import { useState } from '../vendor/hooks.js';
import { html, Leeg } from './onderdelen.js';
import { Avatar } from './avatars.js';
import { runsDezeWeek, laatsteRun, verbruik } from './model.js';
import { wanneer, veiligeUrl } from './util.js';

export const TAB_NAAM = { pijplijn: 'Pijplijn', contacten: 'Contacten', taart: 'Taart', cijfers: 'Cijfers', contentkalender: 'Contentkalender' };

const STAPPEN = [
  ['gevonden', 'Gevonden'], ['onderzocht', 'Onderzocht'], ['benaderd', 'Benaderd'], ['herinnerd', 'Herinnerd'],
  ['gereageerd', 'Gereageerd'], ['in gesprek', 'In gesprek'], ['raak', 'Raak'], ['afgewezen', 'Afgewezen'],
];

export function Tab({ naam, team, ctx }) {
  let inhoud;
  if (naam === 'pijplijn') inhoud = html`<${Pijplijn} team=${team} />`;
  else if (naam === 'contacten') inhoud = html`<${Contacten} team=${team} />`;
  else if (naam === 'taart') inhoud = html`<${Taart} ctx=${ctx} />`;
  else inhoud = html`<${Leeg} titel="Komt later" tekst=${team.cfg.status === 'wacht' ? 'Dit tabblad komt zodra het team draait.' : 'Dit tabblad is nog niet gebouwd.'} />`;
  return html`<main class="kanaal glas">
    <div class="kanaal-kop">
      <a class="terug mobiel" href=${`#/t/${team.id}`}>‹</a>
      <div><div class="kanaal-naam">${TAB_NAAM[naam] || naam}</div></div>
    </div>
    <div class="berichten lees">${inhoud}</div>
  </main>`;
}

function stapVan(status) {
  const s = String(status || '').toLowerCase().trim();
  if (s === 'geboekt') return 'raak';
  if (s === 'niet benaderen' || s === 'nee') return 'afgewezen';
  return STAPPEN.some(([id]) => id === s) ? s : 'gevonden';
}

function Pijplijn({ team }) {
  const rijen = team.contacten;
  if (!rijen.length) return html`<${Leeg} titel="Nog geen contacten" tekst=${`${team.cfg.naam} houdt de contacten bij in contacten.csv. Ze komen hier per stap te staan.`} />`;
  const groepen = STAPPEN.map(([id, label]) => ({ id, label, rijen: rijen.filter((r) => stapVan(r.status) === id) }));
  return html`<div class="pijplijn">
    ${groepen.map((g) => html`<section class="kolom">
      <div class="kolom-kop"><span>${g.label}</span><span class="sub">${g.rijen.length}</span></div>
      ${g.rijen.map((r) => html`<div class="pijp-kaart">
        <div class="pk-naam">${r.organisatie || r.naam}</div>
        ${r.organisatie && r.naam ? html`<div class="pk-sub">${r.naam}${r.functie ? `, ${r.functie}` : ''}</div>` : null}
        ${r.soort || r.plaats || r.spoor ? html`<div class="pk-sub">${[r.spoor, r.soort, r.plaats].filter(Boolean).join(' · ')}</div>` : null}
        ${r.volgende_stap ? html`<div class="pk-volgende">${r.volgende_stap}${r.volgende_datum ? `, ${r.volgende_datum}` : ''}</div>` : null}
      </div>`)}
    </section>`)}
  </div>`;
}

function Contacten({ team }) {
  const [zoek, setZoek] = useState('');
  const rijen = team.contacten.filter((r) => !zoek || Object.values(r).join(' ').toLowerCase().includes(zoek.toLowerCase()));
  if (!team.contacten.length) return html`<${Leeg} titel="Nog geen contacten" />`;
  return html`<div class="contacten">
    <input type="search" class="zoek" placeholder="Zoek" value=${zoek} onInput=${(e) => setZoek(e.target.value)} aria-label="Zoek in contacten" />
    <div class="tabel-wrap"><table>
      <thead><tr><th>Naam</th><th>Organisatie</th><th>Spoor of soort</th><th>Status</th><th>Volgende stap</th><th>Bron</th></tr></thead>
      <tbody>${rijen.map((r) => {
        const bron = veiligeUrl(r.bron);
        return html`<tr>
          <td>${r.naam}${r.functie ? html`<div class="sub">${r.functie}</div>` : null}</td>
          <td>${r.organisatie}</td>
          <td>${[r.spoor, r.soort].filter(Boolean).join(' · ')}</td>
          <td>${r.status}</td>
          <td>${r.volgende_stap}${r.volgende_datum ? html`<div class="sub">${r.volgende_datum}</div>` : null}</td>
          <td>${bron ? html`<a href=${bron} target="_blank" rel="noopener noreferrer">bron</a>` : null}</td>
        </tr>`;
      })}</tbody>
    </table></div>
  </div>`;
}

function Taart({ ctx }) {
  const { model } = ctx;
  const v = verbruik(model);
  const [procent, setProcent] = useState('');
  const [bezig, setBezig] = useState(false);
  const teams = model.volgorde.map((id) => model.teams[id]);
  const historie = model.teams.max ? model.teams.max.postvak.filter((p) => p.soort === 'verbruik').slice(-6).reverse() : [];
  const bewaar = async () => {
    const n = Number(String(procent).replace(',', '.'));
    if (!(n >= 0 && n <= 100)) { ctx.toon('Vul een getal tussen 0 en 100 in.', 'fout'); return; }
    setBezig(true);
    try {
      await ctx.schrijfPostvak('max', { soort: 'verbruik', procent: Math.round(n) }, `Tom: verbruik ${Math.round(n)}% van de week`);
      setProcent('');
    } finally {
      setBezig(false);
    }
  };
  return html`<div class="taart">
    <p class="rustig">Claude laat niet zien wat elk team verbruikt. Daarom telt Max runs. Het percentage van je hele week lees je zelf af in Claude, bij Instellingen en dan Gebruik.</p>
    <div class="verbruik glas-licht">
      <div class="vb-kop">Verbruik van je week</div>
      <div class="vb-getal">${v ? `${v.procent}%` : 'Nog niet ingevuld'}</div>
      ${v ? html`<div class="sub">Ingevuld ${wanneer(v.datum)}. De teams mogen samen hooguit de helft gebruiken.</div>` : null}
      <div class="vb-form">
        <input type="number" min="0" max="100" inputmode="numeric" placeholder="%" value=${procent} onInput=${(e) => setProcent(e.target.value)} aria-label="Percentage van je week" />
        <button class="knop p" disabled=${bezig || procent === ''} onClick=${bewaar}>Opslaan</button>
      </div>
      ${historie.length > 1 ? html`<div class="sub">Eerder: ${historie.slice(1).map((h) => `${h.procent}% (${wanneer(h.datum)})`).join(', ')}</div>` : null}
    </div>
    <div class="tabel-wrap"><table>
      <thead><tr><th>Team</th><th>Status</th><th>Deel van de taart</th><th>Runs deze week</th><th>Afgesproken</th><th>Laatste run</th></tr></thead>
      <tbody>${teams.map((t) => {
        const runs = runsDezeWeek(t);
        const afgesproken = (t.cfg.ritme || []).length;
        const laatste = laatsteRun(t);
        const teVeel = afgesproken && runs > afgesproken;
        return html`<tr>
          <td><span class="cel-team"><${Avatar} team=${t.id} size=${24} />${t.cfg.naam}</span></td>
          <td>${t.cfg.status}</td>
          <td>${t.cfg.taart ? `${t.cfg.taart}%` : ''}</td>
          <td class=${teVeel ? 'waarschuw' : ''}>${runs}</td>
          <td>${afgesproken || ''}</td>
          <td>${laatste ? wanneer(laatste.datum) : ''}</td>
        </tr>`;
      })}</tbody>
    </table></div>
  </div>`;
}
