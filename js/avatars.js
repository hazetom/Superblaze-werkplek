// De avatars uit het ontwerp, als losse svg's.

import { h } from '../vendor/preact.js';
import htm from '../vendor/htm.js';

const html = htm.bind(h);

const ACHTERGROND = {
  iris: '#EEE9FF', groovy: '#FFEBDC', pip: '#E2F5E6', coda: '#F8E8E2', echo: '#FFE3EE',
  max: '#E8E8ED', warren: '#E4ECF7', athena: '#DDF2EF', tom: '#1D1D1F', bouwer: '#E3EAF2',
};

const VORM = {
  iris: html`<rect x="19" y="7" width="10" height="6" rx="2" fill="#6B4EE6"/><rect x="21.5" y="12" width="5" height="5" fill="#6B4EE6"/><rect x="12" y="16" width="24" height="24" rx="8" fill="#6B4EE6"/><circle cx="19.5" cy="26" r="2.2" fill="#FFF"/><circle cx="28.5" cy="26" r="2.2" fill="#FFF"/><path d="M20.5 31.5q3.5 3 7 0" stroke="#FFF" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  groovy: html`<rect x="21" y="3" width="6" height="5" rx="1.5" fill="#D9661F"/><rect x="22.6" y="6" width="2.8" height="14" fill="#D9661F"/><circle cx="24" cy="22" r="7.5" fill="#D9661F"/><circle cx="24" cy="33" r="11" fill="#D9661F"/><circle cx="20" cy="31" r="2.2" fill="#FFF"/><circle cx="28" cy="31" r="2.2" fill="#FFF"/><path d="M20.5 36q3.5 3 7 0" stroke="#FFF" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  pip: html`<path d="M23 14.5q1-6 5-4" stroke="#2E9B4F" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="24" cy="27" r="13" fill="#2E9B4F"/><circle cx="19.5" cy="24" r="2.2" fill="#FFF"/><circle cx="28.5" cy="24" r="2.2" fill="#FFF"/><path d="M21 28.5h6l-3 4z" fill="#F2A93B"/>`,
  coda: html`<rect x="28.5" y="7" width="3.5" height="28" rx="1.5" fill="#B76E5B"/><path d="M32 7q8 3 6.5 12q-1.5-5-6.5-6z" fill="#B76E5B"/><ellipse cx="21" cy="34" rx="11.5" ry="8.5" fill="#B76E5B"/><circle cx="17" cy="33" r="2" fill="#FFF"/><circle cx="24.5" cy="33" r="2" fill="#FFF"/><path d="M17.5 37.5q3.5 2.6 7 0" stroke="#FFF" stroke-width="1.7" fill="none" stroke-linecap="round"/>`,
  echo: html`<path d="M22 39C9 31 6 20 13 15.5c4-2.5 7.5-1 9 2c1.5-3 5-4.5 9-2c7 4.5 4 15.5-9 23.5z" fill="#E0457B"/><circle cx="17.5" cy="24" r="2.2" fill="#FFF"/><circle cx="26.5" cy="24" r="2.2" fill="#FFF"/><path d="M18.5 29q3.5 3 7 0" stroke="#FFF" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M38.5 18q3 5 0 10" stroke="#E0457B" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  max: html`<circle cx="24" cy="25" r="15" fill="#3A3A3C"/><path d="M24 25V10a15 15 0 0 1 13 7.5z" fill="#A1A1A6"/><circle cx="19" cy="28" r="2.2" fill="#FFF"/><circle cx="27" cy="28" r="2.2" fill="#FFF"/><path d="M19.5 33q3.5 3 7 0" stroke="#FFF" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  warren: html`<path d="M24 13q-1-6 5-7q0 6-5 7z" fill="#2E7D5B"/><circle cx="24" cy="28" r="14" fill="#1F4E8C"/><circle cx="19.5" cy="26" r="2.2" fill="#FFF"/><circle cx="28.5" cy="26" r="2.2" fill="#FFF"/><path d="M20.5 31.5q3.5 3 7 0" stroke="#FFF" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  athena: html`<path d="M12.5 17L14 7.5L20.5 13z" fill="#0F7A73"/><path d="M35.5 17L34 7.5L27.5 13z" fill="#0F7A73"/><ellipse cx="24" cy="27" rx="13.5" ry="14" fill="#0F7A73"/><circle cx="18.6" cy="23.5" r="4.6" fill="#FFF"/><circle cx="29.4" cy="23.5" r="4.6" fill="#FFF"/><circle cx="18.6" cy="23.5" r="2" fill="#0B4F4A"/><circle cx="29.4" cy="23.5" r="2" fill="#0B4F4A"/><path d="M22.4 28.6h3.2l-1.6 2.8z" fill="#E8A93A"/>`,
  bouwer: html`<circle cx="24" cy="28" r="13" fill="#4A6382"/><path d="M11.5 21.5a12.5 10 0 0 1 25 0z" fill="#F2B33D"/><rect x="9" y="20" width="30" height="3.4" rx="1.7" fill="#F2B33D"/><rect x="22.6" y="11.5" width="2.8" height="5" rx="1.2" fill="#E09E22"/><circle cx="19.5" cy="28" r="2.2" fill="#FFF"/><circle cx="28.5" cy="28" r="2.2" fill="#FFF"/><path d="M20 33q4 3.2 8 0" stroke="#FFF" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  tom: html`<text x="24" y="30" text-anchor="middle" font-size="17" font-weight="700" fill="#FFF" font-family="system-ui, sans-serif">T</text>`,
};

export function Avatar({ team, size = 36, slaapt = false }) {
  const vorm = VORM[team] || VORM.max;
  return html`<span class=${'avatar' + (slaapt ? ' slaapt' : '')} style=${`width:${size}px;height:${size}px;background:${ACHTERGROND[team] || '#E8E8ED'}`} aria-hidden="true">
    <svg viewBox="0 0 48 48" width=${Math.round(size * 0.82)} height=${Math.round(size * 0.82)}>${vorm}</svg>
  </span>`;
}
