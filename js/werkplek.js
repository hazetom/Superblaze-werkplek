// De werkplek van één team, in de stijl van Slack.

import { useState, useEffect, useRef } from '../vendor/hooks.js';
import { html, Bericht, Md, Teller, Leeg } from './onderdelen.js';
import { Avatar } from './avatars.js';
import { openPerKanaal, kanaalBerichten, logRegels, snelleLijn, viaGithub, kanExtraRun, extraRunVandaag, isKantoor } from './model.js';
import { openVoorTom } from './vandaag-data.js';
import { Kantoor } from './kantoor.js';
import { wanneer, volgendeRun, ritmeTekst, veiligeUrl, runTijd, MAX_BIJLAGE, grootte, zelfdeDag, datum } from './util.js';
import { Concepten } from './concepten.js';
import { Tab, TAB_NAAM } from './tabs.js';
import { Helpers } from './helpers.js';

const KANAAL_UITLEG = {
  updates: 'Wat het team deed. Hier komt geen melding van.',
  vragen: 'Vragen die kunnen wachten. Het team werkt door.',
  besluiten: 'Hier wacht het team op jou. Elke kaart zegt wat er gebeurt als je niets doet.',
  advies: 'De maandelijkse controle van Athena.',
  'te-versturen': 'Concepten van {naam}. Versturen doe je altijd zelf.',
  kansen: 'Kansen met een einddatum.',
  reacties: 'Reacties die je kreeg. Plak ze hier, dan pakt {naam} ze op.',
  aanvragen: 'Interesse of een aanvraag die binnenkwam. Plak hem hier, dan maakt {naam} een voorstel.',
  evenementen: 'Evenementen die muziek zoeken, met de inschrijfdatum.',
  cijfers: 'Het overzicht van de week.',
  content: 'Nieuwe gidsen.',
  weekrapport: 'Elke zondag het overzicht van alle teams.',
  systeem: 'Wat er kapot is of stil bleef.',
  bouwen: 'Vraag de bouwer om een kleine verbetering aan de werkplek of het systeem.',
};

const STATUS = { actief: 'Actief', wacht: 'Wacht', slaapt: 'Slaapt', pauze: 'Gepauzeerd' };

export function Werkplek(ctx) {
  const { model, route } = ctx;
  const team = model.teams[route.team];
  if (isKantoor(team)) return html`<${Kantoor} key=${team.id} team=${team} ctx=${ctx} />`;
  const c = team.cfg;
  const kanalen = c.kanalen?.length ? c.kanalen : ['updates', 'vragen', 'besluiten', 'advies'];
  const tabs = c.tabs || [];
  const toonLijst = !route.kanaal && !route.tab && !route.achter;
  const standaard = kanalen.find((k) => openPerKanaal(team, k) > 0) || kanalen[0];
  const kanaal = route.kanaal || (toonLijst ? standaard : null);

  return html`<div class=${'werkplek' + (toonLijst ? ' toon-lijst' : '')}>
    <${Rail} model=${model} actief=${team.id} />
    <${Zijbalk} team=${team} kanalen=${kanalen} actief=${kanaal} route=${route} model=${model} ctx=${ctx} />
    <section class="werk">
      <${Bovenbalk} team=${team} tabs=${tabs} route=${route} />
      <div class="werk-midden">
        ${route.tab
          ? html`<${Tab} naam=${route.tab} team=${team} ctx=${ctx} />`
          : route.achter
            ? html`<${Achter} soort=${route.achter} team=${team} />`
            : html`<${Kanaal} key=${team.id + kanaal} team=${team} kanaal=${kanaal} ctx=${ctx} />`}
      </div>
    </section>
  </div>`;
}

export function Rail({ model, actief }) {
  return html`<nav class="rail glas" aria-label="Teams">
    <a class="rail-home" href="#/" aria-label="Alle teams" title="Alle teams">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2" fill="#fff"/><rect x="13" y="4" width="7" height="7" rx="2" fill="#fff"/><rect x="4" y="13" width="7" height="7" rx="2" fill="#fff"/><rect x="13" y="13" width="7" height="7" rx="2" fill="#fff"/></svg>
    </a>
    <span class="rail-streep"></span>
    ${model.volgorde.map((id) => {
      const t = model.teams[id];
      const open = openVoorTom(t);
      return html`<a class=${'rail-team' + (id === actief ? ' aan' : '')} href=${`#/t/${id}`} aria-label=${`${t.cfg.naam}, ${t.cfg.project}`} title=${`${t.cfg.naam}, ${t.cfg.project}`} style=${`--kleur:${t.cfg.kleur}`}>
        <${Avatar} team=${id} size=${40} slaapt=${t.cfg.status !== 'actief'} />
        <${Teller} n=${open.totaal} rood=${open.vragen.some((b) => b.soort === 'besluit')} />
      </a>`;
    })}
  </nav>`;
}

function Zijbalk({ team, kanalen, actief, route, model, ctx }) {
  const c = team.cfg;
  const v = c.status === 'actief' ? volgendeRun(c.ritme) : null;
  const athena = model.teams.athena;
  return html`<aside class="zijbalk glas" aria-label="Kanalen">
    <a class="terug mobiel" href="#/">‹ Alle teams</a>
    <div class="zb-kop">
      <${Avatar} team=${team.id} size=${38} slaapt=${c.status !== 'actief'} />
      <div><div class="zb-project">${c.project}</div><div class="zb-sub">${c.rolTekst || `${c.naam} is de teamleider`}</div></div>
    </div>
    <div class="zb-groep">
      <div class="zb-label">KANALEN</div>
      ${kanalen.map((k) => {
        const n = openPerKanaal(team, k);
        return html`<a class=${'zb-kanaal' + (actief === k && !route.tab && !route.achter ? ' aan' : '')} href=${`#/t/${team.id}/k/${k}`}>
          <span class="hekje">#</span><span class="zb-naam">${k}</span><${Teller} n=${n} rood=${k === 'besluiten'} />
        </a>`;
      })}
    </div>
    <div class="zb-groep">
      <div class="zb-label">DIRECT</div>
      <div class="zb-direct"><${Avatar} team=${team.id} size=${22} /><span>${c.naam}</span><span class=${'stip ' + c.status}></span></div>
      ${athena && team.id !== 'athena' ? html`<div class="zb-direct"><${Avatar} team="athena" size=${22} slaapt=${athena.cfg.status !== 'actief'} /><span>Athena</span><span class="zb-klein">${athena.cfg.status === 'actief' ? 'controle' : 'slaapt'}</span></div>` : null}
    </div>
    <${Helpers} team=${team} teksten=${model.teksten} />
    <div class="zb-groep">
      <div class="zb-label">ACHTER DE SCHERMEN</div>
      ${[['logboek', 'Logboek'], ['stand', 'Stand van zaken'], ['besluiten', 'Besluiten']].map(([id, naam]) => html`
        <a class=${'zb-achter' + (route.achter === id ? ' aan' : '')} href=${`#/t/${team.id}/achter/${id}`}>${naam}</a>`)}
    </div>
    <div class="zb-status">
      <div class="zb-status-kop"><span class=${'stip ' + c.status}></span>${STATUS[c.status] || c.status}${c.model ? html`<span class="zb-klein">${c.model}</span>` : null}</div>
      <div class="zb-status-tekst">${c.status === 'actief' ? (v ? `Volgende run ${runTijd(v)}` : 'Geen vaste run') : (c.statustekst || '')}</div>
      <div class="zb-status-tekst">Ritme: ${ritmeTekst(c.ritme)}</div>
      <${NuAanDeSlag} team=${team} ctx=${ctx} />
    </div>
  </aside>`;
}

// Eén extra run per dag. De werkplek zet een verzoek in het postvak, een GitHub Action start de taak.
export function NuAanDeSlag({ team, ctx }) {
  const c = team.cfg;
  const [zeker, setZeker] = useState(false);
  const [bezig, setBezig] = useState(false);
  useEffect(() => {
    if (!zeker) return undefined;
    const t = setTimeout(() => setZeker(false), 6000);
    return () => clearTimeout(t);
  }, [zeker]);
  if (!kanExtraRun(team, ctx.model)) return null;
  const vandaag = extraRunVandaag(team);
  if (vandaag) {
    return html`<div class="nu-start-klaar">Extra run gevraagd ${wanneer(vandaag.datum)}. Morgen kan het weer.</div>`;
  }
  const druk = async () => {
    if (!zeker) { setZeker(true); return; }
    setBezig(true);
    try {
      await ctx.schrijfPostvak(team.id, { soort: 'start', tekst: 'Tom vroeg om een extra run.' },
        `Tom vraagt ${c.naam} om nu aan de slag te gaan`, [], `Gevraagd. ${c.naam} start binnen een paar minuten.`);
    } catch (e) {
      /* de melding staat al op het scherm */
    } finally {
      setBezig(false);
      setZeker(false);
    }
  };
  return html`<div class="nu-start">
    <button type="button" class=${'knop' + (zeker ? ' p' : '')} disabled=${bezig} onClick=${druk}>${bezig ? 'Bezig…' : zeker ? 'Zeker? Druk nog een keer' : 'Nu aan de slag'}</button>
    <div class="zb-klein">Een extra run, hooguit één per dag.</div>
  </div>`;
}

function Bovenbalk({ team, tabs, route }) {
  const c = team.cfg;
  const link = c.link && veiligeUrl(c.link.url);
  const opKanaal = !route.tab;
  return html`<div class="bovenbalk">
    <a class="terug mobiel" href=${`#/t/${team.id}`}>‹ ${c.project}</a>
    ${tabs.length ? html`<div class="tabs glas" role="tablist" aria-label="Onderdelen">
      <a role="tab" aria-selected=${opKanaal} class=${opKanaal ? 'aan' : ''} href=${`#/t/${team.id}/k/${route.kanaal || (c.kanalen || ['updates'])[0]}`}>Kanalen</a>
      ${tabs.map((t) => html`<a role="tab" aria-selected=${route.tab === t} class=${route.tab === t ? 'aan' : ''} href=${`#/t/${team.id}/tab/${t}`}>${TAB_NAAM[t] || t}</a>`)}
    </div>` : html`<span></span>`}
    <div class="bovenbalk-rechts">
      ${link ? html`<a class="pil" href=${link} target="_blank" rel="noopener noreferrer">${c.link.label} ↗</a>` : null}
      <span class=${'pil status ' + c.status}><span class=${'stip ' + c.status}></span>${STATUS[c.status] || c.status}</span>
    </div>
  </div>`;
}

function Kanaal({ team, kanaal, ctx }) {
  const c = team.cfg;
  const lijst = kanaalBerichten(team, kanaal);
  const ref = useRef(null);
  const leest = ctx.wacht?.[team.id];
  useEffect(() => {
    if (ref.current && kanaal !== 'te-versturen') ref.current.scrollTop = ref.current.scrollHeight;
  }, [kanaal, lijst.length, Boolean(leest)]);
  const uitleg = (KANAAL_UITLEG[kanaal] || '').replace('{naam}', c.naam);

  return html`<main class="kanaal glas">
    <div class="kanaal-kop">
      <a class="terug mobiel" href=${`#/t/${team.id}`}>‹</a>
      <div><div class="kanaal-naam"># ${kanaal}</div>${uitleg ? html`<div class="kanaal-uitleg">${uitleg}</div>` : null}</div>
    </div>
    <div class="berichten" ref=${ref}>
      ${kanaal === 'te-versturen'
        ? html`${lijst.map((b) => html`<${Bericht} team=${team} b=${b} ctx=${ctx} />`)}<${Concepten} team=${team} ctx=${ctx} />`
        : lijst.length
          ? lijst.map((b) => html`<${Bericht} team=${team} b=${b} ctx=${ctx} />`)
          : html`<${LeegKanaal} team=${team} kanaal=${kanaal} ctx=${ctx} />`}
      ${leest ? html`<div class="leest" role="status"><${Avatar} team=${team.id} size=${26} /><span>${c.naam} leest het</span><span class="puntjes" aria-hidden="true"><i></i><i></i><i></i></span></div>` : null}
    </div>
    <${Schrijfvak} team=${team} kanaal=${kanaal} ctx=${ctx} />
  </main>`;
}

function LeegKanaal({ team, kanaal, ctx }) {
  const c = team.cfg;
  if (kanaal === 'advies') {
    const a = ctx.model.teams.athena;
    if (!a || a.cfg.status !== 'actief') {
      return html`<${Leeg} titel="Athena slaapt nog" tekst="Ze start pas als het team vier weken echte cijfers heeft, en alleen als jij dat zegt." />`;
    }
    if (team.id === 'athena') return html`<${Leeg} titel="Haar advies staat bij het team" tekst="Athena zet haar punten in #advies van het team dat ze controleert, nu Iris." />`;
  }
  if (c.status === 'wacht') return html`<${Leeg} titel=${`${c.naam} wacht`} tekst=${c.statustekst || 'Het team draait nog niet.'} />`;
  if (c.status === 'slaapt') return html`<${Leeg} titel=${`${c.naam} slaapt`} tekst=${c.statustekst || ''} />`;
  return html`<${Leeg} titel="Nog niets hier" tekst=${`${c.naam} zet hier iets neer zodra er iets is.`} />`;
}

// gewoon: zonder de naam van het kanaal, voor een team waar Tom de kanalen niet ziet.
export function Schrijfvak({ team, kanaal, ctx, gewoon = false }) {
  const [tekst, setTekst] = useState('');
  const [bestanden, setBestanden] = useState([]);
  const [bezig, setBezig] = useState(false);
  const kiezer = useRef(null);
  const vak = useRef(null);
  const c = team.cfg;
  const v = c.status === 'actief' ? volgendeRun(c.ritme) : null;
  const snel = snelleLijn(ctx.model, team.id);
  const kan = (tekst.trim() || bestanden.length) && !bezig;

  const kies = (e) => {
    const nieuw = Array.from(e.target.files || []);
    e.target.value = '';
    const teGroot = nieuw.filter((f) => f.size > MAX_BIJLAGE);
    if (teGroot.length) ctx.toon(`${teGroot.map((f) => f.name).join(', ')} is groter dan 5 MB en gaat niet mee.`, 'fout');
    const ok = nieuw.filter((f) => f.size <= MAX_BIJLAGE && f.size > 0);
    setBestanden((oud) => [...oud, ...ok.filter((f) => !oud.some((o) => o.name === f.name && o.size === f.size))].slice(0, 10));
  };

  const stuur = async () => {
    if (!kan) return;
    const t = tekst.trim();
    setBezig(true);
    try {
      const inhoud = { soort: 'bericht', kanaal, tekst: t || (bestanden.length === 1 ? 'Bijlage meegestuurd.' : 'Bijlagen meegestuurd.') };
      await ctx.schrijfPostvak(team.id, inhoud, `Tom aan ${c.naam} in #${kanaal}`, bestanden);
      setTekst('');
      setBestanden([]);
      if (vak.current) vak.current.style.height = '';
    } catch (e) {
      /* de melding staat al op het scherm */
    } finally {
      setBezig(false);
    }
  };
  const toets = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) stuur();
  };
  return html`<div class="schrijfvak">
    ${bestanden.length ? html`<div class="bijlage-lijst">${bestanden.map((f, i) => html`
      <span class="bijlage-chip">${f.name} <span class="zb-klein">${grootte(f.size)}</span>
        <button type="button" class="chip-weg" aria-label=${`${f.name} weghalen`} disabled=${bezig} onClick=${() => setBestanden(bestanden.filter((_, j) => j !== i))}>×</button>
      </span>`)}</div>` : null}
    <div class="schrijfvak-rij">
      <button type="button" class="knop rond-knop" title="Bestand meesturen, tot 5 MB" aria-label="Bestand meesturen" disabled=${bezig} onClick=${() => kiezer.current?.click()}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M16.5 6.5 8.4 14.6a2 2 0 0 0 2.8 2.8l8.1-8.1a4 4 0 0 0-5.7-5.7L5.5 11.7a6 6 0 0 0 8.5 8.5l6.4-6.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <input ref=${kiezer} type="file" multiple hidden onChange=${kies} />
      <textarea ref=${vak} rows="1" placeholder=${gewoon ? `Bericht aan ${c.naam}` : `Bericht aan ${c.naam} in #${kanaal}`} value=${tekst}
        onInput=${(e) => { setTekst(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px'; }}
        onKeyDown=${toets} aria-label=${`Bericht aan ${c.naam}`}></textarea>
      <button class="knop p" disabled=${!kan} onClick=${stuur}>${bezig ? (bestanden.length ? 'Uploaden…' : '…') : 'Stuur'}</button>
    </div>
    <div class="schrijfvak-hint">${snel.aan
      ? (team.id === 'bouwer' ? 'De bouwer pakt het meteen op. Een kleine wijziging staat meestal binnen een kwartier live.' : `${c.naam} antwoordt binnen een paar minuten en doet kleine klussen meteen. Groot werk komt in de volgende run.`)
      : team.id === 'bouwer'
        ? 'De bouwer pakt dit op zodra de snelle lijn aan staat, onder Instellingen.'
      : snel.vol
        ? `Vandaag gingen er al ${snel.g.per_dag} berichten via de snelle lijn. ${c.naam} leest dit bij de volgende run.`
        : c.status === 'actief'
      ? (v ? `${c.naam} leest dit bij de volgende run: ${runTijd(v)}. Het is post, geen chat.` : `${c.naam} leest dit bij de volgende run.`)
      : `${c.naam} draait nu niet. Het bericht staat klaar voor de volgende run.`}</div>
  </div>`;
}

export function Achter({ soort, team }) {
  const titel = { logboek: 'Logboek', stand: 'Stand van zaken', besluiten: 'Besluiten' }[soort] || soort;
  let inhoud;
  if (soort === 'logboek') {
    const regels = logRegels(team);
    inhoud = regels.length
      ? html`<ol class="logboek">${regels.map((r) => {
          const link = veiligeUrl(r.link);
          return html`<li><span class="tijd">${wanneer(r.datum)}</span><span>${r.tekst}</span>${link ? html`<a href=${link} target="_blank" rel="noopener noreferrer">run</a>` : null}</li>`;
        })}</ol>`
      : team.logboek.trim() ? html`<${Md} tekst=${team.logboek} />` : html`<${Leeg} titel="Nog geen runs" tekst="Na elke run komt hier één regel." />`;
  } else {
    const tekst = soort === 'stand' ? team.stand : team.besluiten;
    inhoud = tekst.trim() ? html`<${Md} tekst=${tekst} />` : html`<${Leeg} titel="Nog leeg" />`;
  }
  return html`<main class="kanaal glas">
    <div class="kanaal-kop">
      <a class="terug mobiel" href=${`#/t/${team.id}`}>‹</a>
      <div><div class="kanaal-naam">${titel}</div><div class="kanaal-uitleg">Wat ${team.cfg.naam} zelf bijhoudt. Alleen lezen.</div></div>
    </div>
    <div class="berichten lees">${inhoud}</div>
  </main>`;
}
