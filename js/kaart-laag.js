// De kaart zelf: Leaflet met de BRT-Achtergrondkaart van PDOK als ondergrond,
// en daarover onze pins, en als je ze aanzet de stippen, bollen, ringen en witte vlekken die de werkplek zelf tekent.
// Laadt de ondergrond niet, dan werken de pins en de lijst gewoon door.

import { h, render } from '../vendor/preact.js';
import htm from '../vendor/htm.js';
import {
  GROEP, KEUZE_KLEUR, TODO_KLEUR, HART, HART_KLEUR, RINGEN_KM,
  maakBollen, bolStraal, spreiding, legPins, belang, getal, soortNaam, standTekst, laatste,
} from './kaart-data.js';

const html = htm.bind(h);

// Vanaf hier toont Hele database losse stippen in plaats van bollen per plaats.
const ZOOM_STIP = 13;
const ZOOM_PLEK = 13;
const TEGELS = 'https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/{z}/{x}/{y}.png';
// Zonder midden (nog geen enkel punt) toont de kaart heel Nederland.
const NEDERLAND = [[50.75, 3.35], [53.55, 7.25]];

let leafletLaden = null;
function laadLeaflet() {
  if (!leafletLaden) {
    if (!document.querySelector('link[data-leaflet]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'vendor/leaflet.css';
      link.dataset.leaflet = '1';
      document.head.appendChild(link);
    }
    leafletLaden = import('../vendor/leaflet.js');
  }
  return leafletLaden;
}

const rustig = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Maakt de kaart in el. Geeft een besturing terug; teken(stand) tekent de plekken opnieuw.
export async function maakKaart(el, { centrum, eigen, opKies, opWijs, opOndergrond }) {
  const L = await laadLeaflet();
  const map = L.map(el, {
    zoomControl: false, attributionControl: true, minZoom: 8, maxZoom: 18,
    zoomSnap: 0.5, wheelPxPerZoomLevel: 90, worldCopyJump: false, preferCanvas: false,
  });
  map.attributionControl.setPrefix(false);
  // De hele regio: alles binnen de buitenste ring. Begin dichterbij, met de eerste ring en de dorpen eromheen in beeld.
  const regio = centrum ? L.latLng(centrum.lat, centrum.lon).toBounds(2 * (RINGEN_KM[RINGEN_KM.length - 1] + 2) * 1000) : L.latLngBounds(NEDERLAND);
  if (centrum) map.setView([centrum.lat, centrum.lon], el.clientWidth < 600 ? 10 : 10.5);
  else map.fitBounds(regio);

  // Past de kaart op deze plekken, met het midden (Apeldoorn) in beeld.
  const past = (plekken, vliegen = true) => {
    const punten = plekken.filter((p) => p.lat != null).map((p) => [p.lat, p.lon]);
    if (!punten.length) return false;
    if (centrum) punten.push([centrum.lat, centrum.lon]);
    const smal = el.clientWidth < 600;
    // De balk linksboven kan over meer regels lopen: een pin mag er niet achter vallen.
    const balk = el.parentElement?.querySelector('.kr-laagkeus');
    const boven = balk ? balk.offsetTop + balk.offsetHeight + 24 : 76;
    const opties = { paddingTopLeft: [smal ? 28 : 48, boven], paddingBottomRight: [smal ? 58 : 76, 60], maxZoom: 12 };
    if (!vliegen || rustig()) map.fitBounds(L.latLngBounds(punten), { ...opties, animate: false });
    else map.flyToBounds(L.latLngBounds(punten), { ...opties, duration: 0.6 });
    return true;
  };
  past(eigen || [], false);

  let tegelsGoed = 0;
  let tegelsFout = 0;
  const laag = L.tileLayer(TEGELS, {
    maxZoom: 19, minZoom: 6, attribution: 'Kaart: BRT-Achtergrondkaart van het Kadaster, via PDOK',
  });
  laag.on('tileload', () => { tegelsGoed++; if (tegelsGoed === 1) opOndergrond?.(true); });
  laag.on('tileerror', () => { tegelsFout++; if (!tegelsGoed && tegelsFout >= 4) opOndergrond?.(false); });
  laag.addTo(map);

  const renderer = L.svg({ padding: 0.6 });
  renderer.addTo(map);
  // Leaflet zet pointer-events uit op de hele laag. Pins en bollen zetten het zelf weer aan.
  renderer._container.classList.add('kaart-laag');

  let stand = null;
  // Waar elke pin, stip en bol nu ligt: { x, y, r } in de laag. Voor het kaartje bij de pin.
  const plaatsen = new Map();
  // Het uit elkaar schuiven kost het meeste werk en hoeft alleen opnieuw bij een ander zoomniveau of andere plekken.
  const bewaard = {};
  const teken = () => {
    if (!stand || !renderer._rootGroup) return;
    plaatsen.clear();
    render(html`<${Lagen} map=${map} stand=${stand} centrum=${centrum} opKies=${opKies} opWijs=${opWijs} plaatsen=${plaatsen} bewaard=${bewaard} />`, renderer._rootGroup);
  };
  renderer.on('update', teken);
  map.on('movestart zoomstart', () => opWijs?.(null));
  // Met Tab naar een pin aan de rand mag het kaartvlak zelf niet verschuiven.
  el.addEventListener('scroll', () => { el.scrollTop = 0; el.scrollLeft = 0; });

  const ro = window.ResizeObserver ? new ResizeObserver(() => map.invalidateSize({ pan: false })) : null;
  ro?.observe(el);

  return {
    map,
    past,
    // Waar iets op het scherm staat, gerekend vanaf de linkerbovenhoek van de kaart. Null als het er niet is.
    waar(sleutel) {
      const q = plaatsen.get(sleutel);
      if (!q) return null;
      const c = map.layerPointToContainerPoint([q.x, q.y]);
      return { x: c.x, y: c.y, r: q.r };
    },
    teken(nieuw) { stand = nieuw; teken(); },
    // Een plek uit de lijst: alleen schuiven als hij niet in beeld is. Inzoomen doet Tom zelf.
    naar(p) {
      if (p?.lat == null) return;
      const c = map.latLngToContainerPoint([p.lat, p.lon]);
      const m = map.getSize();
      if (c.x > 40 && c.y > 70 && c.x < m.x - 60 && c.y < m.y - 40) return;
      if (rustig()) map.setView([p.lat, p.lon], map.getZoom()); else map.panTo([p.lat, p.lon], { duration: 0.5 });
    },
    zoomNaar(leden) {
      const punten = leden.filter((p) => p.lat != null).map((p) => [p.lat, p.lon]);
      if (!punten.length) return;
      const vak = L.latLngBounds(punten);
      const doel = Math.max(map.getZoom() + 1.5, Math.min(15, map.getBoundsZoom(vak.pad(0.2))));
      if (rustig()) map.setView(vak.getCenter(), doel); else map.flyTo(vak.getCenter(), doel, { duration: 0.6 });
    },
    // Laat deze plekken zien als er nu geen van in beeld is.
    toon(plekken) {
      const punten = plekken.filter((p) => p.lat != null).map((p) => [p.lat, p.lon]);
      if (!punten.length) return;
      const b = map.getBounds();
      if (punten.some((q) => b.contains(q))) return;
      const doel = L.latLngBounds(punten).pad(0.2);
      if (rustig()) map.fitBounds(doel, { maxZoom: ZOOM_PLEK }); else map.flyToBounds(doel, { maxZoom: ZOOM_PLEK, duration: 0.6 });
    },
    zoomIn() { map.zoomIn(1); },
    zoomUit() { map.zoomOut(1); },
    heleRegio() { if (rustig()) map.fitBounds(regio); else map.flyToBounds(regio, { duration: 0.6 }); },
    weg() { ro?.disconnect(); map.remove(); },
  };
}

// ---------- tekenen ----------

const kanWijzen = () => window.matchMedia?.('(hover: hover)').matches !== false;

function Lagen({ map, stand, centrum, opKies, opWijs, plaatsen, bewaard }) {
  const zoom = map.getZoom();
  const punt = (lat, lon) => map.latLngToLayerPoint([lat, lon]);
  const plekPunt = (p) => punt(p.lat, p.lon);
  const ruim = map.getBounds().pad(0.6);
  const vak = map.getBounds();
  const inBeeld = (p) => p.lat != null && ruim.contains([p.lat, p.lon]);
  const o = map.getPixelOrigin();
  const sleutel = `${zoom}|${o.x}|${o.y}`;

  // Alles wat je kunt aanklikken doet het ook met de muis, met Tab en Enter, en met een tik.
  const doet = (id, naam, kies, zichtbaar = true, groep = null) => ({
    role: 'button',
    tabIndex: zichtbaar ? 0 : -1,
    'aria-label': naam,
    'data-id': id,
    onClick: (e) => {
      e.stopPropagation();
      if (map.dragging?.moved()) return;
      opWijs(null);
      kies();
    },
    onKeyDown: (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      opWijs(null);
      kies();
    },
    onPointerEnter: (e) => { if (e.pointerType === 'mouse' && kanWijzen()) opWijs(id, null, groep); },
    onPointerLeave: (e) => { if (e.pointerType === 'mouse') opWijs(null, id); },
    onFocus: (e) => { if (e.currentTarget.matches(':focus-visible')) opWijs(id, null, groep); },
    onBlur: () => opWijs(null, id),
  });

  // De ringen rond het midden (Apeldoorn), alleen bij Hele database.
  const midden = centrum ? punt(centrum.lat, centrum.lon) : null;
  const ringen = !centrum || !stand.ringen ? [] : RINGEN_KM.map((km) => ({ km, r: midden.y - punt(centrum.lat + km / 111.2, centrum.lon).y }));

  const bollenAan = stand.bollen.length > 0 && zoom < ZOOM_STIP;
  if (bewaard.bolSleutel !== sleutel || bewaard.bolLijst !== stand.bollen) {
    bewaard.bollen = bollenAan ? maakBollen(stand.bollen, plekPunt) : [];
    bewaard.bolSleutel = sleutel;
    bewaard.bolLijst = stand.bollen;
  }
  const bollen = bewaard.bollen;

  if (bewaard.pinSleutel !== sleutel || bewaard.pinLijst !== stand.pins || bewaard.pinBollen !== bollen) {
    bewaard.pins = legPins(stand.pins, plekPunt, bollen.map((b) => ({ x: b.x, y: b.y, r: bolStraal(b.n) })));
    bewaard.pinSleutel = sleutel;
    bewaard.pinLijst = stand.pins;
    bewaard.pinBollen = bollen;
  }
  // De belangrijkste bovenop. De volgorde hangt niet af van aanwijzen, anders raakt een pin zijn focus kwijt.
  const pins = bewaard.pins.slice().sort((a, b) => belang(a.leden[0]) - belang(b.leden[0]));

  const stippen = (stand.bollen.length && !bollenAan ? stand.bollen : stand.stippen).filter(inBeeld);
  const vlekken = stand.vlekken.map((v) => ({ ...v, xy: punt(v.lat, v.lon) }))
    .filter((v) => !bollen.some((b) => Math.hypot(b.x - v.xy.x, b.y - v.xy.y) < bolStraal(b.n) + 22));

  // De gekozen of aangewezen plek die anders niet op de kaart staat, bijvoorbeeld uit de lijst van een bol.
  const los = (stand.extra || []).filter((p) => p.lat != null && !stippen.includes(p) && !stand.pins.includes(p));

  return html`
    <g class="kl-ringen" aria-hidden="true">
      ${ringen.map(({ km, r }) => html`<g>
        <circle cx=${midden.x} cy=${midden.y} r=${r} fill="none" stroke="#7D838C" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="5 5" />
        <text x=${midden.x - r * 0.7071} y=${midden.y - r * 0.7071 + 4} class="kl-ring" text-anchor="middle">${km} km</text>
      </g>`)}
    </g>
    <g class="kl-vlekken">
      ${vlekken.map((v) => html`<g class="kl-vlekgroep">
        <title>${v.naam}: nog geen plekken in de lijst</title>
        <circle cx=${v.xy.x} cy=${v.xy.y} r="8" fill="#FFFFFF" fill-opacity="0.8" stroke="#8E949C" stroke-width="1.2" stroke-dasharray="2.6 2.2" />
        <text x=${v.xy.x} y=${v.xy.y + 4} class="kl-vraag" text-anchor="middle">?</text>
        ${zoom >= 11 ? html`<text x=${v.xy.x} y=${v.xy.y + 21} class="kl-vlek" text-anchor="middle">${v.naam}</text>` : null}
      </g>`)}
    </g>
    <${Bollen} bollen=${bollen} stand=${stand} zoom=${zoom} doet=${doet} opKies=${opKies} plaatsen=${plaatsen} />
    <${Stippen} stippen=${stippen} los=${los} stand=${stand} zoom=${zoom} punt=${plekPunt} vak=${vak} doet=${doet} opKies=${opKies} plaatsen=${plaatsen} />
    <${Pins} pins=${pins} stand=${stand} vak=${vak} map=${map} doet=${doet} opKies=${opKies} plaatsen=${plaatsen} />
  `;
}

// De bollen per plaats van Hele database: rustig grijs, want onze pins doen ertoe.
function Bollen({ bollen, stand, zoom, doet, opKies, plaatsen }) {
  // Een plaatsnaam alleen waar hij niet over een andere bol of naam valt. Op de ondergrond staan de namen ook.
  const vakken = [];
  const naamVan = (b) => b.namen[0] + (b.namen.length > 1 ? ` +${b.namen.length - 1}` : '');
  const metNaam = new Set(zoom < 10 ? [] : bollen.filter((b) => {
    if (b.n < 6) return false;
    const w = naamVan(b).length * 3.4;
    const y = b.y + bolStraal(b.n) + 9;
    if (bollen.some((c) => c !== b && Math.hypot(Math.max(Math.abs(c.x - b.x) - w, 0), Math.max(Math.abs(c.y - y) - 6, 0)) < bolStraal(c.n))) return false;
    if (vakken.some((v) => Math.abs(v.x - b.x) < v.w + w && Math.abs(v.y - y) < 13)) return false;
    vakken.push({ x: b.x, y, w });
    return true;
  }));
  return html`<g class="kl-bollen">
    ${bollen.map((b) => {
      const r = bolStraal(b.n);
      const naam = naamVan(b);
      const id = `bol:${b.namen[0]}`;
      const gekozen = stand.plaats === id;
      plaatsen.set(id, { x: b.x, y: b.y, r });
      return html`<g class="kl-bol klikbaar" key=${id} ...${doet(id, `${b.namen.join(', ')}: ${b.n} plekken nog niet benaderd. Toon de lijst.`, () => opKies({ groep: { id, titel: naam, leden: b.leden, bol: true } }), true, { titel: naam, leden: b.leden, bol: true })}>
        <circle cx=${b.x} cy=${b.y} r=${Math.max(r, 14)} fill="transparent" />
        <circle class="kl-rand" cx=${b.x} cy=${b.y} r=${r} fill="#FFFFFF" fill-opacity="0.88" stroke=${gekozen ? '#1C1C1E' : '#A9AFB8'} stroke-width=${gekozen ? 2.4 : 1.6} />
        <text x=${b.x} y=${b.y + 4.2} class="kl-getal" text-anchor="middle">${getal(b.n)}</text>
        ${metNaam.has(b) ? html`<text x=${b.x} y=${b.y + r + 13} class="kl-plaats" text-anchor="middle">${naam}</text>` : null}
      </g>`;
    })}
  </g>`;
}

// Kleine stippen: plekken die we nog niet benaderd hebben, en zoekresultaten uit de database.
function Stippen({ stippen, los, stand, zoom, punt, vak, doet, opKies, plaatsen }) {
  const spreid = spreiding(stippen, zoom >= 14 ? 17 : 10.5);
  const actief = (p) => p.id === stand.sel || p.id === stand.hover;
  const alle = stippen.map((p) => ({ p, ...(spreid.get(p.id) || { dx: 0, dy: 0 }) })).concat(los.map((p) => ({ p, dx: 0, dy: 0, groot: true })))
    .sort((a, b) => (a.p.keuze ? 1 : 0) - (b.p.keuze ? 1 : 0));
  const stapels = spreid.groepen.map((s) => ({ ...s, xy: punt(s) }));
  return html`<g class="kl-stippen">
    ${zoom >= 12 ? stapels.map((s) => html`<text x=${s.xy.x} y=${s.xy.y + s.r + 16} class="kl-stapel" text-anchor="middle" aria-hidden="true">${getal(s.n)} zonder adres${s.plaats ? ` in ${s.plaats}` : ''}</text>`) : null}
    ${alle.map(({ p, dx, dy, groot }) => {
      const q = punt(p);
      const x = q.x + dx;
      const y = q.y + dy;
      if (p.ons) { plaatsen.set(p.id, { x, y, r: 12 }); return html`<g key=${p.id} class="kl-pin" ...${doet(p.id, pinNaam(p), () => opKies({ plek: p }))}><${Pin} p=${p} x=${x} y=${y} actief=${true} /></g>`; }
      const r = groot ? 7 : p.groep === 'nee' ? 5.4 : 4.6;
      const a = actief(p);
      plaatsen.set(p.id, { x, y, r: p.keuze ? 8 : r });
      return html`<g class="kl-stip klikbaar" key=${p.id} ...${doet(p.id, pinNaam(p), () => opKies({ plek: p }), vak.contains([p.lat, p.lon]))}>
        <circle cx=${x} cy=${y} r=${Math.max(r + 4, 9)} fill="transparent" />
        ${a ? html`<circle cx=${x} cy=${y} r=${r + 5} fill="none" stroke="#1C1C1E" stroke-width="2" />` : null}
        ${p.keuze ? html`<circle class="kl-keuze" cx=${x} cy=${y} r="8" fill="none" stroke=${KEUZE_KLEUR} stroke-width="2.6" />` : null}
        <circle class="kl-rand" cx=${x} cy=${y} r=${r} fill=${p.groep === 'nee' ? GROEP.nee.c : '#FFFFFF'} stroke=${p.groep === 'nee' ? '#FFFFFF' : '#8D939C'} stroke-width="1.6" />
        ${p.groep === 'nee' ? html`<path d=${`M${x - r - 1.5} ${y + r + 1.5} L${x + r + 1.5} ${y - r - 1.5}`} stroke="#3A3A3C" stroke-width="1.8" />` : null}
        ${p.favoriet ? html`<${Hart} x=${x + r + 3} y=${y - r - 2} />` : null}
      </g>`;
    })}
  </g>`;
}

const pinNaam = (p) => [p.naam, soortNaam(p.soort), p.aanZet ? 'jij bent aan zet' : '', standTekst(p), p.favoriet ? 'favoriet' : '', p.keuze ? `keuze ${p.keuze.nummer} van Groovy` : '', laatste(p)].filter(Boolean).join(', ');

function Hart({ x, y }) {
  return html`<g class="kl-hart"><circle cx=${x} cy=${y} r="8" fill="#FFFFFF" stroke=${HART_KLEUR} stroke-width="1.2" />
    <path d=${HART} transform=${`translate(${x - 5.64} ${y - 6.2}) scale(0.47)`} fill=${HART_KLEUR} /></g>`;
}

// Eén pin met het icoon van de stand. Wordt ook in de lijst gebruikt.
export function Pin({ p, x, y, r = 12, actief = false, kaal = false }) {
  const g = GROEP[p.groep];
  const stil = p.groep === 'stil';
  const ri = stil ? 6 : r;
  const k = (r * 1.25) / 24;
  const n = p.optredens.length;
  return html`<g>
    ${actief ? html`<circle class="kl-actief" cx=${x} cy=${y} r=${ri + 5} fill="none" stroke="#1C1C1E" stroke-width="2" />` : null}
    ${stil ? html`<circle class="kl-rand" cx=${x} cy=${y} r=${ri} fill="#FFFFFF" stroke=${g.rand} stroke-width="2.2" />` : html`
      <circle cx=${x} cy=${y + 1.5} r=${r + 2} fill="rgba(0,0,0,0.13)" />
      <circle class="kl-rand" cx=${x} cy=${y} r=${r} fill=${g.c} stroke="#FFFFFF" stroke-width="2" />
      <path d=${g.i} transform=${`translate(${x - 12 * k} ${y - 12 * k}) scale(${k})`} fill="none" stroke=${g.donker ? '#1C1C1E' : '#FFFFFF'} stroke-width=${1.9 / k} stroke-linecap="round" stroke-linejoin="round" />`}
    ${n > 1 && !kaal ? html`<g class="kl-keer"><rect x=${x - r - 10} y=${y + r - 9} width="24" height="16" rx="8" fill="#FFFFFF" stroke="#11643A" stroke-width="1.4" />
      <text x=${x - r + 2} y=${y + r + 3} text-anchor="middle">${n}×</text></g>` : null}
    ${p.favoriet && !kaal ? html`<${Hart} x=${x + ri * 0.8 + (stil ? 3 : 0)} y=${y - ri * 0.8 - (stil ? 3 : 0)} />` : null}
    ${p.aanZet ? html`<circle class="kl-zet" cx=${x + ri * 0.85} cy=${y + ri * 0.75} r="5.5" fill=${TODO_KLEUR} stroke="#FFFFFF" stroke-width="1.6" />` : null}
  </g>`;
}

function Pins({ pins, stand, vak, map, doet, opKies, plaatsen }) {
  const actief = (id) => id === stand.sel || id === stand.hover;
  let label = null;
  const uit = pins.map((q) => {
    const { x, y, r, leden } = q;
    const p = leden[0];
    const zichtbaar = vak.contains(map.layerPointToLatLng([x, y]));
    if (leden.length === 1) {
      plaatsen.set(p.id, { x, y, r });
      if (p.id === stand.sel) label = { naam: p.naam, x, y: y - r - 11 };
      return html`<g class="kl-pin klikbaar" key=${p.id} data-stand=${p.groep} ...${doet(p.id, pinNaam(p), () => opKies({ plek: p }), zichtbaar)}>
        <circle cx=${x} cy=${y} r=${r + 5} fill="transparent" />
        <${Pin} p=${p} x=${x} y=${y} actief=${actief(p.id)} />
      </g>`;
    }
    // Te dicht op elkaar: één pin met het aantal, in de kleur van de belangrijkste stand.
    const g = GROEP[p.groep];
    const id = `pins:${p.id}`;
    for (const m of leden) {
      plaatsen.set(m.id, { x, y, r });
      if (m.id === stand.sel) label = { naam: m.naam, x, y: y - r - 11 };
    }
    plaatsen.set(id, { x, y, r });
    const licht = p.groep === 'stil';
    const a = leden.some((m) => actief(m.id)) || stand.plaats === id || stand.hover === id;
    const zet = leden.filter((m) => m.aanZet).length;
    return html`<g class="kl-pin kl-samen klikbaar" key=${id} data-stand=${p.groep} ...${doet(id, `${leden.length} plekken bij elkaar${zet ? `, bij ${zet} ben jij aan zet` : ''}: ${leden.slice(0, 4).map((m) => m.naam).join(', ')}${leden.length > 4 ? ' en meer' : ''}. Toon de lijst.`, () => opKies({ groep: { id, titel: `${leden.length} plekken bij elkaar`, leden } }), zichtbaar, { titel: `${leden.length} plekken bij elkaar`, leden })}>
      <circle cx=${x} cy=${y} r=${r + 5} fill="transparent" />
      ${a ? html`<circle class="kl-actief" cx=${x} cy=${y} r=${r + 5} fill="none" stroke="#1C1C1E" stroke-width="2" />` : null}
      <circle cx=${x} cy=${y + 1.5} r=${r + 2} fill="rgba(0,0,0,0.13)" />
      <circle class="kl-rand" cx=${x} cy=${y} r=${r} fill=${g.c} stroke=${licht ? g.rand : '#FFFFFF'} stroke-width="2.2" />
      <text x=${x} y=${y + 4.6} class="kl-aantal" fill=${licht || g.donker ? '#1C1C1E' : '#FFFFFF'} text-anchor="middle">${leden.length}</text>
      ${leden.some((m) => m.favoriet) ? html`<${Hart} x=${x + r * 0.8} y=${y - r * 0.8} />` : null}
      ${zet ? html`<circle class="kl-zet" cx=${x + r * 0.85} cy=${y + r * 0.75} r="5.5" fill=${TODO_KLEUR} stroke="#FFFFFF" stroke-width="1.6" />` : null}
    </g>`;
  });
  const breed = label ? label.naam.length * 7.4 + 26 : 0;
  return html`<g class="kl-pins">
    ${uit}
    ${label ? html`<g class="kl-naam" aria-hidden="true">
      <rect x=${label.x - breed / 2} y=${label.y - 28} width=${breed} height="28" rx="14" fill="#1C1C1E" />
      <text x=${label.x} y=${label.y - 9.5} text-anchor="middle">${label.naam}</text>
    </g>` : null}
  </g>`;
}
