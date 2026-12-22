// Tabbladen naast de kanalen: kaart, scoutrapport, pijplijn, contacten, cijfers, de taart,
// en bij Iris het weekrapport, de backlog en de wijzigingen.

import { useState } from '../vendor/hooks.js';
import { html, Leeg, PaginaKnop } from './onderdelen.js';
import { Avatar } from './avatars.js';
import { runsDezeWeek, laatsteRun, verbruik } from './model.js';
import { wanneer, veiligeUrl } from './util.js';
import { contactenNu } from './plek-stand.js';
import { Kaart } from './kaart.js';
import { Scoutrapport } from './scout.js';
import { Weekrapport, SiteDoc } from './iris.js';
import { Dashboard } from './dashboard.js';

export const TAB_NAAM = { kaart: 'Kaart', scoutrapport: 'Scoutrapport', pijplijn: 'Pijplijn', contacten: 'Contacten', taart: 'Taart', cijfers: 'Cijfers', contentkalender: 'Contentkalender', weekrapport: 'Weekrapport', backlog: 'Backlog', wijzigingen: 'Wijzigingen' };

const STAPPEN = [
  ['gevonden', 'Gevonden'], ['onderzocht', 'Onderzocht'], ['benaderd', 'Benaderd'], ['herinnerd', 'Herinnerd'],
  ['gereageerd', 'Gereageerd'], ['in gesprek', 'In gesprek'], ['raak', 'Raak'], ['afgewezen', 'Afgewezen'],
];
// Met een verloop (Groovy) staan een nee voor deze keer, ons eigen oordeel en het slot apart.
const STAPPEN_VERLOOP = [
  ...STAPPEN.filter(([id]) => id !== 'afgewezen'), ['nu-niet', 'Nu niet, later weer'], ['afgewezen', 'Past niet bij ons'], ['niet-meer-benaderen', 'Niet meer mailen'],
];

export function Tab({ naam, team, ctx }) {
  // De kaart vult het hele werkvlak en heeft zijn eigen kop.
  if (naam === 'kaart') return html`<${Kaart} key=${team.id} team=${team} ctx=${ctx} />`;
  if (naam === 'scoutrapport') return html`<${Scoutrapport} key=${team.id} team=${team} ctx=${ctx} />`;
  let inhoud;
  if (naam === 'pijplijn') inhoud = html`<${Pijplijn} team=${team} />`;
  else if (naam === 'contacten') inhoud = html`<${Contacten} team=${team} />`;
  else if (naam === 'taart') inhoud = html`<${Taart} ctx=${ctx} />`;
  else if (naam === 'cijfers') inhoud = team.reeks || team.id === 'iris' ? html`<${Dashboard} team=${team} />` : html`<${Cijfers} team=${team} />`;
  else if (naam === 'weekrapport') inhoud = html`<${Weekrapport} team=${team} ctx=${ctx} />`;
  else if (naam === 'backlog' || naam === 'wijzigingen') inhoud = html`<${SiteDoc} key=${naam} naam=${naam} />`;
  else inhoud = html`<${Leeg} titel="Komt later" tekst=${team.cfg.status === 'wacht' ? 'Dit tabblad komt zodra het team draait.' : 'Dit tabblad is nog niet gebouwd.'} />`;
  return html`<main class="kanaal glas">
    <div class="kanaal-kop">
      <a class="terug mobiel" href=${`#/t/${team.id}`}>‹</a>
      <div><div class="kanaal-naam">${TAB_NAAM[naam] || naam}</div></div>
    </div>
    <div class="berichten lees">${inhoud}</div>
  </main>`;
}

// Plekken uit een onderzoek die nog niemand benaderde, en plekken die dicht zijn, staan niet in de pijplijn.
const NOG_NIET = ['nieuw', 'gesloten'];
const statusVan = (r) => String(r.status || '').toLowerCase().trim();
const getal = (n) => n.toLocaleString('nl-NL');
const MAX_RIJEN = 200;

function stapVan(status, stappen = STAPPEN) {
  const s = String(status || '').toLowerCase().trim();
  if (stappen.some(([id]) => id === s)) return s;
  if (s === 'geboekt') return 'raak';
  if (s === 'niet benaderen' || s === 'nee' || s === 'niet-meer-benaderen') return 'afgewezen';
  return 'gevonden';
}

function Pijplijn({ team }) {
  const alle = contactenNu(team);
  const stappen = team.verloop ? STAPPEN_VERLOOP : STAPPEN;
  if (!alle.length) return html`<${Leeg} titel="Nog geen contacten" tekst=${`${team.cfg.naam} houdt de contacten bij in contacten.csv. Ze komen hier per stap te staan.`} />`;
  const rijen = alle.filter((r) => !NOG_NIET.includes(statusVan(r)));
  const nieuw = alle.filter((r) => statusVan(r) === 'nieuw').length;
  const dicht = alle.filter((r) => statusVan(r) === 'gesloten').length;
  const groepen = stappen.map(([id, label]) => ({ id, label, rijen: rijen.filter((r) => stapVan(r.status, stappen) === id) }));
  return html`<div>
    ${nieuw || dicht ? html`<p class="rustig pijp-noot">${[nieuw ? `${getal(nieuw)} plekken uit het onderzoek nog niet benaderd` : '', dicht ? `${getal(dicht)} gesloten` : ''].filter(Boolean).join(', ')}. Ze staan bij Contacten.</p>` : null}
    <div class="pijplijn">
    ${groepen.map((g) => html`<section class="kolom">
      <div class="kolom-kop"><span>${g.label}</span><span class="sub">${g.rijen.length}</span></div>
      ${g.rijen.map((r) => html`<div class="pijp-kaart">
        <div class="pk-naam">${r.tier ? html`<span class=${`tier tier-${r.tier}`}>${r.tier}</span> ` : null}${r.organisatie || r.naam}</div>
        ${r.organisatie && r.naam ? html`<div class="pk-sub">${r.naam}${r.functie ? `, ${r.functie}` : ''}</div>` : null}
        ${r.soort || r.plaats || r.spoor ? html`<div class="pk-sub">${[r.spoor, r.soort, r.plaats].filter(Boolean).join(' · ')}</div>` : null}
        ${r.volgende_stap ? html`<div class="pk-volgende">${r.volgende_stap}${r.volgende_datum ? `, ${r.volgende_datum}` : ''}</div>` : null}
        ${r.kennismakingslink ? html`<div class="pk-pagina"><${PaginaKnop} link=${r.kennismakingslink} klein=${true} /></div>` : null}
      </div>`)}
    </section>`)}
    </div>
  </div>`;
}

function Contacten({ team }) {
  const alle = contactenNu(team);
  const metTier = alle.some((r) => r.tier);
  const lopend = alle.filter((r) => !NOG_NIET.includes(statusVan(r)));
  const [zoek, setZoek] = useState('');
  const [filter, setFilter] = useState(metTier && lopend.length ? 'lopend' : 'alles');
  if (!alle.length) return html`<${Leeg} titel="Nog geen contacten" />`;
  const filters = metTier ? [
    ['lopend', `Lopend (${getal(lopend.length)})`],
    ['S', `Tier S (${getal(alle.filter((r) => r.tier === 'S').length)})`],
    ['A', `Tier A (${getal(alle.filter((r) => r.tier === 'A').length)})`],
    ['alles', `Alles (${getal(alle.length)})`],
  ] : [];
  const basis = filter === 'lopend' ? lopend : filter === 'S' || filter === 'A' ? alle.filter((r) => r.tier === filter) : alle;
  const gevonden = basis.filter((r) => !zoek || Object.values(r).join(' ').toLowerCase().includes(zoek.toLowerCase()));
  const rijen = gevonden.slice(0, MAX_RIJEN);
  return html`<div class="contacten">
    ${filters.length ? html`<div class="filters" role="group" aria-label="Filter">
      ${filters.map(([id, label]) => html`
        <button type="button" class=${'pil' + (filter === id ? ' aan' : '')} aria-pressed=${filter === id} onClick=${() => setFilter(id)}>${label}</button>`)}
    </div>` : null}
    <input type="search" class="zoek" placeholder="Zoek" value=${zoek} onInput=${(e) => setZoek(e.target.value)} aria-label="Zoek in contacten" />
    <div class="tabel-wrap"><table>
      <thead><tr>${metTier ? html`<th>Tier</th>` : null}<th>Naam</th><th>Organisatie</th><th>Spoor of soort</th><th>Status</th><th>Volgende stap</th><th>Bron</th></tr></thead>
      <tbody>${rijen.map((r) => {
        const bron = veiligeUrl(r.bron);
        return html`<tr>
          ${metTier ? html`<td>${r.tier ? html`<span class=${`tier tier-${r.tier}`}>${r.tier}</span>` : null}</td>` : null}
          <td>${r.naam}${r.functie ? html`<div class="sub">${r.functie}</div>` : null}</td>
          <td>${r.organisatie}${metTier && r.plaats ? html`<div class="sub">${r.plaats}</div>` : null}</td>
          <td>${[r.spoor, r.soort].filter(Boolean).join(' · ')}</td>
          <td>${r.status}</td>
          <td>${r.volgende_stap}${r.volgende_datum ? html`<div class="sub">${r.volgende_datum}</div>` : null}</td>
          <td>${bron ? html`<a href=${bron} target="_blank" rel="noopener noreferrer">bron</a>` : null}</td>
        </tr>`;
      })}</tbody>
    </table></div>
    ${!gevonden.length ? html`<p class="rustig">${zoek ? 'Niets gevonden.' : filter === 'lopend' ? 'Nog geen plekken benaderd.' : 'Nog niets.'}</p>` : null}
    ${gevonden.length > MAX_RIJEN ? html`<p class="rustig">De eerste ${MAX_RIJEN} van ${getal(gevonden.length)}. Zoek om de rest te vinden.</p>` : null}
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

// Cijfers uit cijfers.json: het doel, de losse cijfers en (bij Coda) een tabel per spoor, segment en variant.
const SPOOR_VOLGORDE = ['artiest', 'songwriter', 'componist'];
const SPOOR_NAAM = { artiest: 'Artiest', songwriter: 'Songwriter', componist: 'Componist' };
const STOP_ZONDER_ANTWOORD = 15;
const aantal = (n) => (Number.isFinite(n) ? n : 0);
const procentVan = (deel, geheel) => (geheel ? `${Math.round((100 * deel) / geheel)}%` : '');

function Cijfers({ team }) {
  const c = team.cijfers;
  if (!c) return html`<${Leeg} titel="Nog geen cijfers" tekst=${`${team.cfg.naam} schrijft de cijfers na een run in cijfers.json. Ze komen hier te staan.`} />`;
  const lijst = Array.isArray(c.cijfers) ? c.cijfers.filter((x) => x && x.label) : [];
  const segmenten = Array.isArray(c.segmenten) ? c.segmenten.filter((s) => s && s.segment) : null;
  const sporen = segmenten
    ? [...SPOOR_VOLGORDE, ...new Set(segmenten.map((s) => s.spoor).filter((s) => !SPOOR_VOLGORDE.includes(s)))]
      .map((id) => ({ id, rijen: segmenten.filter((s) => s.spoor === id) }))
      .filter((g) => g.rijen.length)
    : [];
  return html`<div class="cijfers">
    ${c.bijgewerkt ? html`<p class="rustig">Bijgewerkt ${wanneer(c.bijgewerkt)}.</p>` : null}
    ${c.doel ? html`<div class="verbruik glas-licht">
      <div class="vb-kop">Streefdoel</div>
      <div class="vb-getal">${c.doel.huidig} van ${c.doel.streef}</div>
      <div class="sub">${c.doel.label}${c.doel.wanneer ? `, ${c.doel.wanneer}` : ''}</div>
    </div>` : null}
    ${lijst.length ? html`<div class="cijfer-tegels">
      ${lijst.map((x) => html`<div class="cijfer-tegel glas-licht">
        <div class="ct-getal">${x.waarde === null || x.waarde === undefined || x.waarde === '' ? 'nog niet' : x.waarde}</div>
        <div class="ct-label">${x.label}</div>
      </div>`)}
    </div>` : null}
    ${segmenten ? html`<section class="segmenten">
      <h3 class="seg-kop">Per segment en variant</h3>
      ${!sporen.length ? html`<p class="rustig">Nog geen verstuurde pitches per segment.</p>` : null}
      ${sporen.map((g) => {
        const tot = g.rijen.reduce((s, r) => ({ p: s.p + aantal(r.pitches), a: s.a + aantal(r.antwoorden), pos: s.pos + aantal(r.positief), g: s.g + aantal(r.gesprekken) }), { p: 0, a: 0, pos: 0, g: 0 });
        return html`<div class="seg-spoor">
          <div class="vb-kop">${SPOOR_NAAM[g.id] || g.id}</div>
          <div class="tabel-wrap"><table>
            <thead><tr><th>Segment</th><th>Variant</th><th>Verstuurd</th><th>Antwoorden</th><th></th><th>Positief</th><th>Gesprekken</th><th>Opmerking</th></tr></thead>
            <tbody>
              ${g.rijen.map((r) => {
                const stop = aantal(r.pitches) >= STOP_ZONDER_ANTWOORD && !aantal(r.antwoorden);
                return html`<tr>
                  <td>${r.segment}</td>
                  <td>${r.variant}</td>
                  <td class=${stop ? 'waarschuw' : ''} title=${stop ? `${STOP_ZONDER_ANTWOORD} of meer zonder antwoord: tijd voor een andere variant` : ''}>${aantal(r.pitches)}</td>
                  <td>${aantal(r.antwoorden)}</td>
                  <td class="sub">${procentVan(aantal(r.antwoorden), aantal(r.pitches))}</td>
                  <td>${aantal(r.positief)}</td>
                  <td>${aantal(r.gesprekken)}</td>
                  <td>${r.opmerking || ''}</td>
                </tr>`;
              })}
              <tr class="totaal"><td>Totaal</td><td></td><td>${tot.p}</td><td>${tot.a}</td><td class="sub">${procentVan(tot.a, tot.p)}</td><td>${tot.pos}</td><td>${tot.g}</td><td></td></tr>
            </tbody>
          </table></div>
        </div>`;
      })}
    </section>` : null}
  </div>`;
}