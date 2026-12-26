// Kleine hulpfuncties: tekst, datums, Markdown, csv en frontmatter.

import { marked } from '../vendor/marked.js';
import DOMPurify from '../vendor/purify.js';

marked.setOptions({ gfm: true, breaks: true });

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

// Tekst van de teams komt deels van het web. Daarom altijd opschonen.
export function md(tekst) {
  const ruw = marked.parse(String(tekst ?? ''));
  return DOMPurify.sanitize(ruw, {
    FORBID_TAGS: ['img', 'style', 'iframe', 'form', 'input', 'button', 'video', 'audio', 'svg', 'math'],
    FORBID_ATTR: ['style'],
  });
}

export function b64ToText(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function textToB64(tekst) {
  const bytes = new TextEncoder().encode(tekst);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function bytesToB64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// Een bestandsnaam die overal veilig is: letters, cijfers, punt, streep en liggend streepje.
export function veiligeBestandsnaam(naam) {
  const s = String(naam || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|-+$/g, '');
  const punt = s.lastIndexOf('.');
  const ext = punt > 0 ? s.slice(punt).slice(0, 12) : '';
  const basis = (punt > 0 ? s.slice(0, punt) : s).slice(0, 80) || 'bestand';
  return basis + ext;
}

export const MAX_BIJLAGE = 5 * 1024 * 1024;

export function grootte(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

export function parseJSON(tekst) {
  try { return JSON.parse(tekst); } catch (e) { return undefined; }
}

// Frontmatter met eenvoudige regels "sleutel: waarde".
export function parseFrontmatter(tekst) {
  const m = String(tekst).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: String(tekst).trim() };
  const meta = {};
  for (const regel of m[1].split(/\r?\n/)) {
    const i = regel.indexOf(':');
    if (i < 1) continue;
    const sleutel = regel.slice(0, i).trim();
    let waarde = regel.slice(i + 1).trim();
    if (/^".*"$/.test(waarde) || /^'.*'$/.test(waarde)) waarde = waarde.slice(1, -1);
    meta[sleutel] = waarde;
  }
  return { meta, body: m[2].trim() };
}

export function parseCSV(tekst) {
  const rijen = [];
  let rij = [];
  let veld = '';
  let inQuote = false;
  const t = String(tekst ?? '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inQuote) {
      if (c === '"') {
        if (t[i + 1] === '"') { veld += '"'; i++; } else inQuote = false;
      } else veld += c;
    } else if (c === '"') inQuote = true;
    else if (c === ',') { rij.push(veld); veld = ''; }
    else if (c === '\n') { rij.push(veld); rijen.push(rij); rij = []; veld = ''; }
    else if (c !== '\r') veld += c;
  }
  if (veld !== '' || rij.length) { rij.push(veld); rijen.push(rij); }
  if (!rijen.length) return [];
  const kop = rijen[0].map((k) => k.trim());
  return rijen.slice(1)
    .filter((r) => r.some((x) => x.trim()))
    .map((r) => Object.fromEntries(kop.map((k, i) => [k, (r[i] ?? '').trim()])));
}

// ---------- datums ----------

const DAG_KORT = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const DAG_LANG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const DAG_NR = { zo: 0, ma: 1, di: 2, wo: 3, do: 4, vr: 5, za: 6 };

const tijdFmt = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });
const datumFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' });
const langFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });

export function datum(x) {
  const d = x instanceof Date ? x : new Date(x);
  return isNaN(d) ? null : d;
}

export function zelfdeDag(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function wanneer(x) {
  const d = datum(x);
  if (!d) return '';
  const nu = new Date();
  const gister = new Date(nu); gister.setDate(nu.getDate() - 1);
  if (zelfdeDag(d, nu)) return 'vandaag ' + tijdFmt.format(d);
  if (zelfdeDag(d, gister)) return 'gisteren ' + tijdFmt.format(d);
  const dagen = (nu - d) / 86400000;
  if (dagen > 0 && dagen < 6) return DAG_KORT[d.getDay()] + ' ' + tijdFmt.format(d);
  const toekomst = (d - nu) / 86400000;
  if (toekomst > 0 && toekomst < 6) return DAG_KORT[d.getDay()] + ' ' + tijdFmt.format(d);
  return datumFmt.format(d);
}

export function langeDatum(x) {
  const d = datum(x);
  return d ? langFmt.format(d) : '';
}

export function weekNummer(x = new Date()) {
  const d = new Date(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()));
  const dag = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dag);
  const jaarStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - jaarStart) / 86400000 + 1) / 7);
}

// Maandag 00:00 van de week waarin x valt.
export function beginVanWeek(x = new Date()) {
  const d = new Date(x);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function begroeting(x = new Date()) {
  const u = x.getHours();
  if (u < 6) return 'Goedenacht';
  if (u < 12) return 'Goedemorgen';
  if (u < 18) return 'Goedemiddag';
  return 'Goedenavond';
}

export function dagNaam(x = new Date()) {
  return DAG_LANG[x.getDay()];
}

// ritme: [{ dag: 'wo', tijd: '23:30' }]. Met week erbij is het één keer per maand: week 4 op zo is de vierde zondag.
// Een lichte dagcheck leest geen berichten van Tom, dus die telt hier niet als volgende run.
export function volgendeRun(ritme, na = new Date()) {
  let beste = null;
  for (const r of ritme || []) {
    if (r.soort === 'dagcheck') continue;
    if (!(r.dag in DAG_NR) || !/^\d{1,2}:\d{2}$/.test(r.tijd || '')) continue;
    const [u, m] = r.tijd.split(':').map(Number);
    for (let i = 0; i < (r.week ? 64 : 8); i++) {
      const t = new Date(na);
      t.setDate(t.getDate() + i);
      t.setHours(u, m, 0, 0);
      if (t.getDay() !== DAG_NR[r.dag] || t <= na) continue;
      if (r.week && Math.ceil(t.getDate() / 7) !== r.week) continue;
      if (!beste || t < beste) beste = t;
      break;
    }
  }
  return beste;
}

// Tijdstip van een volgende run: "wo 23 dec, 23:30".
export function runTijd(x) {
  const d = datum(x);
  if (!d) return '';
  return `${DAG_KORT[d.getDay()]} ${datumFmt.format(d)}, ${tijdFmt.format(d)}`;
}

export function ritmeTekst(ritme) {
  if (!ritme || !ritme.length) return 'Geen vast ritme';
  // Runs op dezelfde tijd en van dezelfde soort samen: "zo, ma, di 06:47 (dagcheck), za 20:07 (weekrun)".
  const groepen = [];
  const DAG_VOL = { ma: 'maandag', di: 'dinsdag', wo: 'woensdag', do: 'donderdag', vr: 'vrijdag', za: 'zaterdag', zo: 'zondag' };
  const TELWOORD = ['', 'eerste', 'tweede', 'derde', 'vierde'];
  for (const r of ritme) {
    if (r.week) { groepen.push({ tijd: r.tijd, soort: '', dagen: [`elke ${TELWOORD[r.week]} ${DAG_VOL[r.dag]} van de maand`] }); continue; }
    const g = groepen.find((x) => x.tijd === r.tijd && x.soort === (r.soort || ''));
    if (g) g.dagen.push(r.dag);
    else groepen.push({ tijd: r.tijd, soort: r.soort || '', dagen: [r.dag] });
  }
  return groepen.map((g) => `${g.dagen.join(', ')} ${g.tijd}${g.soort ? ` (${g.soort})` : ''}`).join(', ');
}

export function nieuwId(team, soort) {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const stempel = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const r = Math.random().toString(36).slice(2, 6);
  return `${stempel}-tom-${soort}-${r}`;
}

export function nuIso() {
  // Lokale tijd met tijdzone, zodat de teams en Tom dezelfde klok lezen.
  const d = new Date();
  const p = (n) => String(Math.abs(n)).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const teken = off >= 0 ? '+' : '-';
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${teken}${p(Math.floor(off / 60))}:${p(off % 60)}`;
}

export function meervoud(n, een, meer) {
  return `${n} ${n === 1 ? een : meer}`;
}

export async function kopieer(tekst) {
  try {
    await navigator.clipboard.writeText(tekst);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = tekst;
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
    return ok;
  }
}

// De persoonlijke kennismakingspagina van Groove 21 voor één plek (Groovy). Alleen deze vorm is een knop waard.
export function kennismakingsLink(u) {
  try {
    const url = new URL(String(u || '').trim());
    return url.origin === 'https://groove21.nl' && url.pathname === '/kennismaking/' && url.searchParams.get('voor') ? url.href : null;
  } catch (e) {
    return null;
  }
}

// Een concept kan een link hebben als [tekst](https://...). Platte tekst maakt daar "tekst: https://..." van.
const MD_LINK = /\[([^\]\n]+)\]\((https:\/\/[^)\s]+)\)/g;
export function platteTekst(tekst) {
  return String(tekst || '').replace(MD_LINK, '$1: $2');
}

// Kopieert een concept zo dat de link in Gmail klikbaar blijft: als opgemaakte tekst, met platte tekst ernaast.
export async function kopieerConcept(tekst) {
  const plat = platteTekst(tekst);
  if (!MD_LINK.test(String(tekst || ''))) return kopieer(plat);
  MD_LINK.lastIndex = 0;
  try {
    const ontsnap = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const rijk = String(tekst).split(/\n{2,}/).map((a) => `<p>${ontsnap(a.trim()).replace(/\[([^\]\n]+)\]\((https:\/\/[^)\s]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`).replace(/\n/g, '<br>')}</p>`).join('');
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': new Blob([rijk], { type: 'text/html' }),
      'text/plain': new Blob([plat], { type: 'text/plain' }),
    })]);
    return true;
  } catch (e) {
    return kopieer(plat);
  }
}

// "versturen_vanaf" uit een concept: de datum als die nog in de toekomst ligt, anders null.
export function nogNietVersturen(c, nu = new Date()) {
  const d = String(c?.versturen_vanaf || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const vandaag = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(nu);
  return d > vandaag ? d : null;
}

export function datumLang(iso) {
  const [j, m, d] = String(iso).split('-').map(Number);
  const dt = new Date(Date.UTC(j, m - 1, d, 12));
  return new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dt);
}

export function veiligeUrl(u) {
  try {
    const url = new URL(u);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch (e) {
    return null;
  }
}
