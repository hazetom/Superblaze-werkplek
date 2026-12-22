// Het tabblad Kaart van Groovy: waar staan we met wie? De kaart is leeg, tenzij wij iets met een plek hebben.
// De database komt er met één knop bij. De app schrijft alleen in het postvak.

import { useState, useEffect, useLayoutEffect, useMemo, useRef } from '../vendor/hooks.js';
import { html, Md, PaginaKnop } from './onderdelen.js';
import { reactiesOp, openItems, isKantoor } from './model.js';
import { kopieer, veiligeUrl, volgendeRun, wanneer, datum } from './util.js';
import { laatsteKlik, vandaagIso, dagTekst, isDag, SLOT } from './plek-stand.js';
import {
  GROEP, STANDEN, LAGEN, FAMILIES, ICOON, TIER, LIVE, SORTEREN,
  TODO_KOP, ALLE_FAMS, ALLE_TIERS, maakPlekken, basisOk, laagOk, sorteer, voortgang, nuSeizoen, soortNaam,
  sterren, getal, kmTekst, middenVan, standTekst, hierna, laatste, groepeer, kortDag,
} from './kaart-data.js';
import { maakKaart, Pin } from './kaart-laag.js';
import { ConceptTaak, plekSchrijver } from './plek-taak.js';
import { scoutVan, weekNr } from './scout-data.js';

const STAP = 24;
const DAG = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const MAAND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const kortDatum = (d) => (d ? `${DAG[d.getDay()]} ${d.getDate()} ${MAAND[d.getMonth()]}` : '');
const GEEN = [];

function Icoon({ fam, kleur = 'currentColor', maat = 20 }) {
  return html`<svg viewBox="0 0 24 24" width=${maat} height=${maat} aria-hidden="true"><path d=${ICOON[fam] || ICOON.overig} fill="none" stroke=${kleur} stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>`;
}

// Een stand als rondje met zijn icoon. Dit is meteen de legenda.
export function Stip({ k, maat = 18 }) {
  const g = GROEP[k];
  const open = k === 'stil' || k === 'open';
  return html`<svg class="kr-stip" viewBox="0 0 24 24" width=${maat} height=${maat} aria-hidden="true">
    <circle cx="12" cy="12" r=${k === 'stil' ? 6 : open ? 7 : 11.5} fill=${g.c} stroke=${g.rand} stroke-width=${open ? 2.4 : 0} />
    ${g.i ? html`<path d=${g.i} transform="translate(3.6 3.6) scale(0.7)" fill="none" stroke=${g.donker ? '#1C1C1E' : '#FFFFFF'} stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />` : null}
    ${k === 'nee' ? html`<path d="M3 21L21 3" stroke="#3A3A3C" stroke-width="2" />` : null}
  </svg>`;
}

export function StandPil({ p }) {
  const g = GROEP[p.groep];
  return html`<span class="kr-pil" style=${`background:${g.bg};color:${g.t}`}><${Stip} k=${p.groep} maat=${14} />${g.l}</span>`;
}

export function TierPil({ tier, lang }) {
  return html`<span class="kr-pil kr-tier" title=${`Tier ${tier}`}><span class="kr-sterren">${sterren(tier)}</span>${TIER[tier].l}${lang ? ` (${tier})` : ''}</span>`;
}

const Hartje = () => html`<span class="kr-hart" aria-hidden="true">♥</span>`;

// Waar we staan met deze plek: de stand, de laatste vier gebeurtenissen en wat er hierna komt.
// Staat in het kaartje bij de pin en bovenaan de plek zelf.
function Samenvatting({ p }) {
  const h = hierna(p);
  const laatste4 = p.gebeurd.slice(-4);
  return html`<div class="kr-samen">
    <div class="kr-samenstand"><${Stip} k=${p.groep} />${standTekst(p)}${p.favoriet ? html` <span class="kr-samenfav"><${Hartje} /> favoriet</span>` : null}</div>
    ${laatste4.length ? html`<dl class="kr-gebeurd">${laatste4.map((v) => html`<dt>${v.d}</dt><dd>${v.t}</dd>`)}</dl>` : null}
    ${h ? html`<div class=${'kr-hierna' + (p.aanZet ? ' zet' : '')}>${h.kop ? html`<b>${h.kop}</b> ` : null}${h.t}</div>` : null}
  </div>`;
}

// Het kaartje bij de pin, bij aanwijzen met de muis of met Tab.
function Kaartje({ plek: p, groep, plaats, vlak }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const e = ref.current;
    if (!e || !vlak) return;
    const b = e.offsetWidth;
    const g = e.offsetHeight;
    let x = plaats.x + plaats.r + 12;
    if (x + b > vlak.clientWidth - 8) x = plaats.x - plaats.r - 12 - b;
    x = Math.max(8, Math.min(x, vlak.clientWidth - b - 8));
    const y = Math.max(8, Math.min(plaats.y - 30, vlak.clientHeight - g - 8));
    e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  });
  return html`<div class="kr-kaartje" role="tooltip" ref=${ref}>
    ${p ? html`<div class="kr-kaartjenaam">${p.naam}</div>
      <div class="sub">${[soortNaam(p.soort), p.plaats, p.km != null ? kmTekst(p.km) : ''].filter(Boolean).join(' · ')}</div>
      <${Samenvatting} p=${p} />
      <div class="sub kr-kaartjeklik">Klik om bij te werken</div>` : html`<div class="kr-kaartjenaam">${groep.titel}</div>
      ${groep.bol ? html`<div class="sub">${getal(groep.leden.length)} plekken nog niet benaderd</div>`
        : html`<ul class="kr-kaartjelijst">${groep.leden.slice(0, 5).map((m) => html`<li><${Stip} k=${m.groep} maat=${15} /><span>${m.naam}</span></li>`)}</ul>
          ${groep.leden.length > 5 ? html`<div class="sub">en nog ${groep.leden.length - 5}</div>` : null}`}
      <div class="sub kr-kaartjeklik">Klik voor de lijst</div>`}
  </div>`;
}

export function Kaart({ team, ctx }) {
  const plekken = useMemo(() => maakPlekken(team), [team]);
  const perId = useMemo(() => new Map(plekken.map((p) => [p.id, p])), [plekken]);
  const centrum = useMemo(() => middenVan(team, plekken), [team.centrum, plekken]);
  const seizoen = nuSeizoen();
  // De knoppen boven de kaart: de vijf standen staan aan, de rest uit.
  const [standen, setStanden] = useState(() => Object.fromEntries(STANDEN.map((k) => [k, true])));
  const [nooit, setNooit] = useState(false);
  const [favo, setFavo] = useState(false);
  const [laag, setLaag] = useState(null);
  const [f, setF] = useState({ fams: { ...ALLE_FAMS }, tiers: { ...ALLE_TIERS }, nu: false, mail: false, live: false, q: '' });
  const [vlekkenAan, setVlekkenAan] = useState(true);
  const [paneel, setPaneel] = useState(null);
  const [hoe, setHoe] = useState('match');
  const [meer, setMeer] = useState(STAP);
  const [dicht, setDicht] = useState({ stil: true });
  const [sel, setSel] = useState(() => (perId.has(ctx.route.sub?.[0]) ? ctx.route.sub[0] : null));
  // Een bol of een samengevoegde pin waar Tom op klikte: dan toont de lijst links die plekken.
  const [groep, setGroep] = useState(null);
  // Open je een plek uit de lijst, dan houden vorige en volgende die lijst vast.
  const [reeks, setReeks] = useState(null);
  const [wijs, setWijs] = useState(null); // { id, groep? }: wat er aangewezen is, op de kaart of in de lijst
  const [ondergrond, setOndergrond] = useState(null);
  const [kaartFout, setKaartFout] = useState(false);
  const [kaartKlaar, setKaartKlaar] = useState(false);
  const kaartEl = useRef(null);
  const kaart = useRef(null);
  const zijRef = useRef(null);

  const zoekt = Boolean(f.q.trim());
  const basis = useMemo(() => plekken.filter((p) => basisOk(p, { ...f, q: '' }, seizoen)), [plekken, f.fams, f.tiers, f.nu, f.mail, f.live]);
  const ons = useMemo(() => basis.filter((p) => p.ons), [basis]);
  const getoond = useMemo(() => ons.filter((p) => (p.slot ? nooit : standen[p.groep]) && (!favo || p.favoriet)), [ons, standen, nooit, favo]);
  const uitLaag = useMemo(() => (laag ? basis.filter((p) => laagOk(p, laag) && (!favo || p.favoriet)) : GEEN), [basis, laag, favo]);
  // Een favoriet die we nog niet benaderden, zie je alleen als je op Favoriet filtert.
  const favoLos = useMemo(() => (favo ? basis.filter((p) => !p.ons && p.favoriet && !uitLaag.includes(p)) : GEEN), [basis, favo, uitLaag]);
  const gevonden = useMemo(() => (zoekt ? sorteer(plekken.filter((p) => basisOk(p, f, seizoen)), hoe) : GEEN), [plekken, f, hoe, zoekt]);
  const groepen = useMemo(() => groepeer(getoond), [getoond]);
  const laagLijst = useMemo(() => sorteer([...uitLaag, ...favoLos], hoe === 'match' ? 'slim' : hoe), [uitLaag, favoLos, hoe]);
  const groepLijst = useMemo(() => (groep ? sorteer(groep.leden.map((p) => perId.get(p.id)).filter(Boolean), groep.bol ? hoe : 'slim') : GEEN), [groep, perId, hoe]);
  const v = useMemo(() => voortgang(plekken), [plekken]);
  const selP = sel ? perId.get(sel) : null;
  const inLijst = zoekt ? gevonden : groep ? groepLijst : [...groepen.flatMap((g) => g.plekken), ...laagLijst];
  const navLijst = reeks ? reeks.map((id) => perId.get(id)).filter(Boolean) : inLijst;
  useEffect(() => { if (!sel) setReeks(null); }, [sel]);

  // De kaart maken, één keer. Hij past zich op onze eigen plekken.
  useEffect(() => {
    let weg = false;
    maakKaart(kaartEl.current, {
      centrum,
      eigen: getoond,
      opKies: (x) => kiesRef.current(x),
      opWijs: (id, alleenWeg, g) => setWijs((oud) => {
        if (id) return oud?.id === id ? oud : { id, groep: g || null };
        return !oud || (alleenWeg && oud.id !== alleenWeg) ? oud : null;
      }),
      opOndergrond: (ok) => setOndergrond(ok),
    }).then((k) => {
      if (weg) { k.weg(); return; }
      kaart.current = k;
      setKaartKlaar(true);
      if (sel) k.naar(perId.get(sel));
    }).catch(() => setKaartFout(true));
    return () => { weg = true; kaart.current?.weg(); kaart.current = null; };
  }, []);
  const kiesRef = useRef(null);
  kiesRef.current = ({ plek, groep: g }) => {
    if (plek) { setSel(plek.id); setReeks(null); zijRef.current?.scrollTo?.({ top: 0 }); }
    if (g) {
      setSel(null);
      setGroep(g);
      setMeer(STAP);
      if (f.q) setF({ ...f, q: '' });
      const zij = zijRef.current;
      zij?.scrollTo?.({ top: 0 });
      // Op een smal scherm staat de lijst onder de kaart.
      if (window.matchMedia('(max-width: 1100px)').matches) zij?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Tekenen als er iets verandert.
  const pins = useMemo(() => (zoekt ? gevonden.filter((p) => p.ons) : getoond).filter((p) => p.lat != null), [zoekt, gevonden, getoond]);
  const bollen = useMemo(() => (!zoekt && laag === 'alles' ? uitLaag.filter((p) => p.lat != null) : GEEN), [zoekt, laag, uitLaag]);
  const stippen = useMemo(() => (zoekt ? gevonden.filter((p) => !p.ons) : [...(laag === 'alles' ? [] : uitLaag), ...favoLos]).filter((p) => p.lat != null), [zoekt, gevonden, laag, uitLaag, favoLos]);
  const wijsP = wijs && !wijs.groep ? perId.get(wijs.id) : null;
  const metHeleDatabase = !zoekt && laag === 'alles' && vlekkenAan;
  useLayoutEffect(() => {
    kaart.current?.teken({
      pins, stippen, bollen, sel, hover: wijs?.id || null, plaats: groep?.id || null,
      extra: [selP, wijsP].filter((p, i, l) => p && l.indexOf(p) === i),
      ringen: metHeleDatabase,
      vlekken: metHeleDatabase && Array.isArray(team.vlekken) ? team.vlekken : GEEN,
    });
  }, [pins, stippen, bollen, sel, wijs, groep, perId, metHeleDatabase, team.vlekken, kaartKlaar]);

  // Wie iets zoekt dat buiten beeld ligt, ziet het toch.
  useEffect(() => {
    if (!zoekt) return undefined;
    const t = setTimeout(() => kaart.current?.toon(gevonden), 350);
    return () => clearTimeout(t);
  }, [gevonden, zoekt]);

  // Het kaartje komt pas na het tekenen: dan is bekend waar de pin ligt.
  const [plaatsKaartje, setPlaatsKaartje] = useState(null);
  useLayoutEffect(() => {
    const q = wijs && wijs.id !== sel ? kaart.current?.waar(wijs.id) : null;
    const el = kaartEl.current;
    setPlaatsKaartje(q && el && q.x > -10 && q.y > -10 && q.x < el.clientWidth + 10 && q.y < el.clientHeight + 10 ? q : null);
  }, [wijs, sel, pins, stippen, bollen]);

  // Escape sluit eerst het kaartje, dan de plek, dan de lijst van een bol.
  useEffect(() => {
    const toets = (e) => {
      if (e.key !== 'Escape') return;
      if (sel) setSel(null); else if (!wijs) setGroep(null);
      setWijs(null);
    };
    window.addEventListener('keydown', toets);
    return () => window.removeEventListener('keydown', toets);
  }, [sel, wijs]);

  const kies = (p, uitLijst = false) => {
    setSel(p.id);
    setWijs(null);
    if (uitLijst) setReeks(inLijst.map((x) => x.id));
    kaart.current?.naar(p);
    zijRef.current?.scrollTo?.({ top: 0 });
  };

  // ---------- schrijven naar het postvak ----------
  // Klikken op de kaart zijn administratie: een script zet ze binnen een paar minuten in de lijst. De rest leest Groovy.
  const schrijfPlek = plekSchrijver(team, ctx);

  // ---------- kop ----------
  const doel = team.cijfers?.doel;
  const run = volgendeRun(team.cfg.ritme);
  const chips = [];
  if (zoekt) chips.push({ l: `Zoekt op "${f.q.trim()}"`, aria: 'Wis de zoekopdracht', weg: () => setF({ ...f, q: '' }) });
  for (const fam of FAMILIES) if (!f.fams[fam.k]) chips.push({ l: `Zonder ${fam.l.toLowerCase()}`, aria: `Toon ${fam.l.toLowerCase()} weer`, weg: () => setF({ ...f, fams: { ...f.fams, [fam.k]: true } }) });
  for (const t of ['S', 'A', 'B', 'C']) if (!f.tiers[t]) chips.push({ l: `Zonder ${TIER[t].l.toLowerCase()} (${t})`, aria: `Toon tier ${t} weer`, weg: () => setF({ ...f, tiers: { ...f.tiers, [t]: true } }) });
  for (const [k, l] of [['nu', 'Wat past nu'], ['mail', 'Met mailadres'], ['live', 'Heeft live muziek']]) if (f[k]) chips.push({ l, aria: `Haal ${l.toLowerCase()} weg`, weg: () => setF({ ...f, [k]: false }) });
  const aantalFilters = chips.length - (zoekt ? 1 : 0);
  const klaar = openItems(team).concepten.length;
  const nietsBenaderd = !plekken.some((p) => p.ons);
  const zonderPunt = getoond.filter((p) => p.lat == null).length;
  const tel = (k) => ons.filter((p) => p.groep === k).length;

  const rij = (p) => html`<${Rij} key=${p.id} p=${p} actief=${p.id === sel || p.id === wijs?.id}
    kies=${() => kies(p, true)} over=${() => setWijs({ id: p.id, groep: null })} weg=${() => setWijs((x) => (x?.id === p.id ? null : x))} />`;
  const sorteerKeus = html`<label class="kr-sorteer"><span class="sr">Sorteer</span>
    <select value=${hoe} onChange=${(e) => setHoe(e.target.value)} aria-label="Sorteer de lijst">
      ${SORTEREN.map(([k, l]) => html`<option value=${k}>${l}</option>`)}
    </select></label>`;
  const stuk = (lijst) => html`<ul class="kr-rijen">${lijst.slice(0, meer).map(rij)}</ul>
    ${lijst.length > meer ? html`<button type="button" class="knop kr-meer" onClick=${() => setMeer(meer + STAP)}>Toon meer (${getal(lijst.length - meer)} over)</button>` : null}`;

  let lijst;
  if (zoekt) {
    lijst = html`<div class="kr-lijstkop"><div><div class="kr-aantal">${getal(gevonden.length)} gevonden</div><div class="sub">In alles, ook in de database</div></div>${sorteerKeus}</div>
      ${gevonden.length ? stuk(gevonden) : html`<div class="kr-leeg"><b>Niets gevonden</b><div class="sub">Probeer een andere naam of plaats.</div></div>`}`;
  } else if (groep) {
    lijst = html`<div class="kr-lijstkop"><div>
        <button type="button" class="link kr-terugalles" onClick=${() => { setGroep(null); setMeer(STAP); }}>‹ Alles</button>
        <div class="kr-aantal">${groep.titel}</div>
        <div class="sub">${groep.bol ? `${getal(groepLijst.length)} nog niet benaderd, beste eerst` : 'Ze liggen op de kaart te dicht bij elkaar'}</div>
      </div><div class="kr-lijstacties">${groep.bol ? sorteerKeus : null}<button type="button" class="knop klein" onClick=${() => kaart.current?.zoomNaar(groepLijst)}>Inzoomen</button></div></div>
      ${stuk(groepLijst)}`;
  } else {
    lijst = html`
      ${klaar ? html`<a class="kr-klaarregel" href=${isKantoor(team) ? `#/t/${team.id}/tab/vandaag` : `#/t/${team.id}/k/te-versturen`}>${klaar === 1 ? '1 bericht klaar om te versturen' : `${klaar} berichten klaar om te versturen`} ›</a>` : null}
      ${groepen.map((g) => html`<section class="kr-groep" key=${g.k}>
        <button type="button" class=${`kr-groepkop g-${g.k}`} aria-expanded=${!dicht[g.k]} onClick=${() => setDicht({ ...dicht, [g.k]: !dicht[g.k] })}>
          <span class="kr-pijl" aria-hidden="true">${dicht[g.k] ? '▸' : '▾'}</span>${g.l}<span class="kr-tel">${getal(g.plekken.length)}</span></button>
        ${dicht[g.k] ? null : html`<ul class="kr-rijen">${g.plekken.map(rij)}</ul>`}
      </section>`)}
      ${zonderPunt ? html`<p class="sub kr-zonderpunt">${zonderPunt === 1 ? 'Eén plek hiervan heeft' : `${zonderPunt} plekken hiervan hebben`} nog geen punt op de kaart.</p>` : null}
      ${laagLijst.length ? html`<section class="kr-groep">
        <div class="kr-lijstkop"><div><div class="kr-aantal">${laag ? LAGEN.find(([k]) => k === laag)[1] : 'Favoriet'}</div>
          <div class="sub">${getal(laagLijst.length)} nog niet benaderd${laag === 'alles' ? '. Klik op een bol voor één plaats.' : ''}</div></div>${sorteerKeus}</div>
        ${stuk(laagLijst)}</section>` : null}
      ${!groepen.length && !laagLijst.length ? html`<div class="kr-leeg"><b>${nietsBenaderd ? 'Nog niets benaderd' : 'Niets om te tonen'}</b>
        <div class="sub">${nietsBenaderd ? 'Heb je een bericht verstuurd, dan komt de plek hier te staan.' : 'Zet hierboven een stand aan of wis een filter.'}</div></div>` : null}`;
  }

  return html`<main class="kaart-tab glas">
    <div class="kr-kop">
      <div class="kr-titel">
        <div class="kanaal-naam">Onze kaart</div>
        <div class="kr-cijfers">${getal(v.benaderd)} benaderd · ${getal(v.gesprek)} in gesprek · ${doel ? `${getal(v.optredens)} van ${doel.streef} geboekt` : `${getal(v.optredens)} geboekt`}</div>
      </div>
      <div class="kr-kopknoppen">
        ${run ? html`<span class="kr-run">Volgende run: ${kortDatum(run)}</span>` : null}
        <button type="button" class=${'kr-lens zacht' + (paneel === 'voortgang' ? ' open' : '')} aria-expanded=${paneel === 'voortgang'}
          onClick=${() => setPaneel(paneel === 'voortgang' ? null : 'voortgang')}>Voortgang</button>
        <button type="button" class=${'kr-lens zacht' + (paneel === 'filters' ? ' open' : '')} aria-expanded=${paneel === 'filters'}
          onClick=${() => setPaneel(paneel === 'filters' ? null : 'filters')}>Filters${aantalFilters ? html`<span class="kr-tel donker">${aantalFilters}</span>` : null}</button>
      </div>
    </div>

    <div class="kr-lenzen" role="group" aria-label="Wat er op de kaart staat">
      ${STANDEN.map((k) => html`<button type="button" key=${k} class=${'kr-lens' + (standen[k] ? '' : ' uit')} aria-pressed=${standen[k]} onClick=${() => { setStanden({ ...standen, [k]: !standen[k] }); setGroep(null); }}>
        <${Stip} k=${k} maat=${16} />${GROEP[k].kort || GROEP[k].l}<span class="kr-tel">${getal(tel(k))}</span></button>`)}
      <button type="button" class=${'kr-lens' + (favo ? ' aan' : '')} aria-pressed=${favo} onClick=${() => { setFavo(!favo); setGroep(null); }}><${Hartje} />Favoriet<span class="kr-tel">${getal(basis.filter((p) => p.favoriet).length)}</span></button>
      <span class="kr-scheiding"></span>
      <span class="kr-ook"><span class="sub">Toon ook:</span>
      <button type="button" class=${'kr-lens' + (nooit ? ' aan' : '')} aria-pressed=${nooit} onClick=${() => { setNooit(!nooit); setGroep(null); }}><${Stip} k="nooit" />Niet meer mailen<span class="kr-tel">${getal(tel('nooit'))}</span></button></span>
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
              onInput=${(e) => { setF({ ...f, q: e.target.value }); setMeer(STAP); setGroep(null); }} />
          </div>
          ${lijst}
        </div>
        ${selP ? html`<${Plek} key=${selP.id} p=${selP} team=${team} ctx=${ctx} gesorteerd=${navLijst} run=${run}
          sluit=${() => setSel(null)} kies=${kies} schrijfPlek=${schrijfPlek} />` : null}
      </section>

      <section class="kr-kaart" aria-label="Kaart">
        <div class="kr-leaflet" ref=${kaartEl}></div>
        <div class="kr-laagkeus" role="group" aria-label="Nog niet benaderd">
          <span class="sub">Nog niet benaderd:</span>
          <span class="kr-laagknoppen">${LAGEN.map(([k, l]) => html`<button type="button" key=${k} class=${'kr-laagknop' + (laag === k ? ' aan' : '')} aria-pressed=${laag === k}
            onClick=${() => { setLaag(laag === k ? null : k); setGroep(null); setMeer(STAP); }}>${l}<span class="kr-tel">${getal(basis.filter((p) => laagOk(p, k)).length)}</span></button>`)}</span>
        </div>
        ${kaartFout || !team.geo || ondergrond === false ? html`<div class="kr-kaartmelding" role="status">${kaartFout ? 'De kaart laadt niet. De lijst werkt gewoon.' : !team.geo ? 'Nog geen coördinaten. Die komen na de volgende run van Groovy.' : 'De ondergrond laadt niet. De pins werken gewoon.'}</div>` : null}
        ${nietsBenaderd && !laag && !zoekt ? html`<div class="kr-kaartleeg">Nog niets benaderd. Druk je bij een bericht op "Ik heb hem verstuurd", dan komt de plek hier op de kaart.</div>` : null}
        <div class="kr-knoppen">
          <button type="button" aria-label="Inzoomen" title="Inzoomen" onClick=${() => kaart.current?.zoomIn()}>+</button>
          <button type="button" aria-label="Uitzoomen" title="Uitzoomen" onClick=${() => kaart.current?.zoomUit()}>−</button>
          <button type="button" aria-label="Alles in beeld" title="Alles in beeld" onClick=${() => { if (laag || !kaart.current?.past(pins)) kaart.current?.heleRegio(); }}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8" /><circle cx="12" cy="12" r="2.2" fill="currentColor" /><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
          </button>
        </div>
        ${plaatsKaartje && (wijsP || wijs?.groep) ? html`<${Kaartje} plek=${wijsP} groep=${wijs.groep} plaats=${plaatsKaartje} vlak=${kaartEl.current} />` : null}
      </section>
    </div>
    ${selP ? html`<button type="button" class="kr-schaduw" aria-label="Sluit de plek" onClick=${() => setSel(null)}></button>` : null}
  </main>`;
}

function Rij({ p, actief, kies, over, weg }) {
  const wat = laatste(p);
  return html`<li>
    <button type="button" class=${'kr-rij' + (actief ? ' actief' : '')} data-id=${p.id} onClick=${kies} onMouseEnter=${over} onMouseLeave=${weg} onFocus=${(e) => { if (e.currentTarget.matches(':focus-visible')) over(); }} onBlur=${weg}>
      <span class="kr-rijpin" aria-hidden="true">
        ${p.ons ? html`<svg viewBox="0 0 34 34" width="34" height="34"><${Pin} p=${p} x=${17} y=${17} kaal=${true} /></svg>`
          : html`<span class=${`kr-rijicoon${p.groep === 'nee' ? ' nee' : ''}`}><${Icoon} fam=${p.fam} maat=${17} kleur=${p.groep === 'nee' ? '#3A3A3C' : '#6B7280'} /></span>`}
        ${p.keuze ? html`<span class="kr-keuzenr">${p.keuze.nummer}</span>` : null}
      </span>
      <span class="kr-rijtekst">
        <span class="kr-rijnaam">${p.naam}${p.favoriet ? html` <${Hartje} /><span class="sr">favoriet</span>` : null}${p.optredens.length > 1 ? html` <span class="kr-keer">${p.optredens.length}×</span>` : null}</span>
        <span class="kr-rijsub">${p.ons ? [p.plaats, wat].filter(Boolean).join(' · ') : [soortNaam(p.soort), p.plaats, p.km != null ? kmTekst(p.km) : ''].filter(Boolean).join(' · ')}</span>
        ${p.ons ? null : html`<span class="kr-rijpillen">${p.groep === 'nee' ? html`<${StandPil} p=${p} />` : null}<${TierPil} tier=${p.tier} />${p.concept ? html`<span class="kr-wacht">bericht klaar</span>` : p.opdracht ? html`<span class="kr-wacht">${p.opdracht === 'benaderen' ? 'Groovy schrijft' : 'overslaan'}</span>` : null}</span>`}
        ${p.keuze?.reden ? html`<span class="kr-reden">${p.keuze.reden}</span>` : null}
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
        ${schakel(vlekkenAan, 'Ringen en witte vlekken', vlekken ? `Alleen bij Hele database. ${getal(vlekken.length)} woonplaatsen binnen 30 km hebben nog geen plek` : 'Alleen bij Hele database', () => setVlekkenAan(!vlekkenAan))}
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
      ${doel ? html`<div class="kr-doel"><b>${getal(v.optredens)} van ${doel.streef} geboekt</b>, streefdoel ${doel.wanneer || ''}</div>` : null}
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
      <p class="sub">Groovy werkt van binnen naar buiten.${vlekken?.length ? ` ${getal(vlekken.length)} woonplaatsen binnen 30 km hebben nog geen enkele plek: je ziet ze bij Hele database.` : ''}</p>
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
  const [reactie, setReactie] = useState(null);
  const r = p.r;
  const zet = p.aanZet;
  const c = p.concept;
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
  const scout = scoutVan(team, p.id);
  const verstuurd = p.concepten.find(({ s }) => ['verstuurd', 'aangepast verstuurd'].includes(s.status));
  // Een opdracht geef je bij een plek die nog niet benaderd is, of die na een nee weer mag. Een gegeven opdracht kun je intrekken.
  const magWeer = p.groep === 'nuniet' && isDag(r.volgende_datum) && r.volgende_datum <= vandaagIso();
  const magOpdracht = !p.slot && (((p.groep === 'open' || magWeer) && !c) || !!p.opdracht);

  const geantwoord = () => doe(() => (zet.open && zet.bericht
    ? ctx.schrijfPostvak(team.id, { soort: 'antwoord', op: zet.bericht.id, tekst: 'Ik heb geantwoord.' }, `Tom: geantwoord (${p.naam})`)
    : schrijfPlek(p, 'stand', 'in gesprek', { aan_zet: 'zij', tekst: 'Tom heeft geantwoord' })), 'Mooi. Nu zijn zij aan zet.');
  const kanaalReactie = (team.cfg.kanalen || []).includes('aanvragen') ? 'aanvragen' : (team.cfg.kanalen || []).includes('reacties') ? 'reacties' : 'updates';
  const stuurReactie = () => doe(() => ctx.schrijfPostvak(team.id, { soort: 'reactie', op: verstuurd.c.pad, kanaal: kanaalReactie, contact: p.id, tekst: reactie.trim() },
    `Tom: reactie van ${p.naam}`).then(() => setReactie(null)), 'Doorgegeven. Groovy maakt een voorstel voor je antwoord.');

  const hist = geschiedenis(team, p);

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
      <div>
        <h2 class="kr-pleknaam">${p.naam}</h2>
        <div class="sub">${soortNaam(p.soort)}${p.plaats ? ` · ${p.plaats}` : ''}${p.km != null && p.km >= 1 ? ` · ${kmTekst(p.km)}` : ''}</div>
        ${isKantoor(team) ? html`<a class="link kr-dossier" href=${`#/t/${team.id}/tab/pijplijn/${encodeURIComponent(p.id)}`}>Open het dossier ›</a>` : null}
        <div class="kr-rijpillen"><${TierPil} tier=${p.tier} lang=${true} />${p.live === 'ja' ? html`<span class="kr-pil kr-live">Heeft live muziek</span>` : null}</div>
      </div>
    </div>

    <div class="kr-plekstand"><${Samenvatting} p=${p} />${p.wordtVerwerkt ? html`<span class="kr-wacht">wordt verwerkt</span>` : null}</div>

    ${melding ? html`<div class="kr-klaar" role="status">${melding}</div>` : null}

    ${zet ? html`<div class="kr-taak">
      <div class="kr-taakkop">${TODO_KOP.reactie}</div>
      ${zet.bericht ? html`<div class="kr-taaktekst md-in">${zet.bericht.titel ? html`<b>${zet.bericht.titel}</b>` : null}<${Md} tekst=${zet.bericht.tekst || ''} /></div>`
        : html`<div class="kr-taakreden">Ze reageerden. Antwoord ze zelf, vanuit je mail of met een telefoontje.</div>`}
      <div class="knoppen">
        ${mail ? html`<button type="button" class="knop" onClick=${() => kopie(mail, 'mail')}>${gekopieerd === 'mail' ? 'Gekopieerd' : 'Kopieer mailadres'}</button>` : null}
        <button type="button" class="knop p" disabled=${bezig} onClick=${geantwoord}>Ik heb geantwoord</button>
      </div>
    </div>` : null}
    ${c ? html`<div class="kr-taak">
      <div class="kr-taakkop">${TODO_KOP[c.soort] || TODO_KOP.concept}</div>
      <${ConceptTaak} team=${team} ctx=${ctx} c=${c} plekNaam=${p.naam} email=${p.email} opMelding=${setMelding} />
    </div>` : null}

    ${p.keuze && !c ? html`<div class="kr-keuze"><b>Keuze ${p.keuze.nummer} van Groovy deze week.</b> ${p.keuze.reden}</div>` : null}
    ${magOpdracht ? html`<div class="kr-blokje"><div class="kr-opdracht">
        <div class="kr-bloknaam">Opdracht voor Groovy</div>
        ${!p.opdracht ? html`<div class="kr-twee">
          <button type="button" class="knop kr-oranje" disabled=${bezig} onClick=${() => doe(() => schrijfPlek(p, 'benaderen'))}>Schrijf een bericht</button>
          <button type="button" class="knop" disabled=${bezig} onClick=${() => doe(() => schrijfPlek(p, 'overslaan'))}>Sla deze over</button>
        </div>` : html`<div class="kr-wachtbox">
          <div><b>${p.opdracht === 'benaderen' ? 'Groovy maakt een bericht voor deze plek' : 'Groovy slaat deze plek over'}</b>
            ${p.opdrachtWacht ? html`<div class="sub">${runTekst} <span class="kr-wacht">wacht op Groovy</span></div>` : null}</div>
          <button type="button" class="link" disabled=${bezig} onClick=${() => doe(() => schrijfPlek(p, p.opdracht, 'ingetrokken'))}>Ongedaan</button>
        </div>`}
      </div></div>` : null}

    <${Gebeurd} p=${p} team=${team} bezig=${bezig} doe=${doe} schrijfPlek=${schrijfPlek} />

    ${verstuurd && ['wacht', 'stil', 'gesprek'].includes(p.groep) ? html`<div class="kr-reactie">
      ${reactie === null ? html`<button type="button" class="link" onClick=${() => setReactie('')}>Laat Groovy een antwoord voorstellen</button>` : html`
        <label class="form-label" for="kr-reactie">Plak het antwoord dat je kreeg</label>
        <textarea id="kr-reactie" rows="4" value=${reactie} onInput=${(e) => setReactie(e.target.value)}></textarea>
        <div class="knoppen"><button type="button" class="knop p" disabled=${bezig || !reactie.trim()} onClick=${stuurReactie}>Doorgeven</button>
          <button type="button" class="knop" onClick=${() => setReactie(null)}>Annuleer</button></div>`}
    </div>` : null}

    ${scout ? html`<a class="kr-scoutlink" href=${scout.href}>Scoutrapport week ${weekNr(scout.week)}${scout.uitgelicht ? '' : ', ook gekozen'} ›</a>` : null}
    ${r.kennismakingslink ? html`<div class="kr-pagina"><${PaginaKnop} link=${r.kennismakingslink} /><span class="sub">Wat ${p.naam} te zien krijgt</span></div>` : null}

    <${OverPlek} p=${p} ctx=${ctx} />

    <div class="kr-sectie">
      <div class="kr-bloknaam">Geschiedenis</div>
      ${hist.length ? html`<ul class="kr-hist">${hist.map((h) => html`<li><span class="kr-histdatum">${h.d}</span><span>${h.t}${h.wacht ? html` <span class="kr-wacht">wacht op Groovy</span>` : null}</span></li>`)}</ul>`
        : html`<div class="sub">Nog geen contact gehad.</div>`}
    </div>

    <${Notitie} p=${p} bezig=${bezig} doe=${doe} schrijfPlek=${schrijfPlek} />
  </aside>`;
}

// Hoe je een plek bereikt en wat we ervan weten. Staat op de kaart en in het dossier van een plek.
export function OverPlek({ p, ctx }) {
  const [gekopieerd, setGekopieerd] = useState(false);
  const r = p.r;
  const kopie = async (tekst) => {
    if (!await kopieer(tekst || '')) { ctx.toon('Kopiëren lukte niet. Selecteer de tekst zelf.', 'fout'); return; }
    setGekopieerd(true);
    setTimeout(() => setGekopieerd(false), 1800);
  };
  const links = [
    ['Website', r.website], ['Contactformulier', r.contactformulier], ['Facebook', r.facebook], ['Instagram', r.instagram],
  ].map(([l, u]) => [l, veiligeUrl(u)]).filter(([, u]) => u);
  const route = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.naam, r.bezoekadres, p.plaats].filter(Boolean).join(' '))}`;
  const adres = [r.bezoekadres, r.postcode, p.plaats].filter(Boolean).join(', ');
  const punt = { adres: 'Op het adres', postcode: 'Midden van de postcode', plaats: `Midden van ${p.plaats || 'de plaats'}: het adres is niet bekend`, geen: 'Nog geen punt op de kaart' }[p.precisie];

  return html`
    <div class="kr-sectie">
      <div class="kr-bloknaam">Contact</div>
      ${p.email ? html`<div class="kr-mail"><span>✉</span><span class="kr-mailadres">${p.email}</span>
        <button type="button" class="knop klein" onClick=${() => kopie(p.email)}>${gekopieerd ? 'Gekopieerd' : 'Kopieer'}</button></div>`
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
    </div>`;
}

export function Notitie({ p, bezig, doe, schrijfPlek }) {
  const [notitie, setNotitie] = useState('');
  return html`<div class="kr-sectie">
      <label class="kr-bloknaam" for="kr-notitie">Notitie</label>
      <textarea id="kr-notitie" rows="3" placeholder="Bijvoorbeeld: kennen de eigenaar" value=${notitie} onInput=${(e) => setNotitie(e.target.value)}></textarea>
      <div class="knoppen"><button type="button" class="knop" disabled=${bezig || !notitie.trim()}
        onClick=${() => doe(() => schrijfPlek(p, 'notitie', '', { tekst: notitie.trim() }).then(() => setNotitie('')), 'Notitie bewaard. Groovy zet hem bij de plek.')}>Bewaar notitie</button></div>
    </div>`;
}

// ---------- Wat is er gebeurd? ----------

const KLIK_NAAM = { 'in gesprek': 'Positief antwoord', 'nu-niet': 'Nu niet', afgewezen: 'Past niet bij ons', [SLOT]: 'Niet meer mailen' };
const klikNaam = (k) => (k.actie === 'optreden' ? `Optreden op ${kortDag(k.waarde)}` : k.actie === 'optreden-vervallen' ? `Optreden van ${kortDag(k.waarde)} vervallen` : k.actie === 'optie' ? `Optie op ${kortDag(k.waarde)}` : k.actie === 'optie-vervallen' ? `Optie van ${kortDag(k.waarde)} vervallen` : KLIK_NAAM[k.waarde] || k.waarde);

// Een datum een aantal maanden verder. 30 november plus 3 maanden is de laatste dag van februari.
function overMaanden(iso, n) {
  const [j, m, d] = iso.split('-').map(Number);
  const eind = new Date(Date.UTC(j, m - 1 + n + 1, 0, 12)).getUTCDate();
  return new Date(Date.UTC(j, m - 1 + n, Math.min(d, eind), 12)).toISOString().slice(0, 10);
}
const WEER = [['3', 'Over 3 maanden', 3], ['6', 'Over een half jaar', 6], ['12', 'Volgend jaar', 12], ['datum', 'Kies een datum', 0]];

function KiesDatum({ keus, setKeus, eigen, setEigen, nu }) {
  return html`<fieldset class="kr-keuzes"><legend>Wanneer mag Groovy het weer proberen?</legend>
    ${WEER.map(([k, l, n]) => html`<label class=${'kr-radio' + (keus === k ? ' aan' : '')} key=${k}><input type="radio" name="kr-weer" checked=${keus === k} onChange=${() => setKeus(k)} />
      <span>${l}${n ? html`<span class="sub">vanaf ${dagTekst(overMaanden(nu, n))}</span>` : null}</span></label>`)}
    ${keus === 'datum' ? html`<input type="date" class="kr-datum" aria-label="Weer proberen vanaf" min=${nu} value=${eigen} onInput=${(e) => setEigen(e.target.value)} />` : null}
  </fieldset>`;
}

export function Gebeurd({ p, team, bezig, doe, schrijfPlek }) {
  const nu = vandaagIso();
  const [form, setForm] = useState(null); // antwoord, nuniet, optie, geboekt, nooit, slot
  const [aanZet, setAanZet] = useState('tom');
  const [tekst, setTekst] = useState('');
  const [keus, setKeus] = useState(null);
  const [eigen, setEigen] = useState(p.groep === 'nuniet' && isDag(p.r.volgende_datum) ? p.r.volgende_datum : '');
  const [dag, setDag] = useState('');
  const vanaf = keus === 'datum' ? eigen : keus ? overMaanden(nu, Number(keus)) : '';
  const vanafGoed = isDag(vanaf) && vanaf > nu;
  const klik = laatsteKlik(team, p.id);

  const open = (welke) => { setForm(form === welke ? null : welke); setTekst(''); };
  // Een klaarstaand concept gaat niet meer weg. Staat het ook in Gmail, dan gooit Tom het daar zelf weg.
  const gmail = (alles) => (p.concept && p.concept.gmail_concept && (alles || p.concept.soort === 'herinnering') ? ' Het bericht dat klaarstond gaat niet meer weg. Het staat ook nog in Gmail: gooi het daar weg.' : '');
  const zet = (actie, waarde, extra, klaar) => doe(() => schrijfPlek(p, actie, waarde, extra).then(() => { setForm(null); setTekst(''); setKeus(null); setDag(''); }), klaar);
  const terug = (extra, klaar) => zet('terugdraaien', klik.id, extra, klaar);
  const wat = tekst.trim();
  // Staat er een optie, dan is dat meestal de dag die geboekt wordt.
  const openGeboekt = () => { open('geboekt'); if (form !== 'geboekt') setDag(p.opties[0]?.datum || (p.afspraak.datum >= nu ? p.afspraak.datum : '') || ''); };
  const openOptie = () => { open('optie'); if (form !== 'optie') setDag(p.afspraak.datum >= nu && !p.opties.some((o) => o.datum === p.afspraak.datum) ? p.afspraak.datum : ''); };

  if (p.slot) {
    const eigenKlik = klik && klik.actie === 'stand' && klik.waarde === SLOT;
    return html`<div class="kr-blokje kr-slot">
      <div class="kr-bloknaam">Op slot</div>
      <div>Niet meer mailen. Er komt geen bericht meer voor deze plek, van geen enkel team.</div>
      ${form !== 'slot' ? html`<div class="knoppen"><button type="button" class="knop" onClick=${() => open('slot')}>Van het slot halen</button></div>` : html`
        <div class="kr-vraag"><b>Zeker weten?</b> Ze vroegen om geen berichten meer. Haal ze er alleen af als dat een vergissing was of als zij zelf weer contact zoeken.</div>
        ${eigenKlik ? null : html`<${KiesDatum} keus=${keus} setKeus=${setKeus} eigen=${eigen} setEigen=${setEigen} nu=${nu} />`}
        <div class="knoppen">
          <button type="button" class="knop p" disabled=${bezig || (!eigenKlik && !vanafGoed)} onClick=${() => (eigenKlik
            ? terug({ van_slot: true }, 'Van het slot. Alles staat weer zoals het was.')
            : zet('stand', 'nu-niet', { vanaf, van_slot: true }, `Van het slot. Groovy mag het weer proberen vanaf ${dagTekst(vanaf)}.`))}>Ja, haal van het slot</button>
          <button type="button" class="knop" onClick=${() => setForm(null)}>Annuleer</button>
        </div>`}
    </div>`;
  }

  const knop = (k, welke, l, klikt) => html`<button type="button" class=${'kr-gknop' + (form === welke ? ' aan' : '')} aria-expanded=${klikt ? undefined : form === welke} disabled=${bezig} onClick=${klikt || { geboekt: openGeboekt, optie: openOptie }[welke] || (() => open(welke))}><${Stip} k=${k} maat=${20} />${l}</button>`;
  const watZeiden = html`<label class="form-label" for="kr-wat">Wat zeiden ze? <span class="sub">mag leeg</span></label>
    <textarea id="kr-wat" rows="2" value=${tekst} onInput=${(e) => setTekst(e.target.value)}></textarea>`;
  const annuleer = html`<button type="button" class="knop" onClick=${() => setForm(null)}>Annuleer</button>`;

  return html`<div class="kr-blokje">
    <div class="kr-bloknaam">Wat is er gebeurd?</div>
    <div class="kr-gknoppen">
      ${knop('gesprek', 'antwoord', 'Positief antwoord')}
      ${knop('nuniet', 'nuniet', p.groep === 'nuniet' ? 'Nu niet: andere datum' : 'Nu niet')}
      ${knop('optie', 'optie', p.opties.length ? 'Nog een optie' : 'Optie')}
      ${knop('geboekt', 'geboekt', p.optredens.length ? 'Nog een optreden' : 'Geboekt')}
      ${knop('nooit', 'nooit', 'Niet meer mailen')}
      ${p.groep === 'nee' ? null : knop('nee', 'nee', 'Past niet bij ons', () => zet('stand', 'afgewezen', {}, `Genoteerd: past niet bij ons.${gmail(true)}`))}
      <button type="button" class="kr-gknop" aria-pressed=${p.favoriet} disabled=${bezig} onClick=${() => zet('favoriet', p.favoriet ? 'uit' : 'aan', {}, p.favoriet ? 'Geen favoriet meer.' : 'Favoriet, met een hartje op de kaart.')}><${Hartje} />${p.favoriet ? 'Geen favoriet meer' : 'Maak favoriet'}</button>
    </div>

    ${form === 'antwoord' ? html`<div class="kr-form">
      <fieldset class="kr-keuzes twee"><legend>Wie is er aan zet?</legend>
        ${[['tom', 'Ik', 'ik moet nog antwoorden'], ['zij', 'Zij', 'ik wacht op hen']].map(([k, l, s]) => html`<label class=${'kr-radio' + (aanZet === k ? ' aan' : '')} key=${k}><input type="radio" name="kr-zet" checked=${aanZet === k} onChange=${() => setAanZet(k)} /><span>${l}<span class="sub">${s}</span></span></label>`)}
      </fieldset>
      ${watZeiden}
      <div class="knoppen"><button type="button" class="knop p" disabled=${bezig} onClick=${() => zet('stand', 'in gesprek', { aan_zet: aanZet, tekst: wat }, `Mooi, in gesprek. ${aanZet === 'tom' ? 'Jij bent aan zet.' : 'Zij zijn aan zet.'}${gmail(false)}`)}>Opslaan</button>${annuleer}</div>
    </div>` : null}

    ${form === 'nuniet' ? html`<div class="kr-form">
      <${KiesDatum} keus=${keus} setKeus=${setKeus} eigen=${eigen} setEigen=${setEigen} nu=${nu} />
      ${watZeiden}
      <div class="knoppen"><button type="button" class="knop p" disabled=${bezig || !vanafGoed} onClick=${() => zet('stand', 'nu-niet', { vanaf, tekst: wat }, `Genoteerd. Groovy laat deze plek met rust tot ${dagTekst(vanaf)}.${gmail(true)}`)}>Opslaan</button>${annuleer}</div>
    </div>` : null}

    ${form === 'optie' ? html`<div class="kr-form">
      <label class="form-label" for="kr-optiedag">Welke dag houden jullie vast?</label>
      <input type="date" id="kr-optiedag" class="kr-datum" min=${nu} value=${dag} onInput=${(e) => setDag(e.target.value)} />
      ${[...p.opties, ...p.optredens].some((o) => o.datum === dag) ? html`<div class="sub">Deze dag staat er al.</div>` : null}
      <label class="form-label" for="kr-optietekst">Notitie <span class="sub">mag leeg</span></label>
      <input type="text" id="kr-optietekst" placeholder="Bijvoorbeeld: zomerborrel, ze beslissen eind mei" value=${tekst} onInput=${(e) => setTekst(e.target.value)} />
      <div class="knoppen"><button type="button" class="knop p" disabled=${bezig || !isDag(dag) || dag < nu || [...p.opties, ...p.optredens].some((o) => o.datum === dag)} onClick=${() => zet('optie', dag, { tekst: wat }, `Optie genoteerd: ${dagTekst(dag)}. Wordt het zeker, kies dan Geboekt.${gmail(false)}`)}>Opslaan</button>${annuleer}</div>
    </div>` : null}

    ${form === 'geboekt' ? html`<div class="kr-form">
      <label class="form-label" for="kr-dag">Datum van het optreden</label>
      <input type="date" id="kr-dag" class="kr-datum" value=${dag} onInput=${(e) => setDag(e.target.value)} />
      ${p.optredens.some((o) => o.datum === dag) ? html`<div class="sub">Er staat al een optreden op deze dag.</div>` : null}
      <label class="form-label" for="kr-optreden">Notitie <span class="sub">mag leeg</span></label>
      <input type="text" id="kr-optreden" placeholder="Bijvoorbeeld: duo, 15 tot 17 uur" value=${tekst} onInput=${(e) => setTekst(e.target.value)} />
      <div class="knoppen"><button type="button" class="knop p" disabled=${bezig || !isDag(dag) || p.optredens.some((o) => o.datum === dag)} onClick=${() => zet('optreden', dag, { tekst: wat }, `${dag >= nu ? 'Geboekt' : 'Genoteerd als gespeeld'}: ${dagTekst(dag)}.${gmail(false)}`)}>Opslaan</button>${annuleer}</div>
    </div>` : null}

    ${form === 'nooit' ? html`<div class="kr-form">
      <div class="kr-vraag"><b>Zeker weten?</b> Kies dit alleen als ze zelf vroegen om geen berichten meer. Daarna komt er nooit meer een bericht voor deze plek. Is het alleen een nee voor deze keer, kies dan Nu niet.</div>
      <div class="knoppen"><button type="button" class="knop p" disabled=${bezig} onClick=${() => zet('stand', SLOT, {}, `Op slot. Deze plek krijgt geen berichten meer.${gmail(true)}`)}>Ja, niet meer mailen</button>${annuleer}</div>
    </div>` : null}

    ${p.opties.length ? html`<ul class="kr-optredens">${p.opties.map((o) => html`<li key=${'o' + o.datum}><span><b>Optie</b> ${dagTekst(o.datum)}${o.tekst ? `, ${o.tekst}` : ''}</span>
      <button type="button" class="link" disabled=${bezig} onClick=${() => zet('optie-vervallen', o.datum, {}, `De optie van ${dagTekst(o.datum)} is vervallen.`)}>Vervallen</button></li>`)}</ul>` : null}
    ${p.optredens.length ? html`<ul class="kr-optredens">${p.optredens.map((o) => html`<li key=${o.datum + o.bron}><span><b>${o.datum >= nu ? 'Geboekt' : 'Gespeeld'}</b> ${dagTekst(o.datum)}${o.tekst ? `, ${o.tekst}` : ''}</span>
      <button type="button" class="link" disabled=${bezig} onClick=${() => zet('optreden-vervallen', o.datum, {}, `Het optreden van ${dagTekst(o.datum)} is vervallen.`)}>Vervallen</button></li>`)}</ul>` : null}
    ${klik ? html`<div class="kr-terugregel"><span class="sub">Laatste klik: ${klikNaam(klik)}</span><button type="button" class="link" disabled=${bezig} onClick=${() => terug({}, 'Teruggedraaid. Alles staat weer zoals het was.')}>Terugdraaien</button></div>` : null}
  </div>`;
}

const ACTIE_TEKST = {
  benaderen: (a) => (String(a.waarde) === 'ingetrokken' ? 'Jij trok je vraag om een bericht in' : 'Jij vroeg Groovy een bericht te maken'),
  overslaan: (a) => (String(a.waarde) === 'ingetrokken' ? 'Jij liet Groovy deze plek weer kiezen' : 'Jij vroeg Groovy deze plek over te slaan'),
  anders: (a) => (String(a.waarde) === 'ingetrokken' ? 'Jij trok je wens om het anders te doen in' : `Jij wilde het anders${a.tekst ? `: ${a.tekst}` : ''}`),
  notitie: (a) => `Notitie: ${a.tekst || ''}`,
};

export function geschiedenis(team, p) {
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
    if (s.door === 'tom' && s.entry?.soort === 'concept-status' && !(s.status !== 'niet versturen' && p.gebeurd.length)) zet(s.datum, `Jij: ${s.status}`, { wacht: !team.verwerkt?.[s.entry?.id] });
    else if (s.status === 'niet versturen') zet(dag || null, `${c.soort === 'herinnering' ? 'Herinnering' : 'Concept'} niet verstuurd`);
    for (const re of reactiesOp(team, c)) zet(re.datum, 'Jij gaf een reactie door', { wacht: !team.verwerkt?.[re.id] });
  }
  for (const b of p.aanvragen) zet(b.datum, `Groovy in #aanvragen: ${b.titel || 'een aanvraag'}`);
  // Wat er met de plek gebeurde staat in het verloop. Hier alleen wat Tom verder aan Groovy doorgaf.
  for (const a of p.acties) if (ACTIE_TEKST[a.actie]) zet(a.datum, ACTIE_TEKST[a.actie](a), { wacht: a.wacht });
  for (const x of p.gebeurd) zet(x.datum, x.t);
  if (p.r.laatste_contact && !p.gebeurd.length) zet(p.r.laatste_contact, 'Laatste contact volgens de lijst');
  return uit.sort((a, b) => a.ts - b.ts).filter((h) => h.t);
}
