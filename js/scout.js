// Het tabblad Scoutrapport van Groovy: elke week de plekken die hij koos, met hooguit drie uitgelicht.
// De app schrijft alleen in het postvak, net als de kaart.

import { useState, useMemo, useEffect, useRef } from '../vendor/hooks.js';
import { html, Leeg, PaginaKnop } from './onderdelen.js';
import { maakPlekken, soortNaam, kmTekst } from './kaart-data.js';
import { ConceptTaak } from './plek-taak.js';
import { veiligeUrl, volgendeRun, dagNaam, datum, langeDatum, runTijd, wanneer } from './util.js';
import { conceptStatus, CONCEPT_KLAAR, kanExtraRun, extraRunVandaag } from './model.js';
import { KANAAL, segmentVan, TINTEN, conceptVan, keuzeVan, telKanalen, lijstVan, weekNr } from './scout-data.js';

const hoofd = (t) => (t ? String(t)[0].toUpperCase() + String(t).slice(1) : t);
const tijdFmt = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });
const naarWeek = (team, week) => `#/t/${team.id}/tab/scoutrapport/${week}`;
const naarPlek = (team, week, id) => `${naarWeek(team, week)}/${encodeURIComponent(id)}`;

export function Scoutrapport({ team, ctx }) {
  const sub = ctx.route.sub || [];
  const plekken = useMemo(() => new Map(maakPlekken(team).map((p) => [p.id, p])), [team]);
  const rapporten = team.scout || [];
  const ref = useRef(null);
  const rapport = rapporten.find((r) => r.week === sub[0]) || rapporten[0];
  const plekId = sub[1] ? decodeURIComponent(sub[1]) : null;
  const uitgelicht = rapport ? (rapport.uitgelicht || []).filter((u) => u && u.id) : [];
  const u = plekId ? uitgelicht.find((x) => x.id === plekId) : null;

  // Een andere week of plek begint bovenaan.
  useEffect(() => { ref.current?.scrollTo?.({ top: 0 }); }, [rapport?.week, plekId]);

  let inhoud;
  if (!rapport) {
    const run = volgendeRun(team.cfg.ritme);
    inhoud = html`<div class="sc-binnen"><${Leeg} titel="Nog geen scoutrapport"
      tekst=${`${team.cfg.naam} maakt ${run ? dagNaam(run) : 'bij zijn volgende run'} zijn eerste scoutrapport. Daarin licht hij de beste plekken van de week uit, met foto's en wat je kunt verwachten.`} /></div>`;
  } else if (u) {
    inhoud = html`<${PlekPagina} team=${team} ctx=${ctx} rapport=${rapport} u=${u} p=${plekken.get(u.id)} lijst=${uitgelicht} />`;
  } else {
    inhoud = html`<${WeekPagina} team=${team} ctx=${ctx} rapport=${rapport} rapporten=${rapporten} plekken=${plekken} uitgelicht=${uitgelicht} />`;
  }
  return html`<main class="scout glas" ref=${ref}>${inhoud}</main>`;
}

// ---------- de week ----------

function WeekPagina({ team, ctx, rapport, rapporten, plekken, uitgelicht }) {
  const overig = (rapport.overig || []).filter((o) => o && o.id);
  const n = telKanalen(rapport);
  const d = datum(rapport.datum);
  const tegels = [
    [uitgelicht.length + overig.length, 'plekken gekozen'],
    [uitgelicht.length, 'uitgelicht'],
    [n.mail, n.mail === 1 ? 'mail' : 'mails'],
    [n.formulier, n.formulier === 1 ? 'formulier' : 'formulieren'],
    [n.dm, n.dm === 1 ? 'DM' : "DM's"],
  ];
  return html`<div class="sc-binnen">
    <section class="sc-kop">
      <div class="sc-kop-tekst">
        <div class="sc-pillen">
          <span class="sc-pil oranje">Scoutrapport week ${weekNr(rapport.week)}</span>
          ${d ? html`<span class="sc-pil">${langeDatum(d)} ${d.getFullYear()}</span>` : null}
          ${rapporten.length > 1 ? html`<label class="sc-weekkeus"><span class="sr">Kies een week</span>
            <select value=${rapport.week} aria-label="Kies een week" onChange=${(e) => { location.hash = naarWeek(team, e.target.value); }}>
              ${rapporten.map((r, i) => html`<option value=${r.week}>Week ${weekNr(r.week)}${i === 0 ? ' (nieuwste)' : ''}</option>`)}
            </select></label>` : null}
        </div>
        <h1 class="sc-titel">${rapport.titel || `Scoutrapport week ${weekNr(rapport.week)}`}</h1>
        ${rapport.inleiding ? html`<p class="sc-inleiding">${rapport.inleiding}</p>` : null}
        <div class="sc-meta">${team.cfg.naam}${team.cfg.model ? ` · ${team.cfg.model}` : ''}${d ? ` · geschreven om ${tijdFmt.format(d)}` : ''}</div>
      </div>
      <div class="sc-tegels">
        ${tegels.map(([getal, label]) => html`<div class="sc-tegel"><div class="sc-tegel-getal">${getal}</div><div class="sc-tegel-label">${label}</div></div>`)}
      </div>
    </section>

    ${uitgelicht.length ? html`<section class="sc-sectie" aria-label="Uitgelicht">
      <h2 class="sc-h2">Uitgelicht</h2>
      <div class="sc-kaarten">
        ${uitgelicht.map((u) => html`<${UitgelichtKaart} key=${u.id} team=${team} ctx=${ctx} rapport=${rapport} u=${u} p=${plekken.get(u.id)} />`)}
      </div>
    </section>` : null}

    <div class="sc-onder">
      ${overig.length ? html`<section class="sc-sectie sc-overig-sectie" aria-label="Ook gekozen deze week">
        <h2 class="sc-h2">Ook gekozen deze week</h2>
        <ul class="sc-overig">
          ${overig.map((o) => html`<${OverigRij} key=${o.id} team=${team} ctx=${ctx} o=${o} p=${plekken.get(o.id)} />`)}
        </ul>
      </section>` : null}
      ${rapport.hoe_ik_koos ? html`<section class="sc-sectie sc-hoe" aria-label="Hoe ik koos">
        <h2 class="sc-h2">Hoe ik koos</h2>
        <div class="sc-blok"><p>${rapport.hoe_ik_koos}</p></div>
      </section>` : null}
    </div>

    <${NuUitvoeren} team=${team} ctx=${ctx} rapport=${rapport} plekken=${plekken} uitgelicht=${uitgelicht} overig=${overig} />
  </div>`;
}

// Onderaan de week: hoeveel keuzes op het team wachten, en een extra run om ze nu op te laten pakken.
// Het is dezelfde extra run als "Nu aan de slag" (soort start in het postvak), dus ook hooguit één per dag.
function NuUitvoeren({ team, ctx, rapport, plekken, uitgelicht, overig }) {
  const [zeker, setZeker] = useState(false);
  const [bezig, setBezig] = useState(false);
  useEffect(() => {
    if (!zeker) return undefined;
    const t = setTimeout(() => setZeker(false), 6000);
    return () => clearTimeout(t);
  }, [zeker]);
  const naam = team.cfg.naam;
  const open = [...uitgelicht, ...overig].filter((x) => {
    const k = keuzeVan(team, plekken.get(x.id), rapport, conceptVan(team, x.concept));
    return k && k.wacht;
  }).length;
  const kan = kanExtraRun(team, ctx.model);
  const start = extraRunVandaag(team);
  const bezigMetRun = start && !team.verwerkt?.[start.id];
  const run = team.cfg.status === 'actief' ? volgendeRun(team.cfg.ritme) : null;
  const volgende = `de volgende run${run ? `, ${runTijd(run)}` : ''}`;
  const geenConcepten = uitgelicht.length > 0 && uitgelicht.every((u) => !u.concept);

  let uitleg;
  if (bezigMetRun) uitleg = `${naam} is aan de slag met een extra run, gevraagd ${wanneer(start.datum)}. Wat je daarna nog kiest, pakt hij op bij ${volgende}.`;
  else if (start) uitleg = `De extra run van vandaag is al gedaan. Nieuwe keuzes pakt ${naam} op bij ${volgende}. Morgen kan Nu uitvoeren weer.`;
  else if (open) uitleg = `${naam} pakt ${open === 1 ? 'hem' : 'ze'} op bij ${volgende}.${kan ? ' Kan het niet wachten? Nu uitvoeren zet hem binnen een paar minuten aan het werk.' : ''}`;
  else uitleg = `Kies bij de plekken hierboven Doen, Anders of Overslaan.${kan ? ` Daarna zet je ${naam} hier meteen aan het werk.` : ''}`;

  const druk = async () => {
    if (!zeker) { setZeker(true); return; }
    setBezig(true);
    try {
      await ctx.schrijfPostvak(team.id,
        { soort: 'start', tekst: `Tom drukte op Nu uitvoeren in het scoutrapport van week ${weekNr(rapport.week)}, met ${open} ${open === 1 ? 'keuze' : 'keuzes'}.` },
        `Tom: Nu uitvoeren (scoutrapport ${rapport.week})`, [], `Gevraagd. ${naam} start binnen een paar minuten.`);
    } catch (e) {
      /* de melding staat al op het scherm */
    } finally {
      setBezig(false);
      setZeker(false);
    }
  };

  return html`<section class="sc-uitvoeren" aria-label="Nu uitvoeren">
    <div class="sc-uitvoeren-tekst">
      <h2 class="sc-h2">${open ? `${open} ${open === 1 ? 'keuze wacht' : 'keuzes wachten'} op ${naam}` : bezigMetRun ? `${naam} is aan de slag` : 'Nog geen keuzes'}</h2>
      <p>${uitleg}</p>
      ${geenConcepten ? html`<p class="sc-sub">In dit rapport staan nog geen concepten. Doen zet een plek bovenaan bij ${naam}; het bericht zelf komt pas als hij weer concepten schrijft (zie de inleiding).</p>` : null}
    </div>
    ${kan && !start ? html`<div class="sc-uitvoeren-knop">
      <button type="button" class="knop groen" disabled=${bezig || !open} onClick=${druk}>${bezig ? 'Bezig…' : zeker ? 'Zeker? Druk nog een keer' : 'Nu uitvoeren'}</button>
      <div class="sc-sub">Een extra run, hooguit één per dag.</div>
    </div>` : null}
  </section>`;
}

function Pillen({ p, u, lang }) {
  const seg = segmentVan(p?.segment);
  return html`<div class="sc-pillen klein">
    ${p?.tier ? html`<span class="sc-pil donker">${p.tier}-plek</span>` : null}
    ${seg.l ? html`<span class="sc-pil" style=${`background:${seg.bg};color:${seg.t}`}>${seg.l}</span>` : null}
    ${lang && p?.live === 'ja' ? html`<span class="sc-pil">Heeft al live muziek</span>` : null}
    ${p?.km != null && p.km >= 1 ? html`<span class="sc-pil">${kmTekst(p.km)}${lang ? ' van Apeldoorn' : ''}</span>` : null}
  </div>`;
}

function Kans({ u }) {
  const n = Math.max(0, Math.min(5, Number(u.kans) || 0));
  return html`<div class="sc-kans" role="img" aria-label=${`Kans ${n} van 5${u.kans_woord ? `, ${u.kans_woord}` : ''}`}>
    ${[1, 2, 3, 4, 5].map((i) => html`<span class=${i <= n ? 'aan' : ''}></span>`)}
    ${u.kans_woord ? html`<b>${u.kans_woord}</b>` : null}
  </div>`;
}

function UitgelichtKaart({ team, ctx, rapport, u, p }) {
  const naam = p?.naam || u.id;
  return html`<article class="sc-kaart">
    <${FotoStrook} fotos=${u.fotos} plek=${p} naam=${naam} soort="kaart" />
    <div class="sc-kaart-body">
      <${Pillen} p=${p} u=${u} />
      <div>
        <h3 class="sc-naam">${naam}</h3>
        <div class="sc-sub">${[soortNaam(p?.soort), p?.plaats].filter(Boolean).join(' · ')}</div>
      </div>
      ${u.omschrijving ? html`<p class="sc-tekst">${u.omschrijving}</p>` : null}
      ${u.waarom_nu ? html`<div class="sc-waarom"><strong>Waarom nu</strong><div>${u.waarom_nu}</div></div>` : null}
      <div class="sc-feiten">
        <div><div class="sc-label">Kans</div><${Kans} u=${u} /></div>
        <div><div class="sc-label">Mijn voorstel</div><div class="sc-voorstel">${KANAAL[u.kanaal]?.lang || u.kanaal}</div>
          ${u.kanaal_reden ? html`<div class="sc-sub">${u.kanaal_reden}</div>` : null}</div>
      </div>
      <${Keuze} team=${team} ctx=${ctx} rapport=${rapport} u=${u} p=${p} naam=${naam}
        hele=${naarPlek(team, rapport.week, u.id)} />
    </div>
  </article>`;
}

function OverigRij({ team, ctx, o, p }) {
  const [open, setOpen] = useState(false);
  const c = conceptVan(team, o.concept);
  const naam = p?.naam || o.id;
  const id = `sc-concept-${o.id}`;
  return html`<li class="sc-rij">
    <div class="sc-rij-hoofd">
      <span class="sc-tier">${p?.tier || ''}</span>
      <div class="sc-rij-naam">
        <b>${naam}</b>
        <span class="sc-sub">${[soortNaam(p?.soort), p?.plaats, p?.km != null && p.km >= 1 ? kmTekst(p.km) : ''].filter(Boolean).join(' · ')}${o.kanaal && KANAAL[o.kanaal] ? ` · ${KANAAL[o.kanaal].lang.toLowerCase()}` : ''}</span>
      </div>
      <div class="sc-rij-reden">${o.reden}</div>
      <div class="sc-rij-actie">${c
        ? html`<button type="button" class="sc-link" aria-expanded=${open} aria-controls=${id} onClick=${() => setOpen(!open)}>${open ? 'Sluit concept' : 'Concept bekijken'}</button>`
        : html`<span class="sc-volgt">concept volgt</span>`}</div>
    </div>
    ${open && c ? html`<div class="sc-rij-taak" id=${id}><${ConceptTaak} team=${team} ctx=${ctx} c=${c} plekNaam=${naam} email=${p?.email} /></div>` : null}
  </li>`;
}

// ---------- foto's ----------

function tintVan(naam, i) {
  let h = 0;
  for (const ch of String(naam)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTEN[(h + i) % TINTEN.length];
}

function Foto({ f, naam, reserve, i, klasse = '' }) {
  const [kapot, setKapot] = useState(false);
  const url = f && typeof f.url === 'string' && f.url.startsWith('https://') ? veiligeUrl(f.url) : null;
  const tekst = (f && f.onderschrift) || reserve;
  if (!url || kapot) {
    const [bg, kleur] = tintVan(naam, i);
    return html`<div class=${`sc-foto tint ${klasse}`} style=${`background:${bg};color:${kleur}`}>${tekst ? html`<span>${tekst}</span>` : null}</div>`;
  }
  return html`<figure class=${`sc-foto ${klasse}`}>
    <img src=${url} alt=${f.onderschrift || `Foto van ${naam}`} loading="lazy" decoding="async" referrerpolicy="no-referrer" onError=${() => setKapot(true)} />
    ${f.onderschrift ? html`<figcaption>${f.onderschrift}</figcaption>` : null}
  </figure>`;
}

function FotoStrook({ fotos, plek, naam, soort }) {
  const lijst = Array.isArray(fotos) ? fotos.filter((f) => f && f.url).slice(0, soort === 'kaart' ? 4 : 5) : [];
  const reserve = soortNaam(plek?.soort);
  if (!lijst.length) {
    return html`<div class=${`sc-strook ${soort} geen`}><${Foto} f=${null} naam=${naam} reserve=${reserve} i=${0} klasse="groot" /></div>`;
  }
  return html`<div class=${`sc-strook ${soort} n${lijst.length}`}>
    ${lijst.map((f, i) => html`<${Foto} key=${f.url} f=${f} naam=${naam} reserve=${i ? '' : reserve} i=${i} klasse=${i === 0 ? 'groot' : ''} />`)}
  </div>`;
}

// ---------- Doen, Anders en Overslaan ----------

const KEUZE_TEKST = {
  verstuurd: () => 'Je hebt het bericht verstuurd.',
  niet: () => 'Je verstuurt dit concept niet.',
  benaderen: () => 'Je koos Doen. Groovy schrijft een bericht.',
  overslaan: () => 'Je slaat deze plek over.',
  anders: (k) => `Je wilt het anders${k.tekst ? `: "${k.tekst}"` : '.'}`,
};

// Wanneer het team een keuze oppakt: in de extra run die nu loopt, of in de volgende.
function wanneerOpgepakt(team, ctx) {
  const naam = team.cfg.naam;
  const start = extraRunVandaag(team);
  if (start && !team.verwerkt?.[start.id]) return `${naam} is nu aan de slag met een extra run.`;
  const run = team.cfg.status === 'actief' ? volgendeRun(team.cfg.ritme) : null;
  const eerder = kanExtraRun(team, ctx.model) && !start ? ', of eerder met Nu uitvoeren onderaan het rapport' : '';
  return `${naam} pakt dit op bij de volgende run${run ? `, ${runTijd(run)}` : ''}${eerder}.`;
}

function Keuze({ team, ctx, rapport, u, p, naam, hele, groot, opDoen }) {
  const [paneel, setPaneel] = useState(null); // 'doen' | 'anders'
  const [tekst, setTekst] = useState('');
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState(null);
  const c = conceptVan(team, u.concept);
  const klaar = Boolean(c) && conceptStatus(team, c).status === CONCEPT_KLAAR;
  const k = keuzeVan(team, p, rapport, c);
  // Verwerkte Doen of Anders met een concept dat klaarligt: dan kan Tom weer kiezen.
  const toonKeuze = k && !(['anders', 'benaderen'].includes(k.soort) && !k.wacht && klaar);

  const schrijf = async (actie, extra = {}, klaarTekst) => {
    setBezig(true);
    try {
      await ctx.schrijfPostvak(team.id, { soort: 'plek', contact: u.id, actie, waarde: '', week: rapport.week, ...extra },
        `Tom: ${actie}${extra.waarde ? ` ${extra.waarde}` : ''} (${naam}, scoutrapport ${rapport.week})`, [], `Opgeslagen. ${team.cfg.naam} verwerkt het bij zijn volgende run.`);
      setPaneel(null);
      setTekst('');
      if (klaarTekst) setMelding(klaarTekst);
    } catch (e) {
      /* de app toont de fout al */
    } finally {
      setBezig(false);
    }
  };

  const doen = () => {
    if (klaar) {
      if (opDoen) opDoen();
      else setPaneel(paneel === 'doen' ? null : 'doen');
      return;
    }
    schrijf('benaderen');
  };

  // Op slot: geen concept en geen knop om een bericht te laten schrijven.
  if (p?.slot) return html`<div class=${'sc-gekozen' + (groot ? ' groot' : '')} role="status"><div><b>Deze plek staat op slot.</b> <span class="sc-sub">Ze vroegen om geen berichten meer.</span></div>
    ${hele ? html`<div class="sc-gekozen-knoppen"><a class="sc-link sc-hele" href=${hele}>Hele rapport</a></div>` : null}</div>`;

  if (toonKeuze) {
    const magTerug = ['benaderen', 'anders', 'overslaan'].includes(k.soort) && k.entry;
    return html`<div class=${'sc-gekozen' + (groot ? ' groot' : '')} role="status">
      <div><b>${KEUZE_TEKST[k.soort](k)}</b>${k.wacht ? html` <span class="kr-wacht">wacht op ${team.cfg.naam}</span>
        <div class="sc-sub sc-wanneer">${wanneerOpgepakt(team, ctx)}</div>` : null}</div>
      <div class="sc-gekozen-knoppen">
        ${magTerug ? html`<button type="button" class="sc-link" disabled=${bezig} onClick=${() => schrijf(k.soort, { waarde: 'ingetrokken' })}>Ongedaan</button>` : null}
        ${hele ? html`<a class="sc-link sc-hele" href=${hele}>Hele rapport</a>` : null}
      </div>
    </div>`;
  }

  return html`<div class="sc-keuze">
    ${melding ? html`<div class="kr-klaar" role="status">${melding}</div>` : null}
    ${k && k.soort === 'anders' && !k.wacht ? html`<div class="sc-sub">${team.cfg.naam} paste het concept aan na jouw wens: "${k.tekst}"</div>` : null}
    <div class=${'sc-knoppen' + (groot ? ' groot' : '')}>
      <button type="button" class="knop p" aria-expanded=${klaar && !opDoen ? paneel === 'doen' : undefined} disabled=${bezig} onClick=${doen}>Doen</button>
      <button type="button" class="knop" aria-expanded=${paneel === 'anders'} disabled=${bezig} onClick=${() => setPaneel(paneel === 'anders' ? null : 'anders')}>Anders</button>
      <button type="button" class="knop zacht" disabled=${bezig} onClick=${() => schrijf('overslaan')}>Overslaan</button>
      ${hele ? html`<a class="sc-link sc-hele" href=${hele}>Hele rapport</a>` : null}
    </div>
    ${!c ? html`<div class="sc-sub sc-noot">Concept volgt. Doen vraagt ${team.cfg.naam} om het bericht te schrijven.</div>` : null}
    ${paneel === 'doen' && klaar ? html`<div class="sc-taak"><${ConceptTaak} team=${team} ctx=${ctx} c=${c} plekNaam=${naam} email=${p?.email} /></div>` : null}
    ${paneel === 'anders' ? html`<div class="sc-anders">
      <label class="sc-label" for=${`sc-anders-${u.id}`}>Wat wil je anders?</label>
      <textarea id=${`sc-anders-${u.id}`} rows="3" placeholder="Bijvoorbeeld: liever een DM, of een ander haakje" value=${tekst} onInput=${(e) => setTekst(e.target.value)}></textarea>
      <div class="knoppen">
        <button type="button" class="knop p" disabled=${bezig || !tekst.trim()} onClick=${() => schrijf('anders', { tekst: tekst.trim() })}>Geef door</button>
        <button type="button" class="knop" onClick=${() => { setPaneel(null); setTekst(''); }}>Annuleer</button>
      </div>
    </div>` : null}
  </div>`;
}

// ---------- één plek uitgelicht ----------

const PLEK_VELDEN = [['publiek', 'Publiek'], ['grootte', 'Grootte'], ['prijsniveau', 'Prijsniveau'], ['sfeer', 'Sfeer'], ['praktisch', 'Praktisch']];

function PlekPagina({ team, ctx, rapport, u, p, lijst }) {
  const naam = p?.naam || u.id;
  const i = lijst.findIndex((x) => x.id === u.id);
  const vorige = i > 0 ? lijst[i - 1] : null;
  const volgende = i < lijst.length - 1 ? lijst[i + 1] : null;
  const c = conceptVan(team, u.concept);
  const klaarRef = useRef(null);
  const velden = PLEK_VELDEN.filter(([k]) => typeof u.plek?.[k] === 'string' && u.plek[k].trim());
  const gasten = lijstVan(u.gasten);
  const twijfels = lijstVan(u.twijfels);
  const bronnen = Array.isArray(u.muziek_bronnen) ? u.muziek_bronnen.filter((b) => b && b.label && veiligeUrl(b.url)) : [];
  const fotoHosts = [...new Set((u.fotos || []).map((f) => { try { return new URL(f.bron || f.url).hostname.replace(/^www\./, ''); } catch { return null; } }).filter(Boolean))];

  return html`<div class="sc-binnen sc-plekpagina">
    <nav class="sc-balk" aria-label="Uitgelichte plekken">
      <a class="sc-terug" href=${naarWeek(team, rapport.week)}>‹ Scoutrapport week ${weekNr(rapport.week)}</a>
      <span class="sc-sub">Uitgelicht ${i + 1} van ${lijst.length}</span>
      <span class="sc-pijlen">
        ${vorige ? html`<a class="knop klein" href=${naarPlek(team, rapport.week, vorige.id)} aria-label="Vorige plek">‹ Vorige</a>` : html`<span class="knop klein uit" aria-hidden="true">‹ Vorige</span>`}
        ${volgende ? html`<a class="knop klein" href=${naarPlek(team, rapport.week, volgende.id)} aria-label="Volgende plek">Volgende ›</a>` : html`<span class="knop klein uit" aria-hidden="true">Volgende ›</span>`}
      </span>
    </nav>

    <${FotoStrook} fotos=${u.fotos} plek=${p} naam=${naam} soort="pagina" />
    ${fotoHosts.length ? html`<div class="sc-meta">Foto's van ${fotoHosts.join(', ')}, alleen als link bewaard.</div>` : null}

    <div class="sc-plek-grid">
      <header class="sc-plekkop">
        <${Pillen} p=${p} u=${u} lang=${true} />
        <h1 class="sc-titel">${naam}</h1>
        <div class="sc-sub">${[soortNaam(p?.soort), p?.plaats].filter(Boolean).join(' · ')}</div>
      </header>

      <div class="sc-hoofd">
        ${u.in_het_kort || u.omschrijving ? html`<section class="sc-blok"><h2 class="sc-h3">In het kort</h2><p>${u.in_het_kort || u.omschrijving}</p></section>` : null}
        <div class="sc-twee">
          ${velden.length ? html`<section class="sc-blok"><h2 class="sc-h3">Wat voor plek het is</h2>
            <dl class="sc-dl">${velden.map(([k, l]) => html`<dt>${l}</dt><dd>${u.plek[k]}</dd>`)}</dl></section>` : null}
          ${u.muziek_nu ? html`<section class="sc-blok"><h2 class="sc-h3">Muziek nu</h2><p>${u.muziek_nu}</p>
            ${bronnen.length ? html`<div class="sc-bronnen">${bronnen.map((b) => html`<a class="sc-bron" href=${veiligeUrl(b.url)} target="_blank" rel="noopener noreferrer">${b.label} ↗</a>`)}</div>` : null}
          </section>` : null}
        </div>
        ${gasten.length ? html`<section class="sc-blok"><h2 class="sc-h3">Wat gasten zeggen</h2>
          <div class="sc-gasten">${gasten.map((g) => html`<div class="sc-gast">${g}</div>`)}</div>
          ${u.gasten_bron ? html`<div class="sc-meta">${u.gasten_bron}</div>` : null}
        </section>` : null}
        <div class="sc-twee">
          ${u.waarom_nu ? html`<section class="sc-blok warm"><h2 class="sc-h3">Waarom nu</h2><p>${u.waarom_nu}</p></section>` : null}
          ${u.verwachting ? html`<section class="sc-blok"><h2 class="sc-h3">Wat we kunnen verwachten</h2><p>${u.verwachting}</p></section>` : null}
        </div>
        ${twijfels.length ? html`<section class="sc-blok"><h2 class="sc-h3">Twijfels</h2><ul class="sc-twijfels">${twijfels.map((t) => html`<li>${t}</li>`)}</ul></section>` : null}
      </div>

      <aside class="sc-oordeel sc-blok" aria-label=${`Oordeel van ${team.cfg.naam}`}>
        <h2 class="sc-h3">Oordeel van ${team.cfg.naam}</h2>
        <div class="sc-oordeel-tegels">
          <div class="sc-otegel"><div class="sc-label">Kans op ja</div><b>${hoofd(u.kans_woord) || `${u.kans} van 5`}</b><${Kans} u=${{ kans: u.kans }} /></div>
          ${u.past ? html`<div class="sc-otegel"><div class="sc-label">Past bij ons</div><b>${hoofd(u.past)}</b></div>` : null}
        </div>
        <div class="sc-label">Mijn voorstel</div>
        <div class="sc-voorstel">${KANAAL[u.kanaal]?.lang || u.kanaal}</div>
        ${u.kanaal_reden ? html`<p class="sc-sub">${u.kanaal_reden}</p>` : null}
        ${p?.r?.kennismakingslink ? html`<div class="sc-pagina"><${PaginaKnop} link=${p.r.kennismakingslink} /></div>` : null}
        <${Keuze} team=${team} ctx=${ctx} rapport=${rapport} u=${u} p=${p} naam=${naam} groot=${true}
          opDoen=${c ? () => { klaarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); klaarRef.current?.querySelector('button')?.focus({ preventScroll: true }); } : null} />
      </aside>

      <section class="sc-klaar sc-blok" ref=${klaarRef} aria-label="Klaar voor jou">
        <h2 class="sc-h3">Klaar voor jou</h2>
        ${c && conceptStatus(team, c).status === CONCEPT_KLAAR ? html`<div class="sc-sub">${KANAAL[u.kanaal]?.lang || ''}${c.onderwerp ? ` · "${c.onderwerp}"` : ''}</div>
          <${ConceptTaak} team=${team} ctx=${ctx} c=${c} plekNaam=${naam} email=${p?.email} />`
          : p?.slot ? html`<p class="sc-sub">Deze plek staat op slot: niet meer mailen.</p>`
          : c ? html`<div class="sc-sub">Status: ${conceptStatus(team, c).status}</div><div class="kr-taaktekst">${c.tekst}</div>`
          : html`<p class="sc-sub">Het concept volgt. ${team.cfg.naam} schrijft het zodra hij weer concepten mag maken, of eerder als je op Doen drukt.</p>`}
      </section>
    </div>
  </div>`;
}
