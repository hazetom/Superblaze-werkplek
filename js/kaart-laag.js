// De kaart zelf: Leaflet met de BRT-Achtergrondkaart van PDOK als ondergrond,
// en daarover de bollen, pins, ringen en witte vlekken die de werkplek zelf tekent.
// Laadt de ondergrond niet, dan werken de pins en de lijst gewoon door.

import { h, render } from '../vendor/preact.js';
import htm from '../vendor/htm.js';
import {
  GROEP, ICOON, KEUZE_KLEUR, TODO_KLEUR, WACHT_KLEUR, RINGEN_KM,
  maakBollen, bolStraal, spreiding, getal, soortNaam, TODO_KORT,
} from './kaart-data.js';

const html = htm.bind(h);

export const ZOOM_PINS = 12;
export const ZOOM_ICOON = 14;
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
export async function maakKaart(el, { centrum, opKies, opBeeld, opOndergrond }) {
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
  const teken = () => {
    if (!stand || !renderer._rootGroup) return;
    render(html`<${Lagen} map=${map} L=${L} stand=${stand} centrum=${centrum} opKies=${opKies} />`, renderer._rootGroup);
  };
  renderer.on('update', () => {
    teken();
    opBeeld?.(beeld());
  });

  // Wat er nu in beeld is, voor de lijst.
  function beeld() {
    const b = map.getBounds();
    return { zoom: map.getZoom(), z: b.getSouth(), n: b.getNorth(), w: b.getWest(), o: b.getEast() };
  }

  const ro = window.ResizeObserver ? new ResizeObserver(() => map.invalidateSize({ pan: false })) : null;
  ro?.observe(el);

  return {
    map,
    beeld,
    teken(nieuw) { stand = nieuw; teken(); },
    vlieg(p, zoom) {
      if (p?.lat == null) return;
      const z = Math.max(map.getZoom(), zoom ?? ZOOM_ICOON);
      if (rustig()) map.setView([p.lat, p.lon], z); else map.flyTo([p.lat, p.lon], z, { duration: 0.6 });
    },
    naarBol(bol) {
      const punten = bol.leden.filter((p) => p.lat != null).map((p) => [p.lat, p.lon]);
      if (!punten.length) return;
      const doel = Math.max(map.getZoom() + 1.5, Math.min(ZOOM_PINS + 1, map.getBoundsZoom(L.latLngBounds(punten).pad(0.15))));
      const midden = L.latLngBounds(punten).getCenter();
      if (rustig()) map.setView(midden, doel); else map.flyTo(midden, doel, { duration: 0.6 });
    },
    // Laat deze plekken zien als er nu geen van in beeld is.
    toon(plekken) {
      const punten = plekken.filter((p) => p.lat != null).map((p) => [p.lat, p.lon]);
      if (!punten.length) return;
      const b = map.getBounds();
      if (punten.some((q) => b.contains(q))) return;
      const doel = L.latLngBounds(punten).pad(0.2);
      if (rustig()) map.fitBounds(doel, { maxZoom: ZOOM_ICOON }); else map.flyToBounds(doel, { maxZoom: ZOOM_ICOON, duration: 0.6 });
    },
    zoomIn() { map.zoomIn(1); },
    zoomUit() { map.zoomOut(1); },
    heleRegio() { if (rustig()) map.fitBounds(regio); else map.flyToBounds(regio, { duration: 0.6 }); },
    weg() { ro?.disconnect(); map.remove(); },
  };
}

// ---------- tekenen ----------

function Lagen({ map, L, stand, centrum, opKies }) {
  const zoom = map.getZoom();
  const punt = (lat, lon) => map.latLngToLayerPoint([lat, lon]);
  const pins = stand.zoekt || zoom >= ZOOM_PINS;
  const bounds = map.getBounds().pad(0.6);
  const inBeeld = (p) => p.lat != null && bounds.contains([p.lat, p.lon]);
  const klik = (fn) => (e) => {
    e.stopPropagation();
    if (map.dragging?.moved()) return;
    fn();
  };

  // De ringen rond het midden (Apeldoorn).
  const midden = centrum ? punt(centrum.lat, centrum.lon) : null;
  const ringen = !centrum ? [] : RINGEN_KM.map((km) => {
    const r = midden.y - punt(centrum.lat + km / 111.2, centrum.lon).y;
    return { km, r };
  });

  let bollen = [];
  if (!pins) {
    bollen = maakBollen(stand.plekken, (p) => punt(p.lat, p.lon));
  }

  const vlekken = stand.vlekken.map((v) => ({ ...v, xy: punt(v.lat, v.lon) }))
    .filter((v) => !bollen.some((b) => Math.hypot(b.x - v.xy.x, b.y - v.xy.y) < bolStraal(b.n) + 22));

  return html`
    <g class="kl-ringen" aria-hidden="true">
      ${ringen.map(({ km, r }) => html`<g>
        <circle cx=${midden.x} cy=${midden.y} r=${r} fill="none" stroke="#7D838C" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="5 5" />
        <text x=${midden.x - r * 0.7071} y=${midden.y - r * 0.7071 + 4} class="kl-ring" text-anchor="middle">${km} km</text>
      </g>`)}
    </g>
    <g class="kl-vlekken">
      ${vlekken.map((v) => html`<g class="kl-vlekgroep">
        <title>${v.naam}: nog geen plekken in de lijst</title>
        <circle cx=${v.xy.x} cy=${v.xy.y} r="9" fill="#FFFFFF" fill-opacity="0.8" stroke="#8E949C" stroke-width="1.2" stroke-dasharray="2.6 2.2" />
        <text x=${v.xy.x} y=${v.xy.y + 4} class="kl-vraag" text-anchor="middle">?</text>
        ${zoom >= 10 ? html`<text x=${v.xy.x} y=${v.xy.y + 23} class="kl-vlek" text-anchor="middle">${v.naam}</text>` : null}
      </g>`)}
    </g>
    ${pins ? html`<${Pins} stand=${stand} zoom=${zoom} punt=${punt} inBeeld=${inBeeld} klik=${klik} opKies=${opKies} />`
      : html`<${Bollen} bollen=${bollen} klik=${klik} opKies=${opKies} />`}
  `;
}

function Bollen({ bollen, klik, opKies }) {
  return html`<g class="kl-bollen">
    ${bollen.map((b) => {
      const r = bolStraal(b.n);
      const ring = r - 3.4;
      const om = 2 * Math.PI * ring;
      const tel = { open: 0, wacht: 0, gesprek: 0, geboekt: 0, nee: 0 };
      let keuze = 0;
      let todo = 0;
      for (const p of b.leden) { tel[p.groep]++; if (p.keuze) keuze++; if (p.todo) todo++; }
      let acc = 0;
      const segs = [];
      for (const k of ['open', 'wacht', 'gesprek', 'geboekt', 'nee']) {
        const n = tel[k];
        if (!n) continue;
        const len = (om * n) / b.n;
        const kleur = k === 'open' ? '#C9CED6' : GROEP[k].c;
        segs.push(html`<circle cx=${b.x} cy=${b.y} r=${ring} fill="none" stroke=${kleur} stroke-width="4.6"
          stroke-dasharray=${`${Math.max(0.01, len - (b.n > n ? 1.6 : 0))} ${om}`} stroke-dashoffset=${-acc}
          transform=${`rotate(-90 ${b.x} ${b.y})`} />`);
        acc += len;
      }
      const fs = Math.min(20, Math.max(12, 9 + r * 0.2));
      const naam = b.namen[0] + (b.namen.length > 1 ? ` +${b.namen.length - 1}` : '');
      const ky = b.y - r * 0.74;
      return html`<g class="kl-bol klikbaar" onClick=${klik(() => opKies({ bol: b }))}>
        <title>${b.namen.join(', ')}: ${b.n} plekken. Klik om in te zoomen.</title>
        <circle cx=${b.x} cy=${b.y + 2} r=${r} fill="rgba(0,0,0,0.10)" />
        <circle cx=${b.x} cy=${b.y} r=${r} fill="#FFFFFF" />
        ${segs}
        <text x=${b.x} y=${b.y + fs * 0.36} class="kl-getal" style=${`font-size:${fs}px`} text-anchor="middle">${getal(b.n)}</text>
        <text x=${b.x} y=${b.y + r + 15} class="kl-plaats" text-anchor="middle">${naam}</text>
        ${keuze ? html`<g><circle cx=${b.x + r * 0.74} cy=${ky} r="9.5" fill=${KEUZE_KLEUR} stroke="#FFFFFF" stroke-width="1.6" />
          <text x=${b.x + r * 0.74} y=${ky + 3.6} class="kl-badge" text-anchor="middle">${keuze}</text></g>` : null}
        ${todo ? html`<g><circle cx=${b.x - r * 0.74} cy=${ky} r="9.5" fill=${TODO_KLEUR} stroke="#FFFFFF" stroke-width="1.6" />
          <text x=${b.x - r * 0.74} y=${ky + 3.6} class="kl-badge" text-anchor="middle">${todo}</text></g>` : null}
      </g>`;
    })}
  </g>`;
}

function Pins({ stand, zoom, punt, inBeeld, klik, opKies }) {
  const groot = zoom >= ZOOM_ICOON;
  const pr = groot ? 11 : 6.5;
  const zichtbaar = stand.plekken.filter(inBeeld);
  const spreid = spreiding(zichtbaar, groot ? 19 : 11);
  const actief = (p) => p.id === stand.sel || p.id === stand.hover;
  // Actieve en gekozen plekken bovenop.
  const volg = zichtbaar.slice().sort((a, b) => (actief(a) - actief(b)) || ((a.keuze ? 1 : 0) - (b.keuze ? 1 : 0)) || ((a.todo ? 1 : 0) - (b.todo ? 1 : 0)));

  // Plaatsnamen boven groepjes plekken.
  const perPlaats = new Map();
  const xy = new Map();
  for (const p of volg) {
    const q = punt(p.lat, p.lon);
    const s = spreid.get(p.id) || { dx: 0, dy: 0 };
    const pos = { x: q.x + s.dx, y: q.y + s.dy };
    xy.set(p.id, pos);
    let c = perPlaats.get(p.plaats);
    if (!c) perPlaats.set(p.plaats, (c = { n: 0, sx: 0, miny: 1e9 }));
    c.n++; c.sx += pos.x; c.miny = Math.min(c.miny, pos.y);
  }
  const labels = [...perPlaats.entries()].filter(([naam, c]) => naam && c.n >= 3)
    .map(([naam, c]) => ({ naam: naam.toUpperCase(), x: c.sx / c.n, y: c.miny - (groot ? 24 : 15) }));

  let label = null;
  const pinnen = volg.map((p) => {
    const { x, y } = xy.get(p.id);
    const g = GROEP[p.groep];
    const a = actief(p);
    const r = pr * (a ? 1.2 : 1);
    const k = (r * 1.15) / 24;
    const open = p.groep === 'open';
    if (p.id === stand.sel) label = { naam: p.naam, x, y: y - r - 12 };
    const titel = [p.naam, soortNaam(p.soort), g.l, p.todo ? TODO_KORT[p.todo.soort] : '', p.keuze ? `keuze ${p.keuze.nummer} van Groovy` : '', p.wacht ? 'wacht op Groovy' : ''].filter(Boolean).join(' · ');
    const bx = x + r * 0.85;
    const by = y - r * 0.85;
    return html`<g class="kl-pin klikbaar" key=${p.id} onClick=${klik(() => opKies({ plek: p }))}>
      <title>${titel}</title>
      <circle cx=${x} cy=${y} r=${Math.max(r + 4, 12)} fill="transparent" />
      ${a ? html`<circle cx=${x} cy=${y} r=${r + 4.5} fill="none" stroke="#1C1C1E" stroke-width="2" />` : null}
      ${p.keuze && open ? html`<circle class="puls" cx=${x} cy=${y} r=${r + 7} fill="none" stroke=${KEUZE_KLEUR} stroke-width="2.2" />` : null}
      <circle cx=${x} cy=${y + 1.5} r=${r + 2.2} fill="rgba(0,0,0,0.16)" />
      <circle cx=${x} cy=${y} r=${r + 2.2} fill=${open ? '#A9AFB8' : '#FFFFFF'} />
      <circle cx=${x} cy=${y} r=${r} fill=${g.c} />
      ${groot ? html`<path d=${ICOON[p.fam]} transform=${`translate(${x - 12 * k} ${y - 12 * k}) scale(${k})`} fill="none"
        stroke=${open ? '#6B7280' : p.groep === 'nee' ? '#3A3A3C' : '#FFFFFF'} stroke-width=${2 / Math.max(k, 0.3)} stroke-linecap="round" stroke-linejoin="round" />` : null}
      ${p.groep === 'nee' ? html`<path d=${`M${x - r - 2} ${y + r + 2} L${x + r + 2} ${y - r - 2}`} stroke="#3A3A3C" stroke-width="2" />` : null}
      ${p.groep === 'geboekt' ? html`<g><circle cx=${bx} cy=${by} r="6.5" fill="#FFFFFF" stroke="#11643A" stroke-width="1.4" />
        <path d=${`M${bx - 2.8} ${by} L${bx - 0.8} ${by + 2} L${bx + 2.9} ${by - 2}`} fill="none" stroke="#11643A" stroke-width="1.8" stroke-linecap="round" /></g>` : null}
      ${p.keuze && open ? html`<g><circle cx=${x - r * 0.85} cy=${y - r * 0.85} r=${groot ? 8 : 7} fill=${KEUZE_KLEUR} stroke="#FFFFFF" stroke-width="1.4" />
        <text x=${x - r * 0.85} y=${y - r * 0.85 + 3.4} class="kl-badge" text-anchor="middle">${p.keuze.nummer}</text></g>` : null}
      ${p.todo && p.groep !== 'geboekt' ? html`<circle cx=${bx} cy=${by} r="4.6" fill=${TODO_KLEUR} stroke="#FFFFFF" stroke-width="1.4" />` : null}
      ${p.wacht ? html`<circle cx=${x + r * 0.85} cy=${y + r * 0.85} r="3.6" fill=${WACHT_KLEUR} stroke="#FFFFFF" stroke-width="1.2" />` : null}
    </g>`;
  });

  // Een stippellijn om een groep plekken zonder adres, met hoeveel het er zijn.
  const stapels = spreid.groepen.map((s) => ({ ...s, xy: punt(s.lat, s.lon) }));

  return html`<g class="kl-pins">
    ${stapels.map((s) => html`<g aria-hidden="true">
      <circle cx=${s.xy.x} cy=${s.xy.y} r=${s.r + pr} fill="rgba(255,255,255,0.35)" stroke="#7D838C" stroke-width="1.2" stroke-dasharray="4 4" />
      <text x=${s.xy.x} y=${s.xy.y + s.r + pr + 16} class="kl-stapel" text-anchor="middle">${getal(s.n)} zonder adres${s.plaats ? ` in ${s.plaats}` : ''}</text>
    </g>`)}
    ${labels.map((l) => html`<text x=${l.x} y=${l.y} class="kl-plaatslabel" text-anchor="middle">${l.naam}</text>`)}
    ${pinnen}
    ${label ? html`<g class="kl-naam" aria-hidden="true">
      <rect x=${label.x - (label.naam.length * 7.4 + 26) / 2} y=${label.y - 28} width=${label.naam.length * 7.4 + 26} height="28" rx="14" fill="#1C1C1E" />
      <text x=${label.x} y=${label.y - 9.5} text-anchor="middle">${label.naam}</text>
    </g>` : null}
  </g>`;
}
