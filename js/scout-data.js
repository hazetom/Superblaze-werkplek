// De gegevens achter het scoutrapport van Groovy. Hier staat geen enkele plek: alles komt uit de privérepo.

import { conceptStatus, CONCEPT_KLAAR } from './model.js';
import { datum } from './util.js';

export const weekNr = (week) => Number(String(week || '').split('-W')[1]) || '';

export const KANAAL = {
  mail: { l: 'Mail', lang: 'Mail naar hun algemene adres' },
  formulier: { l: 'Formulier', lang: 'Via het contactformulier' },
  'dm-instagram': { l: 'DM', lang: 'DM op Instagram' },
  'dm-facebook': { l: 'DM', lang: 'DM op Facebook' },
};

export const SEGMENT = {
  'terras-zondagmiddag': { l: 'Terras op zondagmiddag', bg: '#EEF3EA', t: '#3E5236', vlak: '#D6E2CF' },
  'evenement-seizoen': { l: 'Evenement in het seizoen', bg: '#E8F1F7', t: '#2F4A5E', vlak: '#D3E2EC' },
  trouwlocatie: { l: 'Trouwlocatie', bg: '#F1ECF6', t: '#4A3F5C', vlak: '#E5DFEE' },
  'bureau-planner': { l: 'Bruiloftsbureau of planner', bg: '#F4ECF0', t: '#5C3F4E', vlak: '#EBDDE4' },
  'diner-borrel': { l: 'Diner en borrel', bg: '#FFF1E6', t: '#7A4A22', vlak: '#EDE0D2' },
  zorg: { l: 'Zorg', bg: '#ECF2F1', t: '#35504B', vlak: '#D9E5E2' },
};
const GEEN_SEGMENT = { l: '', bg: '#F2F2F5', t: '#48484A', vlak: '#E4E2DC' };
export const segmentVan = (s) => SEGMENT[s] || GEEN_SEGMENT;

// Getinte vlakken voor foto's die er niet zijn of niet laden: rustige tinten, per plek telkens een andere.
export const TINTEN = [['#D6E2CF', '#3E5236'], ['#E9DDCD', '#5C4730'], ['#DCE4EA', '#3A4A57'], ['#E5DFEE', '#4A3F5C'], ['#E4E0D2', '#4E4A36']];

// Het nieuwste rapport waar deze plek in staat. Voor de link vanaf de kaart.
export function scoutVan(team, id) {
  for (const r of team.scout || []) {
    const uit = (r.uitgelicht || []).some((u) => u && u.id === id);
    if (uit) return { week: r.week, uitgelicht: true, href: `#/t/${team.id}/tab/scoutrapport/${r.week}/${encodeURIComponent(id)}` };
    if ((r.overig || []).some((o) => o && o.id === id)) return { week: r.week, uitgelicht: false, href: `#/t/${team.id}/tab/scoutrapport/${r.week}` };
  }
  return null;
}

export function conceptVan(team, id) {
  if (!id) return null;
  return (team.concepten || []).find((c) => c.id === id) || null;
}

const KEUZES = ['benaderen', 'anders', 'overslaan'];
const VERSTUURD = ['verstuurd', 'aangepast verstuurd'];

// Wat Tom na dit rapport met de plek deed, het laatste eerst telt.
// Geeft null als hij nog niets koos of zijn keuze introk.
export function keuzeVan(team, p, rapport, concept) {
  const sinds = datum(rapport.datum)?.getTime() || 0;
  const lijst = [];
  for (const a of p?.acties || []) {
    if (!KEUZES.includes(a.actie)) continue;
    const t = datum(a.datum)?.getTime() || 0;
    // Telt als het na het rapport kwam, of uit dit rapport zelf (met de week erbij).
    if (t < sinds && a.week !== rapport.week) continue;
    lijst.push({ t, soort: a.actie, ingetrokken: String(a.waarde || '').toLowerCase() === 'ingetrokken', tekst: a.tekst || '', wacht: a.wacht, entry: a });
  }
  if (concept) {
    const s = conceptStatus(team, concept);
    if (s.door === 'tom' && s.status !== CONCEPT_KLAAR) {
      lijst.push({ t: datum(s.datum)?.getTime() || 0, soort: VERSTUURD.includes(s.status) ? 'verstuurd' : 'niet', wacht: !team.verwerkt?.[s.entry?.id] });
    } else if (s.status !== CONCEPT_KLAAR) {
      lijst.push({ t: 0, soort: VERSTUURD.includes(s.status) || ['beantwoord', 'afgerond'].includes(s.status) ? 'verstuurd' : 'niet', wacht: false });
    }
  }
  if (!lijst.length) return null;
  lijst.sort((a, b) => a.t - b.t);
  const laatste = lijst[lijst.length - 1];
  if (laatste.ingetrokken) return null;
  return laatste;
}

// Telt de kanalen over alle gekozen plekken.
export function telKanalen(rapport) {
  const alle = [...(rapport.uitgelicht || []), ...(rapport.overig || [])];
  const n = { mail: 0, formulier: 0, dm: 0 };
  for (const x of alle) {
    if (x?.kanaal === 'mail') n.mail++;
    else if (x?.kanaal === 'formulier') n.formulier++;
    else if (String(x?.kanaal || '').startsWith('dm-')) n.dm++;
  }
  return n;
}

export const lijstVan = (x) => (Array.isArray(x) ? x.filter((y) => typeof y === 'string' && y.trim()) : []);
