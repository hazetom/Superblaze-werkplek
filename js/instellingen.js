// Inloggen met een sleutel van GitHub, en de instellingen.

import { useState } from '../vendor/hooks.js';
import { html } from './onderdelen.js';
import { Avatar } from './avatars.js';
import { GitHub } from './github.js';
import { wisCache } from './model.js';

const STANDAARD = { owner: 'hazetom', repo: 'Superblaze', branch: 'main' };
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

export function Inloggen({ onVerbind }) {
  const [owner, setOwner] = useState(STANDAARD.owner);
  const [repo, setRepo] = useState(STANDAARD.repo);
  const [token, setToken] = useState('');
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState(null);

  const verbind = async (e) => {
    e.preventDefault();
    setBezig(true);
    setFout(null);
    const cfg = { owner: owner.trim(), repo: repo.trim(), branch: STANDAARD.branch, token: token.trim() };
    try {
      const info = await new GitHub(cfg).repoInfo();
      if (info.default_branch) cfg.branch = info.default_branch;
      if (info.permissions && info.permissions.push === false) {
        setFout('Deze sleutel mag lezen maar niet schrijven. Geef hem ook schrijfrecht op de inhoud.');
        setBezig(false);
        return;
      }
      onVerbind(cfg);
    } catch (err) {
      setFout(err.message || String(err));
      setBezig(false);
    }
  };

  return html`<main class="midden">
    <form class="glas kaartje inloggen" onSubmit=${verbind}>
      <div class="inlog-kop"><${Avatar} team="max" size=${44} /><div><h1>Superblaze</h1><div class="sub">De werkplek van Tom</div></div></div>
      <p>De werkplek leest alles uit je repo op GitHub. Daarvoor heeft hij een sleutel nodig die alleen bij die repo kan. De sleutel blijft in deze browser.</p>
      <details class="uitleg">
        <summary>Zo maak je de sleutel</summary>
        <ol>
          <li>Open <a href=${TOKEN_URL} target="_blank" rel="noopener noreferrer">een nieuwe fine-grained token op GitHub</a>.</li>
          <li>Naam: <b>Superblaze werkplek</b>. Kies een einddatum, bijvoorbeeld over een jaar.</li>
          <li>Bij <b>Repository access</b>: <b>Only select repositories</b>, en dan alleen <b>Superblaze</b>.</li>
          <li>Bij <b>Permissions</b>, onder Repository: <b>Contents</b> op <b>Read and write</b>. Metadata staat vanzelf op Read.</li>
          <li>Klik op <b>Generate token</b> en kopieer hem. Je ziet hem maar één keer.</li>
        </ol>
        <p>Op een ander apparaat maak je gewoon nog een sleutel, of je plakt dezelfde.</p>
      </details>
      <div class="velden">
        <label>Eigenaar<input value=${owner} onInput=${(e) => setOwner(e.target.value)} autocomplete="off" required /></label>
        <label>Repo<input value=${repo} onInput=${(e) => setRepo(e.target.value)} autocomplete="off" required /></label>
      </div>
      <label>Sleutel<input type="password" value=${token} onInput=${(e) => setToken(e.target.value)} autocomplete="off" placeholder="github_pat_..." required /></label>
      ${fout ? html`<div class="fout-tekst" role="alert">${fout}</div>` : null}
      <div class="knoppen"><button class="knop p" type="submit" disabled=${bezig || !token.trim()}>${bezig ? 'Even kijken...' : 'Verbinden'}</button></div>
    </form>
  </main>`;
}

export function Instellingen(ctx) {
  const { cfg, model, onMeldAf, wijzigBedrijf } = ctx;
  const teams = model?.bedrijf ? model.volgorde.map((id) => model.teams[id]) : [];

  const zetStatus = (id, status) => wijzigBedrijf((b) => {
    const t = b.teams.find((x) => x.id === id);
    if (t) t.status = status;
  }, `Tom zet ${id} op ${status}`);

  const g = { snelle_lijn: false, vaste_runs: false, per_dag: 20, minuten_per_maand: 2000, ...(model?.bedrijf?.via_github || {}) };
  const zetGithub = (sleutel, waarde, boodschap) => wijzigBedrijf((b) => {
    b.via_github = { snelle_lijn: false, vaste_runs: false, per_dag: 20, minuten_per_maand: 2000, ...(b.via_github || {}), [sleutel]: waarde };
  }, boodschap);

  return html`<main class="midden breed">
    <div class="glas kaartje">
      <a class="terug" href="#/">‹ Terug</a>
      <h1>Instellingen</h1>

      <h2>Verbinding</h2>
      <p>Verbonden met <b>${cfg.owner}/${cfg.repo}</b>, tak <b>${cfg.branch}</b>. De sleutel staat alleen in deze browser.</p>
      <div class="knoppen">
        <button class="knop" onClick=${() => { wisCache(); location.reload(); }}>Alles opnieuw ophalen</button>
        <button class="knop zacht" onClick=${() => { if (confirm('De sleutel uit deze browser wissen? Je moet daarna opnieuw verbinden.')) onMeldAf(); }}>Sleutel wissen</button>
      </div>

      ${teams.length ? html`<h2>Teams</h2>
      <p>${g.vaste_runs ? 'Op pauze zetten betekent: GitHub start geen runs meer voor dat team, ook geen snelle. Zet je het weer op actief, dan pakt de volgende run alles op wat er intussen kwam.' : 'Op pauze zetten betekent: de volgende run ziet de status en stopt meteen. De geplande taak zelf draait nog wel even op. Zet die in Claude uit als je een team langer stopt.'}</p>
      <div class="team-lijst">
        ${teams.map((t) => html`<div class="team-regel">
          <${Avatar} team=${t.id} size=${32} slaapt=${t.cfg.status !== 'actief'} />
          <div class="tr-naam"><b>${t.cfg.naam}</b><div class="sub">${t.cfg.project} · ${t.cfg.status}${t.cfg.statustekst ? `, ${t.cfg.statustekst}` : ''}</div></div>
          ${t.cfg.status === 'actief'
            ? html`<button class="knop" onClick=${() => zetStatus(t.id, 'pauze')}>Pauzeren</button>`
            : t.cfg.status === 'pauze'
              ? html`<button class="knop p" onClick=${() => zetStatus(t.id, 'actief')}>Weer aan</button>`
              : html`<span class="sub">Zet je via Claude aan</span>`}
        </div>`)}
      </div>` : null}

${model?.bedrijf ? html`<h2>Snelle lijn</h2>
      <p>Met de snelle lijn antwoordt een team binnen een paar minuten op je bericht en doet het kleine klussen meteen. Groot werk komt in de volgende run. Het draait in GitHub, op je Claude-abonnement. Zet hem pas aan als het geheim <b>CLAUDE_CODE_OAUTH_TOKEN</b> in GitHub staat.</p>
      <div class="team-regel">
        <div class="tr-naam"><b>Snelle lijn</b><div class="sub">${g.snelle_lijn ? `Aan, hooguit ${g.per_dag} berichten per team per dag` : 'Uit: een team leest je bericht bij de volgende run'}</div></div>
        ${g.snelle_lijn
          ? html`<button class="knop" onClick=${() => zetGithub('snelle_lijn', false, 'Tom zet de snelle lijn uit')}>Uitzetten</button>`
          : html`<button class="knop p" onClick=${() => zetGithub('snelle_lijn', true, 'Tom zet de snelle lijn aan')}>Aanzetten</button>`}
      </div>
      <div class="team-regel">
        <div class="tr-naam"><b>Berichten per team per dag</b><div class="sub">Daarboven wacht een bericht op de volgende run. Zo blijft GitHub binnen de gratis minuten.</div></div>
        <select class="knop" value=${String(g.per_dag)} onChange=${(e) => zetGithub('per_dag', Number(e.target.value), `Tom zet de snelle lijn op ${e.target.value} per dag`)}>
          ${[5, 10, 20, 30].map((n) => html`<option value=${String(n)}>${n}</option>`)}
        </select>
      </div>
      <div class="team-regel">
        <div class="tr-naam"><b>Vaste runs via GitHub</b><div class="sub">${g.vaste_runs ? 'Aan: de vaste runs draaien in GitHub. De geplande taken in Claude staan uit.' : 'Uit: de vaste runs draaien als geplande taak in Claude'}</div></div>
        ${g.vaste_runs
          ? html`<button class="knop" onClick=${() => { if (confirm('De vaste runs terug naar Claude? Zet daarna op claude.ai/code/routines de drie geplande taken weer aan, anders draait een team niet.')) zetGithub('vaste_runs', false, 'Tom zet de vaste runs terug naar Claude'); }}>Terug naar Claude</button>`
          : html`<button class="knop" onClick=${() => { if (confirm('De vaste runs naar GitHub verhuizen? Zet daarna de drie geplande taken in Claude uit.')) zetGithub('vaste_runs', true, 'Tom verhuist de vaste runs naar GitHub'); }}>Naar GitHub</button>`}
      </div>` : null}

      <h2>Op je telefoon</h2>
      <p>Open deze pagina op je telefoon en kies in het menu van de browser <b>Toevoegen aan startscherm</b>. Dan opent de werkplek als een app.</p>
    </div>
  </main>`;
}
