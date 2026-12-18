// Het tabblad Kaart van Groovy: lijst en kaart naast elkaar, met de stand per plek,
// de keuze van Groovy en wat Tom moet doen. De app schrijft alleen in het postvak.

import { useState, useEffect, useMemo, useRef } from '../vendor/hooks.js';
import { html, Md } from './onderdelen.js';
import { reactiesOp } from './model.js';
import { kopieer, veiligeUrl, volgendeRun, wanneer, datum } from './util.js';
import { gmailLink } from './concepten.js';
import {
  GROEPEN, GROEP, STAND_STATUS, KEUZE_KLEUR, TODO_KLEUR, WACHT_KLEUR, FAMILIES, ICOON, TIER, LIVE, LENZEN, SORTEREN,
  TODO_KORT, TODO_KOP, ALLE_FAMS, ALLE_TIERS, maakPlekken, basisOk, lensOk, sorteer, voortgang, nuSeizoen, soortNaam,
  sterren, getal, kmTekst, middenVan,
} from './kaart-data.js';
import { maakKaart, ZOOM_PINS } from './kaart-laag.js';

const STAP = 24;
const DAG = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const MAAND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const kortDatum = (d) => (d ? `${DAG[d.getDay()]} ${d.getDate()} ${MAAND[d.getMonth()]}` : '');

function Icoon({ fam, kleur = 'currentColor', maat = 20 }) {
  return html`<svg viewBox="0 0 24 24" width=${maat} height=${maat} aria-hidden="true"><path d=${ICOON[fam] || ICOON.overig} fill="none" stroke=${kleur} stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>`;
}

function Stip({ k, maat = 10 }) {
  const g = GROEP[k];
  const kleur = k === 'todo' ? TODO_KLEUR : k === 'keuze' ? KEUZE_KLEUR : k === 'wachtg' ? WACHT_KLEUR : g?.c;
  const rand = k === 'open' ? g.rand : 'transparent';
  return html`<span class="kr-stip" style=${`width:${maat}px;height:${maat}px;background:${kleur};box-shadow:inset 0 0 0 1.5px ${rand}`}></span>`;
}

function StandPil({ p }) {
  const g = GROEP[p.groep];
  return html`<span class="kr-pil" style=${`background:${g.bg};color:${g.t}`}><${Stip} k=${p.groep} maat=${8} />${g.l}</span>`;
}

function TierPil({ tier, lang }) {
  return html`<span class="kr-pil kr-tier" title=${`Tier ${tier}`}><span class="kr-sterren">${sterren(tier)}</span>${TIER[tier].l}${lang ? ` (${tier})` : ''}</span>`;
}

export function Kaart({ team, ctx }) {
  const plekken = useMemo(() => maakPlekken(team), [team]);
  const centrum = useMemo(() => middenVan(team, plekken), [team.centrum, plekken]);
  const seizoen = nuSeizoen();
  const [lens, setLens] = useState('alles');
  const [f, setF] = useState({ fams: { ...ALLE_FAMS }, tiers: { ...ALLE_TIERS }, nu: false, mail: false, live: false, q: '' });
  const [vlekkenAan, setVlekkenAan] = useState(true);
  const [paneel, setPaneel] = useState(null);
  const [hoe, setHoe] = useState('slim');
  const [meer, setMeer] = useState(STAP);
  const [sel, setSel] = useState(null);
  // Open je een plek uit de lijst, dan houden vorige en volgende die lijst vast, ook als de kaart daarna verschuift.
  const [reeks, setReeks] = useState(null);
  const [hover, setHover] = useState(null);
  const [beeld, setBeeld] = useState(null);
  const [ondergrond, setOndergrond] = useState(null);
  const [kaartFout, setKaartFout] = useState(false);
  const [legenda, setLegenda] = useState(false);
  const kaartEl = useRef(null);
  const kaart = useRef(null);
  const zijRef = useRef(null);

  const basis = useMemo(() => plekken.filter((p) => basisOk(p, f, seizoen)), [plekken, f]);
  const zichtbaar = useMemo(() => basis.filter((p) => lensOk(p, lens)), [basis, lens]);
  const zoekt = Boolean(f.q.trim());
  const pinsAan = zoekt || (beeld && beeld.zoom >= ZOOM_PINS);
  const inBeeld = useMemo(() => {
    if (!pinsAan || zoekt || !beeld) return zichtbaar;
    return zichtbaar.filter((p) => p.lat != null && p.lat >= beeld.z && p.lat <= beeld.n && p.lon >= beeld.w && p.lon <= beeld.o);
  }, [zichtbaar, pinsAan, zoekt, beeld]);
  const gesorteerd = useMemo(() => sorteer(inBeeld, hoe), [inBeeld, hoe]);
  const v = useMemo(() => voortgang(plekken), [plekken]);
  const selP = sel ? plekken.find((p) => p.id === sel) : null;
  const navLijst = useMemo(() => {
    if (!reeks) return gesorteerd;
    const perId = new Map(plekken.map((p) => [p.id, p]));
    return reeks.map((id) => perId.get(id)).filter(Boolean);
  }, [reeks, gesorteerd, plekken]);
  useEffect(() => { if (!sel) setReeks(null); }, [sel]);

  // De kaart maken, één keer.
  useEffect(() => {
    let weg = false;
    maakKaart(kaartEl.current, {
      centrum,
      opKies: ({ plek, bol }) => {
        if (plek) { setSel(plek.id); setReeks(null); }
        if (bol) kaart.current?.naarBol(bol);
      },
      opBeeld: (b) => { setBeeld(b); setMeer(STAP); },
      opOndergrond: (ok) => setOndergrond(ok),
    }).then((k) => {
      if (weg) { k.weg(); return; }
      kaart.current = k;
      setBeeld(k.beeld());
    }).catch(() => setKaartFout(true));
    return () => { weg = true; kaart.current?.weg(); kaart.current = null; };
  }, []);

  // Tekenen als er iets verandert.
  useEffect(() => {
    kaart.current?.teken({
      plekken: zichtbaar.filter((p) => p.lat != null), zoekt, sel, hover,
      vlekken: vlekkenAan && Array.isArray(team.vlekken) ? team.vlekken : [],
    });
  }, [zichtbaar, zoekt, sel, hover, vlekkenAan, team.vlekken, kaart.current]);

  // Escape sluit de plek.
  useEffect(() => {
    const toets = (e) => { if (e.key === 'Escape') setSel(null); };
    window.addEventListener('keydown', toets);
    return () => window.removeEventListener('keydown', toets);
  }, []);

  const kies = (p, vliegen = true, uitLijst = false) => {
    setSel(p.id);
    if (uitLijst) setReeks(gesorteerd.map((x) => x.id));
    if (vliegen) kaart.current?.vlieg(p);
    zijRef.current?.scrollTo?.({ top: 0 });
  };

  // ---------- schrijven naar het postvak ----------
  const naarGroovy = 'Opgeslagen. Groovy verwerkt het bij zijn volgende run.';
  const schrijfPlek = (p, actie, waarde = '', tekst = '') => ctx.schrijfPostvak(team.id,
    { soort: 'plek', contact: p.id, actie, waarde, ...(tekst ? { tekst } : {}) },
    `Tom: ${actie}${waarde ? ` ${waarde}` : ''} (${p.naam})`, [], naarGroovy);

  // ---------- kop ----------
  const doel = team.cijfers?.doel;
  const run = volgendeRun(team.cfg.ritme);
  const lensTel = (k) => basis.filter((p) => lensOk(p, k)).length;
  const chips = [];
  if (zoekt) chips.push({ l: `Zoekt op "${f.q.trim()}"`, aria: 'Wis de zoekopdracht', weg: () => setF({ ...f, q: '' }) });
  for (const fam of FAMILIES) if (!f.fams[fam.k]) chips.push({ l: `Zonder ${fam.l.toLowerCase()}`, aria: `Toon ${fam.l.toLowerCase()} weer`, weg: () => setF({ ...f, fams: { ...f.fams, [fam.k]: true } }) });
  for (const t of ['S', 'A', 'B', 'C']) if (!f.tiers[t]) chips.push({ l: `Zonder ${TIER[t].l.toLowerCase()} (${t})`, aria: `Toon tier ${t} weer`, weg: () => setF({ ...f, tiers: { ...f.tiers, [t]: true } }) });
  for (const [k, l] of [['nu', 'Wat past nu'], ['mail', 'Met mailadres'], ['live', 'Heeft live muziek']]) if (f[k]) chips.push({ l, aria: `Haal ${l.toLowerCase()} weg`, weg: () => setF({ ...f, [k]: false }) });
  const aantalFilters = chips.length - (zoekt ? 1 : 0);
  const zonderPunt = plekken.filter((p) => p.lat == null).length;
  const geenGeo = !team.geo;

  const lensNaam = { alles: '', todo: ' om op te pakken', keuze: ' gekozen door Groovy', open: ' nog niet benaderd', wacht: ' die wachten op antwoord', gesprek: ' in gesprek', geboekt: ' geboekt', nee: ' die niet passen' }[lens];
  const rijen = gesorteerd.slice(0, meer);

  return html`<main class="kaart-tab glas">
    <div class="kr-kop">
      <div class="kr-titel">
        <div class="kanaal-naam">Kaart</div>
        <div class="kr-cijfers">${getal(v.benaderd)} benaderd · ${getal(v.reactie)} reageerden · ${doel ? `${getal(v.geboekt)} van ${doel.streef} geboekt` : `${getal(v.geboekt)} geboekt`}</div>
      </div>
      ${run ? html`<span class="kr-run">Volgende run: ${kortDatum(run)}</span>` : null}
    </div>

    <div class="kr-lenzen" role="group" aria-label="Welke plekken">
      ${LENZEN.map(([k, l]) => html`<button type="button" class=${'kr-lens' + (lens === k ? ' aan' : '')} aria-pressed=${lens === k}
          onClick=${() => { setLens(k); setMeer(STAP); setSel(null); kaart.current?.toon(basis.filter((p) => lensOk(p, k))); }}>
        ${k !== 'alles' ? html`<${Stip} k=${k} />` : null}${l}<span class="kr-tel">${getal(lensTel(k))}</span>
      </button>`)}
      <span class="kr-scheiding"></span>
      <button type="button" class=${'kr-lens zacht' + (paneel === 'voortgang' ? ' open' : '')} aria-expanded=${paneel === 'voortgang'}
        onClick=${() => setPaneel(paneel === 'voortgang' ? null : 'voortgang')}>Voortgang</button>
      <button type="button" class=${'kr-lens zacht' + (paneel === 'filters' ? ' open' : '')} aria-expanded=${paneel === 'filters'}
        onClick=${() => setPaneel(paneel === 'filters' ? null : 'filters')}>Filters${aantalFilters ? html`<span class="kr-tel donker">${aantalFilters}</span>` : null}</button>
    </div>

    ${chips.length ? html`<div class="kr-chips">
      ${chips.map((c) => html`<span class="kr-chip">${c.l}<button type="button" aria-label=${c.aria} onClick=${c.weg}>×</button></span>`)}
      <button type="button" class="link" onClick=${() => setF({ fams: { ...ALLE_FAMS }, tiers: { ...ALLE_TIERS }, nu: false, mail: false, live: false, q: '' })}>Wis alles</button>
    </div>` : null}

    ${paneel === 'filters' ? html`<${Filters} plekken=${plekken} f=${f} setF=${setF} seizoen=${seizoen} vlekkenAan=${vlekkenAan} setVlekkenAan=${setVlekkenAan} vlekken=${team.vlekken} />` : null}
    ${paneel === 'voortgang' ? html`<${Voortgang} v=${v} doel=${doel} vlekken=${team.vlekken} centrum=${centrum} />` : null}

    <div class="kr-hoofd">
      <section class=${'kr-zij' + (selP ? ' met-plek' : '')} ref=${zijRef} aria-label="Lijst met plekken">
        <div class="kr-lijst">
          <div class="kr-zoek">
            <input type="search" placeholder="Zoek op naam, plaats of soort" value=${f.q} aria-label="Zoek een plek"
              onInput=${(e) => { setF({ ...f, q: e.target.value }); setMeer(STAP); }} />
          </div>
          <div class="kr-lijstkop">
            <div>
              <div class="kr-aantal">${getal(inBeeld.length)} plekken${lensNaam}</div>
              <div class="sub">${zoekt ? 'Zoekresultaten in de hele regio' : pinsAan ? 'Alleen wat je op de kaart ziet. Zoom uit voor meer.' : `In de hele regio. Zoom in op de kaart om te verfijnen.${zonderPunt ? ` ${getal(zonderPunt)} plekken hebben nog geen punt op de kaart.` : ''}`}</div>
            </div>
            <label class="kr-sorteer"><span class="sr">Sorteer</span>
              <select value=${hoe} onChange=${(e) => setHoe(e.target.value)} aria-label="Sorteer de lijst">
                ${SORTEREN.map(([k, l]) => html`<option value=${k}>${l}</option>`)}
              </select>
            </label>
          </div>
          <ul class="kr-rijen">
            ${rijen.map((p) => html`<${Rij} key=${p.id} p=${p} actief=${p.id === sel || p.id === hover} toonReden=${lens === 'keuze'}
              kies=${() => kies(p, true, true)} over=${() => setHover(p.id)} weg=${() => setHover((h) => (h === p.id ? null : h))} />`)}
          </ul>
          ${gesorteerd.length > meer ? html`<button type="button" class="knop kr-meer" onClick=${() => setMeer(meer + STAP)}>Toon meer (${getal(gesorteerd.length - meer)} over)</button>` : null}
          ${!gesorteerd.length ? html`<div class="kr-leeg"><b>Niets gevonden</b><div class="sub">${zoekt ? 'Probeer een andere naam of plaats.' : 'Zoom uit, kies een andere knop bovenaan of wis een filter.'}</div></div>` : null}
        </div>
        ${selP ? html`<${Plek} key=${selP.id} p=${selP} team=${team} ctx=${ctx} gesorteerd=${navLijst} run=${run}
          sluit=${() => setSel(null)} kies=${kies} schrijfPlek=${schrijfPlek} />` : null}
      </section>

      <section class="kr-kaart" aria-label="Kaart">
        <div class="kr-leaflet" ref=${kaartEl}></div>
        <div class="kr-kaartkop">
          <b>${kaartFout ? 'De kaart laadt niet' : pinsAan ? `${getal(inBeeld.filter((p) => p.lat != null).length)} plekken in beeld` : 'Overzicht per plaats'}</b>
          <span class=${geenGeo || kaartFout ? '' : 'sub'}>${kaartFout ? 'De lijst werkt gewoon.' : geenGeo ? 'Nog geen coördinaten. Die komen na de volgende run van Groovy.' : pinsAan ? 'Klik op een pin of kies in de lijst' : 'Klik op een bol om in te zoomen. De ring toont de stand.'}</span>
          ${ondergrond === false ? html`<span class="kr-let-op">De ondergrond laadt niet. De pins werken gewoon.</span>` : null}
        </div>
        <div class="kr-knoppen">
          <button type="button" aria-label="Inzoomen" title="Inzoomen" onClick=${() => kaart.current?.zoomIn()}>+</button>
          <button type="button" aria-label="Uitzoomen" title="Uitzoomen" onClick=${() => kaart.current?.zoomUit()}>−</button>
          <button type="button" aria-label="Hele regio tonen" title="Hele regio tonen" onClick=${() => kaart.current?.heleRegio()}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8" /><circle cx="12" cy="12" r="2.2" fill="currentColor" /><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
          </button>
          <button type="button" class="kr-legknop" aria-label="Legenda" aria-expanded=${legenda} title="Legenda" onClick=${() => setLegenda(!legenda)}>?</button>
        </div>
        <div class=${'kr-legenda' + (legenda ? ' open' : '')}>
          ${GROEPEN.map((g) => html`<span><${Stip} k=${g.k} />${g.l}</span>`)}
          <span><${Stip} k="keuze" />Keuze van Groovy</span>
          <span><${Stip} k="todo" />Te doen voor jou</span>
          <span><${Stip} k="wachtg" maat=${8} />Wacht op Groovy</span>
        </div>
      </section>
    </div>
    ${selP ? html`<button type="button" class="kr-schaduw" aria-label="Sluit de plek" onClick=${() => setSel(null)}></button>` : null}
  </main>`;
}

function Rij({ p, actief, toonReden, kies, over, weg }) {
  const g = GROEP[p.groep];
  const open = p.groep === 'open';
  return html`<li>
    <button type="button" class=${'kr-rij' + (actief ? ' actief' : '')} onClick=${kies} onMouseEnter=${over} onMouseLeave=${weg} onFocus=${over} onBlur=${weg}>
      <span class="kr-rijicoon" style=${`background:${g.c};box-shadow:inset 0 0 0 ${open ? 2 : 0}px ${g.rand}`}>
        <${Icoon} fam=${p.fam} kleur=${open ? '#6B7280' : p.groep === 'nee' ? '#3A3A3C' : '#FFFFFF'} />
        ${p.keuze ? html`<span class="kr-keuzenr">${p.keuze.nummer}</span>` : null}
      </span>
      <span class="kr-rijtekst">
        <span class="kr-rijnaam">${p.naam}</span>
        <span class="kr-rijsub">${soortNaam(p.soort)}${p.plaats ? ` · ${p.plaats}` : ''}</span>
        <span class="kr-rijpillen"><${StandPil} p=${p} /><${TierPil} tier=${p.tier} />${p.wacht ? html`<span class="kr-wacht">wacht op Groovy</span>` : null}</span>
        ${p.todo ? html`<span class="kr-todo">${TODO_KORT[p.todo.soort]}</span>` : null}
        ${toonReden && p.keuze?.reden ? html`<span class="kr-reden">${p.keuze.reden}</span>` : null}
      </span>
    </button>
  </li>`;
}

function Filters({ plekken, f, setF, seizoen, vlekkenAan, setVlekkenAan, vlekken }) {
  const schakel = (aan, l, sub, zet) => html`<button type="button" class="kr-schakel" role="switch" aria-checked=${aan} onClick=${zet}>
    <span class=${'kr-baan' + (aan ? ' aan' : '')}><span></span></span><span><b>${l}</b><span class="sub">${sub}</span></span>
  </button>`;
  return html`<div class="kr-paneel">
    <div class="kr-blok">
      <div class="kr-bloknaam">Soort plek</div>
      <div class="kr-knoprij">
        ${FAMILIES.map((fam) => {
          const aan = f.fams[fam.k];
          return html`<button type="button" class=${'kr-keus' + (aan ? ' aan' : '')} aria-pressed=${aan} onClick=${() => setF({ ...f, fams: { ...f.fams, [fam.k]: !aan } })}>
            <${Icoon} fam=${fam.k} maat=${18} />${fam.l}<span class="kr-tel">${getal(plekken.filter((p) => p.fam === fam.k).length)}</span></button>`;
        })}
      </div>
    </div>
    <div class="kr-blok">
      <div class="kr-bloknaam">Hoe goed past het bij ons</div>
      <div class="kr-knoprij">
        ${['S', 'A', 'B', 'C'].map((t) => {
          const aan = f.tiers[t];
          return html`<button type="button" class=${'kr-keus' + (aan ? ' aan' : '')} aria-pressed=${aan} onClick=${() => setF({ ...f, tiers: { ...f.tiers, [t]: !aan } })}>
            <span class="kr-sterren">${sterren(t)}</span>${TIER[t].l} (${t})</button>`;
        })}
      </div>
    </div>
    <div class="kr-blok">
      <div class="kr-bloknaam">Slim kiezen</div>
      <div class="kr-schakels">
        ${schakel(f.nu, 'Wat past nu', seizoen.l, () => setF({ ...f, nu: !f.nu }))}
        ${schakel(f.mail, 'Met openbaar mailadres', 'Wat Groovy meteen kan benaderen', () => setF({ ...f, mail: !f.mail }))}
        ${schakel(f.live, 'Heeft al live muziek', 'Programmeert het nu al, vaak of soms', () => setF({ ...f, live: !f.live }))}
        ${schakel(vlekkenAan, 'Witte vlekken', vlekken ? `${getal(vlekken.length)} woonplaatsen binnen 30 km zonder plekken` : 'Komen na de volgende run van Groovy', () => setVlekkenAan(!vlekkenAan))}
      </div>
    </div>
  </div>`;
}

function Voortgang({ v, doel, vlekken, centrum }) {
  const max = Math.max(v.benaderd, 1);
  const trechter = [['Benaderd', v.benaderd, '#5FA3EE'], ['Reactie', v.reactie, '#A52FAE'], ['Geboekt', v.geboekt, '#11643A']];
  return html`<div class="kr-paneel kr-voortgang">
    <div class="kr-blok">
      <div class="kr-bloknaam">Trechter <span class="sub">sinds de start van Groovy</span></div>
      ${trechter.map(([l, n, c], i) => html`<div class="kr-balkrij">
        <span class="kr-balnaam">${l}</span>
        <span class="kr-balk"><span style=${`width:${v.benaderd ? Math.max(2, (100 * n) / max) : 0}%;background:${c}`}></span></span>
        <span class="kr-balgetal">${getal(n)}${i && v.benaderd ? html` <span class="sub">(${Math.round((100 * n) / v.benaderd)}%)</span>` : null}</span>
      </div>`)}
      ${doel ? html`<div class="kr-doel"><b>${getal(v.geboekt)} van ${doel.streef} geboekt</b>, streefdoel ${doel.wanneer || ''}</div>` : null}
    </div>
    <div class="kr-blok">
      <div class="kr-bloknaam">Per ring rond ${centrum?.naam || 'het midden'}</div>
      ${v.ringen.map((r) => {
        const pct = r.n ? Math.round((100 * r.benaderd) / r.n) : 0;
        return html`<div class="kr-balkrij">
          <span class="kr-balnaam">${r.l}</span>
          <span class="kr-balk"><span style=${`width:${Math.max(pct, 1)}%;background:#5FA3EE`}></span></span>
          <span class="kr-balgetal">${pct}% <span class="sub">benaderd van ${getal(r.n)}</span></span>
        </div>`;
      })}
      <p class="sub">Groovy werkt van binnen naar buiten.${vlekken?.length ? ` ${getal(vlekken.length)} woonplaatsen binnen 30 km hebben nog geen enkele plek: zet Witte vlekken aan bij Filters.` : ''}</p>
    </div>
    <div class="kr-blok">
      <div class="kr-bloknaam">Per soort plek</div>
      <div class="tabel-wrap"><table class="kr-tabel">
        <thead><tr><th>Soort</th><th>Plekken</th><th>Benaderd</th><th>Reactie</th><th>Geboekt</th></tr></thead>
        <tbody>${v.perSoort.map((s) => html`<tr><td><span class="kr-soortcel"><${Icoon} fam=${s.k} maat=${16} />${s.l}</span></td><td>${getal(s.n)}</td><td>${getal(s.benaderd)}</td><td>${getal(s.reactie)}</td><td>${getal(s.geboekt)}</td></tr>`)}</tbody>
      </table></div>
    </div>
  </div>`;
}

// ---------- één plek ----------

function Plek({ p, team, ctx, gesorteerd, run, sluit, kies, schrijfPlek }) {
  const [bezig, setBezig] = useState(false);
  const [gekopieerd, setGekopieerd] = useState(null);
  const [melding, setMelding] = useState(null);
  const [notitie, setNotitie] = useState('');
  const [reactie, setReactie] = useState(null);
  const r = p.r;
  const g = GROEP[p.groep];
  const todo = p.todo;
  const c = todo?.concept;
  const i = gesorteerd.findIndex((x) => x.id === p.id);
  const vorige = i > 0 ? gesorteerd[i - 1] : null;
  const volgende = i >= 0 && i < gesorteerd.length - 1 ? gesorteerd[i + 1] : null;
  const runTekst = run ? `Bij zijn run van ${kortDatum(run)}.` : 'Bij zijn volgende run.';

  const doe = async (fn, klaar) => {
    setBezig(true);
    try { await fn(); if (klaar) setMelding(klaar); } catch (e) { /* de app toont de fout al */ } finally { setBezig(false); }
  };
  const kopie = async (tekst, wat) => {
    const ok = await kopieer(tekst || '');
    if (!ok) { ctx.toon('Kopiëren lukte niet. Selecteer de tekst zelf.', 'fout'); return; }
    setGekopieerd(wat);
    setTimeout(() => setGekopieerd((x) => (x === wat ? null : x)), 1800);
  };

  const mail = c && (c.kanaal || 'mail') === 'mail' ? c.adres : p.email;
  const conceptLink = c && (c.kanaal || 'mail') !== 'mail' ? veiligeUrl(c.adres) : null;
  const gmail = c ? gmailLink(c) : null;
  const verstuurd = p.concepten.find(({ s }) => ['verstuurd', 'aangepast verstuurd'].includes(s.status));
  // Een opdracht geef je bij een plek die nog niet benaderd is. Een gegeven opdracht blijft zichtbaar, zodat je hem kunt intrekken.
  const magOpdracht = (p.groep === 'open' && !todo) || !!p.opdracht;

  const verstuur = () => doe(() => ctx.schrijfPostvak(team.id, { soort: 'concept-status', op: c.pad, status: 'verstuurd' },
    `Tom: verstuurd (${c.organisatie || p.naam})`, [], 'Opgeslagen. Groovy zet de plek bij zijn volgende run op Wacht op antwoord.'),
  todo.soort === 'herinnering' ? 'Herinnering verstuurd. Groovy laat deze plek nu rusten tot er antwoord komt.' : 'Verstuurd. De stand staat nu op Wacht op antwoord.');
  const geantwoord = () => doe(() => (todo.open && todo.bericht
    ? ctx.schrijfPostvak(team.id, { soort: 'antwoord', op: todo.bericht.id, tekst: 'Ik heb geantwoord.' }, `Tom: geantwoord (${p.naam})`)
    : schrijfPlek(p, 'stand', 'in gesprek', 'Tom heeft de reactie beantwoord.')), 'Beantwoord. Groovy houdt het gesprek in de gaten.');
  const kanaalReactie = (team.cfg.kanalen || []).includes('aanvragen') ? 'aanvragen' : (team.cfg.kanalen || []).includes('reacties') ? 'reacties' : 'updates';
  const stuurReactie = () => doe(() => ctx.schrijfPostvak(team.id, { soort: 'reactie', op: verstuurd.c.pad, kanaal: kanaalReactie, contact: p.id, tekst: reactie.trim() },
    `Tom: reactie van ${p.naam}`), 'Doorgegeven. Groovy maakt een voorstel voor je antwoord.').then(() => setReactie(null));

  const hist = geschiedenis(team, p);
  const links = [
    ['Website', r.website], ['Contactformulier', r.contactformulier], ['Facebook', r.facebook], ['Instagram', r.instagram],
  ].map(([l, u]) => [l, veiligeUrl(u)]).filter(([, u]) => u);
  const route = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.naam, r.bezoekadres, p.plaats].filter(Boolean).join(' '))}`;
  const adres = [r.bezoekadres, r.postcode, p.plaats].filter(Boolean).join(', ');
  const punt = { adres: 'Op het adres', postcode: 'Midden van de postcode', plaats: `Midden van ${p.plaats || 'de plaats'}: het adres is niet bekend`, geen: 'Nog geen punt op de kaart' }[p.precisie];

  return html`<aside class="kr-plek" aria-label=${p.naam}>
    <div class="kr-plekbalk">
      <button type="button" class="link kr-terug" onClick=${sluit}>‹ Lijst</button>
      <span class="sub">${i >= 0 ? `${i + 1} van ${getal(gesorteerd.length)}` : 'Niet in je lijst'}</span>
      <span class="kr-pijlen">
        <button type="button" aria-label="Vorige plek" disabled=${!vorige} onClick=${() => vorige && kies(vorige)}>▲</button>
        <button type="button" aria-label="Volgende plek" disabled=${!volgende} onClick=${() => volgende && kies(volgende)}>▼</button>
      </span>
    </div>

    <div class="kr-plekkop">
      <span class="kr-rijicoon groot" style=${`background:${g.c};box-shadow:inset 0 0 0 ${p.groep === 'open' ? 2 : 0}px ${g.rand}`}>
        <${Icoon} fam=${p.fam} maat=${24} kleur=${p.groep === 'open' ? '#6B7280' : p.groep === 'nee' ? '#3A3A3C' : '#FFFFFF'} />
      </span>
      <div>
        <h2 class="kr-pleknaam">${p.naam}</h2>
        <div class="sub">${soortNaam(p.soort)}${p.plaats ? ` · ${p.plaats}` : ''}${p.km != null && p.km >= 1 ? ` · ${kmTekst(p.km)}` : ''}</div>
        <div class="kr-rijpillen"><${StandPil} p=${p} /><${TierPil} tier=${p.tier} lang=${true} />${p.live === 'ja' ? html`<span class="kr-pil kr-live">Heeft live muziek</span>` : null}</div>
      </div>
    </div>

    ${melding ? html`<div class="kr-klaar" role="status">${melding}</div>` : null}

    ${todo ? html`<div class="kr-taak">
      <div class="kr-taakkop">${TODO_KOP[todo.soort]}</div>
      ${c ? html`
        ${c.reden ? html`<div class="kr-taakreden"><b>Waarom Groovy deze koos:</b> ${c.reden}</div>` : null}
        ${c.adres || c.onderwerp ? html`<div class="kr-taakmeta">${c.adres ? html`<div><b>Aan:</b> ${c.adres}</div>` : null}${c.onderwerp ? html`<div><b>Onderwerp:</b> ${c.onderwerp}</div>` : null}</div>` : null}
        <div class="kr-taaktekst">${c.tekst}</div>
        <div class="knoppen">
          <button type="button" class="knop" onClick=${() => kopie(c.tekst, 'tekst')}>${gekopieerd === 'tekst' ? 'Gekopieerd' : 'Kopieer tekst'}</button>
          ${mail ? html`<button type="button" class="knop" onClick=${() => kopie(mail, 'mail')}>${gekopieerd === 'mail' ? 'Gekopieerd' : 'Kopieer mailadres'}</button>` : null}
          ${gmail ? html`<a class="knop" href=${gmail} target="_blank" rel="noopener noreferrer">Open in Gmail</a>` : null}
          ${conceptLink ? html`<a class="knop" href=${conceptLink} target="_blank" rel="noopener noreferrer">${c.kanaal === 'contactformulier' ? 'Open formulier' : 'Open profiel'}</a>` : null}
          <button type="button" class="knop p" disabled=${bezig} onClick=${verstuur}>${todo.soort === 'herinnering' ? 'Herinnering verstuurd' : 'Ik heb hem verstuurd'}</button>
        </div>` : html`
        ${todo.bericht ? html`<div class="kr-taaktekst md-in">${todo.bericht.titel ? html`<b>${todo.bericht.titel}</b>` : null}<${Md} tekst=${todo.bericht.tekst || ''} /></div>`
          : html`<div class="kr-taakreden">Groovy zette deze plek op gereageerd. Kijk in je mail of in #aanvragen wat er staat.</div>`}
        <div class="knoppen">
          ${mail ? html`<button type="button" class="knop" onClick=${() => kopie(mail, 'mail')}>${gekopieerd === 'mail' ? 'Gekopieerd' : 'Kopieer mailadres'}</button>` : null}
          <button type="button" class="knop p" disabled=${bezig} onClick=${geantwoord}>Ik heb geantwoord</button>
        </div>`}
    </div>` : null}

    ${p.keuze && !todo ? html`<div class="kr-keuze"><b>Keuze ${p.keuze.nummer} van Groovy deze week.</b> ${p.keuze.reden}</div>` : null}

    <div class="kr-blokje">
      ${magOpdracht ? html`<div class="kr-opdracht">
        <div class="kr-bloknaam">Opdracht voor Groovy</div>
        ${!p.opdracht ? html`<div class="kr-twee">
          <button type="button" class="knop kr-oranje" disabled=${bezig} onClick=${() => doe(() => schrijfPlek(p, 'benaderen'))}>Schrijf een bericht</button>
          <button type="button" class="knop" disabled=${bezig} onClick=${() => doe(() => schrijfPlek(p, 'overslaan'))}>Sla deze over</button>
        </div>` : html`<div class="kr-wachtbox">
          <div><b>${p.opdracht === 'benaderen' ? 'Groovy maakt een bericht voor deze plek' : 'Groovy slaat deze plek over'}</b>
            ${p.opdrachtWacht ? html`<div class="sub">${runTekst} <span class="kr-wacht">wacht op Groovy</span></div>` : null}</div>
          <button type="button" class="link" disabled=${bezig} onClick=${() => doe(() => schrijfPlek(p, p.opdracht, 'ingetrokken'))}>Ongedaan</button>
        </div>`}
      </div>` : null}
      <div class="kr-bloknaam">Stand ${p.acties.some((a) => a.wacht && a.actie === 'stand') ? html`<span class="kr-wacht">wacht op Groovy</span>` : null}</div>
      <div class="sub">Pas aan als je iets weet wat Groovy niet weet, zoals een telefoontje.</div>
      <div class="kr-standen">
        ${GROEPEN.map((x) => html`<button type="button" class=${'kr-stand' + (p.groep === x.k ? ' aan' : '')} aria-pressed=${p.groep === x.k} disabled=${bezig}
          onClick=${() => p.groep !== x.k && doe(() => schrijfPlek(p, 'stand', STAND_STATUS[x.k]))}><${Stip} k=${x.k} />${x.l}</button>`)}
      </div>
      ${verstuurd && ['wacht'].includes(p.groep) ? html`<div class="kr-reactie">
        ${reactie === null ? html`<button type="button" class="knop" onClick=${() => setReactie('')}>Er kwam een reactie</button>` : html`
          <label class="form-label" for="kr-reactie">Plak het antwoord dat je kreeg</label>
          <textarea id="kr-reactie" rows="4" value=${reactie} onInput=${(e) => setReactie(e.target.value)}></textarea>
          <div class="knoppen"><button type="button" class="knop p" disabled=${bezig || !reactie.trim()} onClick=${stuurReactie}>Doorgeven</button>
            <button type="button" class="knop" onClick=${() => setReactie(null)}>Annuleer</button></div>`}
      </div>` : null}
    </div>

    <div class="kr-sectie">
      <div class="kr-bloknaam">Contact</div>
      ${p.email ? html`<div class="kr-mail"><span>✉</span><span class="kr-mailadres">${p.email}</span>
        <button type="button" class="knop klein" onClick=${() => kopie(p.email, 'mail2')}>${gekopieerd === 'mail2' ? 'Gekopieerd' : 'Kopieer'}</button></div>`
        : html`<div class="sub">Geen openbaar mailadres. Gebruik het formulier of een DM.</div>`}
      <div class="kr-links">
        ${links.map(([l, u]) => html`<a class="knop klein" href=${u} target="_blank" rel="noopener noreferrer">${l} ↗</a>`)}
        <a class="knop klein" href=${route} target="_blank" rel="noopener noreferrer">Route ↗</a>
      </div>
    </div>

    <div class="kr-sectie">
      <div class="kr-bloknaam">Over deze plek</div>
      ${r.omschrijving ? html`<p>${r.omschrijving}</p>` : null}
      ${p.tags.length ? html`<div class="kr-tags">${p.tags.slice(0, 8).map((t) => html`<span>${t.replace(/-/g, ' ')}</span>`)}</div>` : null}
      <dl class="kr-dl">
        <dt>Live muziek</dt><dd>${LIVE[p.live] || 'Onbekend'}</dd>
        <dt>Adres</dt><dd>${adres || 'Onbekend'}</dd>
        <dt>Op de kaart</dt><dd>${punt}</dd>
        ${r.tier_reden ? html`<dt>Waarom tier ${p.tier}</dt><dd>${r.tier_reden}</dd>` : null}
      </dl>
      ${r.notitie ? html`<div class="kr-notitie"><b>Uit het onderzoek en de notities:</b> ${r.notitie}</div>` : null}
    </div>

    <div class="kr-sectie">
      <div class="kr-bloknaam">Geschiedenis</div>
      ${hist.length ? html`<ul class="kr-hist">${hist.map((h) => html`<li><span class="kr-histdatum">${h.d}</span><span>${h.t}${h.wacht ? html` <span class="kr-wacht">wacht op Groovy</span>` : null}</span></li>`)}</ul>`
        : html`<div class="sub">Nog geen contact gehad.</div>`}
    </div>

    <div class="kr-sectie">
      <label class="kr-bloknaam" for="kr-notitie">Notitie</label>
      <textarea id="kr-notitie" rows="3" placeholder="Bijvoorbeeld: kennen de eigenaar" value=${notitie} onInput=${(e) => setNotitie(e.target.value)}></textarea>
      <div class="knoppen"><button type="button" class="knop" disabled=${bezig || !notitie.trim()}
        onClick=${() => doe(() => schrijfPlek(p, 'notitie', '', notitie.trim()).then(() => setNotitie('')), 'Notitie bewaard. Groovy zet hem bij de plek.')}>Bewaar notitie</button></div>
    </div>
  </aside>`;
}

const ACTIE_TEKST = {
  benaderen: (a) => (String(a.waarde) === 'ingetrokken' ? 'Jij trok je vraag om een bericht in' : 'Jij vroeg Groovy een bericht te maken'),
  overslaan: (a) => (String(a.waarde) === 'ingetrokken' ? 'Jij liet Groovy deze plek weer kiezen' : 'Jij vroeg Groovy deze plek over te slaan'),
  stand: (a) => `Jij zette de stand op ${a.waarde}${a.tekst ? `: ${a.tekst}` : ''}`,
  notitie: (a) => `Notitie: ${a.tekst || ''}`,
};

function geschiedenis(team, p) {
  const uit = [];
  // Een datum zonder tijd (uit de lijst of het id van een concept) toont alleen de dag.
  const zet = (d, t, extra = {}) => {
    const dag = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
    const dd = d ? datum(dag ? `${d}T12:00:00` : d) : null;
    uit.push({ ts: dd ? dd.getTime() : 0, d: !dd ? '' : dag ? `${dd.getDate()} ${MAAND[dd.getMonth()]}` : wanneer(dd), t, ...extra });
  };
  if (p.r.datum_gevonden) zet(p.r.datum_gevonden, 'In de lijst gezet');
  for (const { c, s } of p.concepten) {
    const dag = String(c.id).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    zet(dag || null, `${c.soort === 'herinnering' ? 'Herinnering' : 'Concept'} van Groovy klaargezet`);
    if (s.door === 'tom') zet(s.datum, `Jij: ${s.status}`, { wacht: !team.verwerkt?.[s.entry?.id] });
    else if (s.status !== 'klaar') zet(null, `Concept ${s.status}`);
    for (const re of reactiesOp(team, c)) zet(re.datum, 'Jij gaf een reactie door', { wacht: !team.verwerkt?.[re.id] });
  }
  for (const b of p.aanvragen) zet(b.datum, `Groovy in #aanvragen: ${b.titel || 'een aanvraag'}`);
  for (const a of p.acties) zet(a.datum, (ACTIE_TEKST[a.actie] || (() => a.actie))(a), { wacht: a.wacht });
  if (p.r.laatste_contact) zet(p.r.laatste_contact, 'Laatste contact volgens de lijst');
  return uit.sort((a, b) => a.ts - b.ts).filter((h) => h.t);
}
