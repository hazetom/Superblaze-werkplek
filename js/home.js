// Home: een tegel per team en rechts wat er op Tom wacht.

import { html, Ring, Teller, Bericht, Md } from './onderdelen.js';
import { Avatar } from './avatars.js';
import { openItems, doelVan, weekrapport, verbruik, laatsteRun, isKantoor } from './model.js';
import { openVoorTom } from './vandaag-data.js';
import { begroeting, dagNaam, weekNummer, wanneer, volgendeRun, meervoud, runTijd } from './util.js';

const STATUS_TEKST = { actief: 'Actief', wacht: 'Wacht', slaapt: 'Slaapt', pauze: 'Gepauzeerd' };

export function Home(ctx) {
  const { model, laden, herlaad } = ctx;
  const nu = new Date();
  const teams = model.volgorde.map((id) => model.teams[id]);
  const tegels = teams.filter((t) => t.cfg.toon_op_home !== false && t.id !== 'athena');
  const athena = model.teams.athena;
  const v = verbruik(model);
  const datumTekst = `${dagNaam(nu).replace(/^./, (c) => c.toUpperCase())} ${nu.getDate()} ${nu.toLocaleDateString('nl-NL', { month: 'long' })} · week ${weekNummer(nu)}`;

  return html`<div class="home">
    <section class="home-hoofd">
      <header class="home-kop">
        <div>
          <div class="sub">${datumTekst}</div>
          <h1>${begroeting(nu)}, Tom</h1>
        </div>
        <div class="kop-rechts">
          <a class="pil" href="#/t/max/tab/taart" title="Verbruik van je Claude Max deze week">
            <${Avatar} team="max" size=${28} />
            <span class="lang">${v ? `${v.procent}% van je week gebruikt` : 'Verbruik nog niet ingevuld'}</span>
            <span class="kort">${v ? `${v.procent}%` : '?'}</span>
          </a>
          <button class="pil rond" onClick=${() => herlaad()} aria-label="Vernieuwen" title="Vernieuwen">${laden ? '…' : '↻'}</button>
          <a class="pil rond" href="#/instellingen" aria-label="Instellingen" title="Instellingen">⚙</a>
        </div>
      </header>
      <div class="tegels">
        ${tegels.map((t) => html`<${Tegel} team=${t} />`)}
        ${athena ? html`<a class="tegel klein glas" href="#/t/athena">
          <div class="tegel-kop"><${Avatar} team="athena" size=${38} slaapt=${athena.cfg.status !== 'actief'} />
            <div class="tegel-naam"><div class="naam">Athena</div><div class="proj">Controle, eens per maand</div></div></div>
          <div class="tegel-status">${athena.cfg.statustekst || STATUS_TEKST[athena.cfg.status]}</div>
        </a>` : null}
      </div>
    </section>
    <${Postvak} ...${ctx} />
  </div>`;
}

function Tegel({ team }) {
  const c = team.cfg;
  const open = openVoorTom(team);
  const rood = open.vragen.some((b) => b.soort === 'besluit');
  const doel = doelVan(team);
  const actief = c.status === 'actief';
  const v = actief ? volgendeRun(c.ritme) : null;
  const laatste = laatsteRun(team);
  const pct = doel && doel.streef ? (Number(doel.huidig) / Number(doel.streef)) * 100 : null;
  return html`<a class=${'tegel glas' + (actief ? '' : ' rust')} href=${`#/t/${team.id}`} style=${`--kleur:${c.kleur}`}>
    <span class="tegel-gloed" style=${`background:${c.kleur}`}></span>
    <div class="tegel-kop">
      <${Avatar} team=${team.id} size=${40} slaapt=${!actief} />
      <div class="tegel-naam"><div class="naam">${c.naam}</div><div class="proj">${c.project}${c.taart ? ` · ${c.taart}% van de taart` : ''}</div></div>
      <${Teller} n=${open.totaal} rood=${rood} />
    </div>
    <div class="tegel-midden">
      ${doel
        ? html`<div><div class="getal">${doel.huidig}</div><div class="eenheid">${doel.label}</div></div>
            <${Ring} pct=${pct} kleur=${c.kleur} label=${`${doel.huidig} van ${doel.streef}`} />`
        : html`<div><div class="getal klein">${STATUS_TEKST[c.status] || c.status}</div><div class="eenheid">${c.statustekst || (actief ? 'Nog geen cijfers' : '')}</div></div>`}
    </div>
    <div class="tegel-voet">
      ${doel ? html`<span>Streefdoel: ${doel.streef} ${doel.label}${doel.wanneer ? `, ${doel.wanneer}` : ''}</span>` : null}
      ${actief ? html`<span>${v ? `Volgende run ${runTijd(v)}` : 'Geen vaste run'}${laatste ? ` · laatste ${wanneer(laatste.datum)}` : ''}</span>` : null}
      ${!actief && doel ? html`<span class="tegel-wacht">${STATUS_TEKST[c.status] || c.status}${c.statustekst ? `: ${c.statustekst}` : ''}</span>` : null}
    </div>
  </a>`;
}

function Postvak(ctx) {
  const { model } = ctx;
  const rapport = weekrapport(model);
  const teams = model.volgorde.map((id) => model.teams[id]);
  const vragen = teams.flatMap((t) => openItems(t).vragen.map((b) => ({ t, b })))
    .sort((a, z) => (a.b.soort === 'besluit' ? -1 : 0) - (z.b.soort === 'besluit' ? -1 : 0) || new Date(a.b.datum) - new Date(z.b.datum));
  const concepten = teams.map((t) => ({ t, n: openItems(t).concepten.length })).filter((x) => x.n);
  const totaal = vragen.length + concepten.reduce((s, x) => s + x.n, 0);
  const fouten = model.fouten || [];

  return html`<aside class="postvak glas" aria-label="Wat op je wacht">
    ${rapport ? html`<a class="rapport-kaart" href="#/t/max/k/weekrapport">
      <div class="rk-kop"><${Avatar} team="max" size=${30} /><span>Weekrapport, ${wanneer(rapport.datum)}</span></div>
      <div class="rk-tekst">${rapport.titel || 'Je weekrapport staat klaar'}</div>
    </a>` : null}
    <div class="postvak-kop"><h2>Voor jou</h2><span class="sub">${totaal ? `${totaal} open` : 'Niets open'}</span></div>
    ${concepten.map(({ t, n }) => html`<a class="regel-link" href=${isKantoor(t) ? `#/t/${t.id}` : `#/t/${t.id}/k/te-versturen`}>
      <${Avatar} team=${t.id} size=${30} />
      <div><div class="regel-label">TE VERSTUREN · ${t.cfg.naam.toUpperCase()}</div><div class="regel-titel">${meervoud(n, 'concept staat', 'concepten staan')} klaar</div></div>
    </a>`)}
    ${vragen.map(({ t, b }) => html`<div class=${'postvak-item' + (b.soort === 'besluit' ? ' urgent' : '')}>
      <${Bericht} team=${t} b=${b} ctx=${ctx} toonTeam=${true} />
    </div>`)}
    ${!totaal ? html`<p class="rustig">Niets wacht op je. De teams werken door.</p>` : null}
    ${fouten.length ? html`<details class="fouten"><summary>${meervoud(fouten.length, 'bestand klopt', 'bestanden kloppen')} niet</summary>
      <ul>${fouten.map((f) => html`<li>${f}</li>`)}</ul><p>De app slaat ze over. Het team dat ze schreef, ziet dit ook bij zijn controle.</p></details>` : null}
  </aside>`;
}

export { Md };
