// Test van de kaart van Groovy, met een nep-repo en alleen verzonnen plekken rond een verzonnen plaats in de Noordzee.
// Loopt mee met test/rook.mjs, en kan ook los: node test/kaart.mjs. Zelfde instellingen als de rooktest.
// Vier delen die niets van elkaar weten, dus ze lopen tegelijk.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { laadPlaywright, vindChrome, nepGithub, serveer, nieuwVenster } from './nep.mjs';

const dagIso = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date(Date.now() + n * 86400000));
const csv = (rijen) => `${rijen.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')}\n`;
const KOP = ['id', 'naam', 'functie', 'organisatie', 'soort', 'spoor', 'plaats', 'adres', 'kanaal', 'bron', 'datum_gevonden', 'status', 'laatste_contact', 'volgende_stap', 'volgende_datum', 'notitie', 'tier', 'tier_reden', 'favoriet', 'kennismakingslink'];
const MIDDEN = { naam: 'Proefstad', lat: 53.6, lon: 3.6 };

// p: { id, naam, soort, plaats, status, contact, stap, datum, tier, favoriet, lat, lon, gebeurd: [[dag, soort, tekst]] }
function repo(plekken, extra = {}) {
  const bestanden = new Map(Object.entries({
    'bedrijf.json': JSON.stringify({ naam: 'Superblaze', tijdzone: 'Europe/Amsterdam', via_github: { snelle_lijn: false }, teams: [
      { id: 'groovy', naam: 'Groovy', project: 'Groove 21', rolTekst: 'Proef', kleur: '#D9661F', gloed: '#FFCBA4', status: 'actief', statustekst: '', model: 'Sonnet', ritme: [{ dag: 'za', tijd: '10:00' }], taart: 5, kanalen: ['updates', 'vragen', 'te-versturen', 'aanvragen'], tabs: ['kaart', 'scoutrapport', 'pijplijn', 'contacten'] },
    ] }),
    'teams/groovy/stand.md': '# Stand\n',
    'teams/groovy/verwerkt.json': JSON.stringify({ postvak: {} }),
    'teams/groovy/cijfers.json': JSON.stringify({ doel: { label: 'optredens geboekt', huidig: 0, streef: 4, wanneer: 'de zomer' }, cijfers: [] }),
    'teams/groovy/contacten.csv': csv([KOP, ...plekken.map((p) => [p.id, '', '', p.naam, p.soort || 'cafe', 'horeca', p.plaats || 'Proefstad', p.adres ?? `info@${p.id}.nl`, 'mail', `https://${p.id}.nl`, dagIso(-60), p.status || 'nieuw', p.contact || '', p.stap || '', p.datum || '', '', p.tier || 'A', 'Proefreden', p.favoriet ? 'ja' : '', ''])]),
    'teams/groovy/verloop.csv': csv([['contact', 'datum', 'soort', 'tekst', 'bron'], ...plekken.flatMap((p) => (p.gebeurd || []).map(([d, s, t, b]) => [p.id, d, s, t, b || 'gmail']))]),
    'teams/groovy/plekken-geo.json': JSON.stringify({ centrum: MIDDEN, plekken: Object.fromEntries(plekken.map((p) => [p.id, { lat: p.lat, lon: p.lon, precisie: 'adres', km: 5.8, woonplaats: p.plaats || 'Proefstad' }])) }),
    'teams/groovy/witte-vlekken.json': JSON.stringify({ straal_km: 30, vlekken: [{ naam: 'Leegdorp', lat: 53.72, lon: 3.45, km: 14 }] }),
    ...extra,
  }));
  return { bestanden, ...nepGithub(bestanden) };
}
const concept = (id, contact, soort = 'eerste', rest = '') => `---\nid: ${id}\naan: Team\norganisatie: Proef\nkanaal: mail\nadres: info@${contact}.nl\nbron: https://voorbeeld.nl\nonderwerp: Proef\nsoort: ${soort}\ncontact: ${contact}\nstatus: klaar\n${rest}---\nHoi,\n\nProeftekst.\n`;

// Negen benaderde plekken, zoals bij de eerste ronde, met alle standen erbij en een database van 60 plekken in drie plaatsen.
const g = (n) => dagIso(-n);
const benaderd = (p, n = 1) => ({ status: 'benaderd', contact: g(n), stap: 'Herinnering na tien dagen als er geen antwoord is', gebeurd: [[g(n), 'gemaild', `Gemaild naar info@${p.id}.nl`]], ...p });
const NEGEN = () => [
  benaderd({ id: 'wacht-1', naam: 'Café Wacht Een', lat: 53.62, lon: 3.55 }),
  benaderd({ id: 'wacht-2', naam: 'Café Wacht Twee', lat: 53.66, lon: 3.7 }),
  benaderd({ id: 'wacht-3', naam: 'Café Wacht Drie', lat: 53.55, lon: 3.5 }),
  benaderd({ id: 'oud-1', naam: 'Café Lang Geleden', lat: 53.52, lon: 3.72 }, 45),
  benaderd({ id: 'oud-2', naam: 'Café Lang Met Herinnering', lat: 53.5, lon: 3.6 }, 45),
  benaderd({ id: 'nuniet', naam: 'Festival Nu Niet', soort: 'evenement', status: 'nu-niet', datum: dagIso(200), stap: 'Opnieuw voorstellen', lat: 53.68, lon: 3.52, gebeurd: [[g(1), 'gemaild', 'Gemaild naar info@nuniet.nl'], [g(1), 'nu-niet', 'ze zitten dit jaar vol']] }),
  benaderd({ id: 'praat', naam: 'Hotel Gesprek', soort: 'hotel', status: 'in gesprek', stap: 'Tom is aan zet: antwoorden (gisteren)', lat: 53.58, lon: 3.68, gebeurd: [[g(9), 'gemaild', 'Gemaild naar info@praat.nl'], [g(1), 'antwoord', 'ze willen weten wat kan']] }),
  benaderd({ id: 'boek', naam: 'Strandtent Geboekt', soort: 'paviljoen', status: 'raak', datum: dagIso(60), stap: 'Optreden', lat: 53.64, lon: 3.62, gebeurd: [[g(20), 'gemaild', ''], [g(10), 'antwoord', 'leuk'], [dagIso(60), 'optreden', 'duo', 'oud-klik']] }),
  benaderd({ id: 'slot', naam: 'Bar Op Slot', status: 'niet-meer-benaderen', lat: 53.6, lon: 3.48, gebeurd: [[g(5), 'gemaild', ''], [g(4), 'niet-meer', 'haal ons van de lijst']] }),
];
const DATABASE = () => [
  ...Array.from({ length: 60 }, (_, i) => ({ id: `db-${i}`, naam: `Databaseplek ${i}`, soort: 'restaurant', plaats: ['Eendorp', 'Tweedorp', 'Driedorp'][i % 3], tier: 'SABC'[i % 4], lat: [53.59, 53.56, 53.64][i % 3] + (i % 7) * 0.001, lon: [3.6, 3.75, 3.47][i % 3] + (i % 5) * 0.002 })),
  { id: 'past-niet', naam: 'Café Ons Oordeel', plaats: 'Eendorp', status: 'afgewezen', tier: 'C', lat: 53.592, lon: 3.6 },
];
const extraNegen = () => ({
  'teams/groovy/te-versturen/2099-01-01-herinnering.md': concept('2099-01-01-herinnering', 'oud-2', 'herinnering'),
  'teams/groovy/te-versturen/2099-01-02-nieuw.md': concept('2099-01-02-nieuw', 'db-0', 'eerste', 'gmail_concept: 18c2f5a3b4d6e7f8\ngmail_account: proef@gmail.com\n'),
  // Tom drukte ooit op verstuurd, maar het team zette dit concept daarna terug: dan telt het bestand.
  'teams/groovy/te-versturen/2099-01-03-terug.md': concept('2099-01-03-terug', 'db-4').replace('status: klaar', 'status: niet versturen'),
  'teams/groovy/postvak/2026-01-01T1000-tom-concept-status-oud.json': JSON.stringify({ id: 'oude-klik', datum: '2026-01-01T10:00:00+01:00', van: 'tom', soort: 'concept-status', op: 'teams/groovy/te-versturen/2099-01-03-terug.md', status: 'verstuurd' }),
  'teams/groovy/verwerkt.json': JSON.stringify({ postvak: { 'oude-klik': '2026-01-02T10:00:00+01:00' } }),
  'teams/groovy/keuze.json': JSON.stringify({ week: '2099-W01', plekken: [{ id: 'db-0', nummer: 1, reden: 'Proefreden' }, { id: 'wacht-1', nummer: 2, reden: 'Al benaderd' }] }),
  'teams/groovy/scout/2099-W01.json': JSON.stringify({ week: '2099-W01', datum: '2099-01-01T10:00:00+01:00', titel: 'Proefrapport', uitgelicht: [{ id: 'slot', omschrijving: 'Op slot.', kans: 3, kanaal: 'mail', fotos: [] }], overig: [] }),
});

const fouten = [];
const SCHERMEN = process.env.SCHERMEN;
if (SCHERMEN) mkdirSync(SCHERMEN, { recursive: true });
const { chromium } = laadPlaywright();
const browser = await chromium.launch({ executablePath: vindChrome(), headless: true });
const { basis, stop } = await serveer();

async function deel(naam, nep, opties, fn) {
  const t = { stap: 'openen' };
  let context;
  let page;
  try {
    context = await nieuwVenster(browser, nep, opties);
    await context.route('https://service.pdok.nl/**', (r) => r.abort());
    page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => fouten.push(`${naam}: fout in de pagina: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.startsWith('https://service.pdok.nl/')) fouten.push(`${naam}: console: ${m.text()}`); });
    const klopt = (ok, tekst) => { if (!ok) fouten.push(`${naam}, ${t.stap}: ${tekst}`); };
    const foto = async (f) => { if (SCHERMEN) { await page.waitForTimeout(250); await page.screenshot({ path: join(SCHERMEN, `kaart-${f}.png`) }); } };
    await page.goto(`${basis}/#/t/groovy/tab/kaart`);
    await page.locator('.kr-lenzen').waitFor();
    await page.locator('.kr-leaflet.leaflet-container').waitFor();
    await fn({ page, t, klopt, foto, nep, postvak: () => nep.geschreven.filter((p) => p.includes('/postvak/')).map((p) => JSON.parse(nep.bestanden.get(p))) });
  } catch (e) {
    fouten.push(`${naam}, ${t.stap}: ${e.message.split('\n').slice(0, 3).join(' ')}`);
    if (SCHERMEN) await page?.screenshot({ path: join(SCHERMEN, `kaart-fout-${naam.replace(/\W+/g, '-')}.png`) }).catch(() => {});
  } finally {
    await context?.close();
  }
}

const pin = (page, id) => page.locator(`.kaart-laag [data-id="${id}"]`);
const lens = (page, naam) => page.locator('.kr-lenzen').getByRole('button', { name: naam });
const laag = (page, naam) => page.locator('.kr-laagkeus').getByRole('button', { name: naam });
const groepen = async (page) => (await page.locator('.kr-groepkop').allTextContents()).map((x) => x.replace(/[▸▾]/g, ''));

// ---------- 1. niets benaderd ----------
const leeg = () => deel('Leeg', repo(DATABASE()), {}, async ({ page, t, klopt, foto }) => {
  t.stap = 'openen met niets benaderd';
  await page.getByText('Nog niets benaderd. Druk je bij een bericht').waitFor();
  klopt(await page.locator('.kl-pin, .kl-stip, .kl-bol').count() === 0, 'de kaart is niet leeg');
  klopt(await page.locator('.kr-rij').count() === 0, 'de lijst is niet leeg');
  await foto('leeg');
  t.stap = 'Topkansen op een lege kaart';
  await laag(page, /^Topkansen/).click();
  klopt(await page.locator('.kl-stip').count() === 15, `${await page.locator('.kl-stip').count()} stippen in plaats van 15`);
  klopt(!(await page.locator('.kr-kaartleeg').count()), 'de uitleg staat er nog');
});

// ---------- 2. de knoppen, zoeken en aanwijzen ----------
const knoppen = () => deel('Knoppen', repo([...NEGEN(), ...DATABASE()], extraNegen()), { viewport: { width: 1440, height: 860 } }, async ({ page, t, klopt, foto }) => {
  t.stap = 'openen';
  await pin(page, 'wacht-1').waitFor();
  klopt(await page.locator('.kl-pin').count() === 8, `${await page.locator('.kl-pin').count()} pins in plaats van 8 (zonder Niet meer mailen)`);
  klopt(await page.locator('.kl-stip, .kl-bol, .kl-ringen circle, .kl-vlekgroep').count() === 0, 'er staat iets uit de database of een ring op de kaart');
  klopt((await groepen(page)).join('|') === 'Jij bent aan zet1|Geboekt1|Wacht op antwoord4|Nu niet, later weer1|Geen antwoord1', `de groepjes kloppen niet: ${(await groepen(page)).join('|')}`);
  klopt(await page.locator('.kr-rij').count() === 7, 'Geen antwoord staat niet ingeklapt');
  klopt(await page.locator('.kaart-laag .kl-zet').count() === 1, 'niet precies 1 rode stip');
  klopt((await page.locator('.kr-cijfers').textContent()) === '9 benaderd · 1 in gesprek · 1 van 4 geboekt', `de kop klopt niet: ${await page.locator('.kr-cijfers').textContent()}`);
  klopt((await page.locator('.kr-klaarregel').textContent()).startsWith('2 berichten klaar om te versturen'), 'de regel met klaarstaande berichten klopt niet (een oude klik telt mee?)');
  klopt((await page.locator('.kr-klaarregel').getAttribute('href')) === '#/t/groovy/k/te-versturen', 'de regel verwijst niet naar #te-versturen');
  klopt(await page.locator('.kr-keuzenr').count() === 0, 'het keuzenummer staat er nog bij een benaderde plek');
  const buiten = await page.locator('.kl-pin').evaluateAll((l) => { const k = document.querySelector('.kr-leaflet').getBoundingClientRect(); return l.filter((e) => { const b = e.getBoundingClientRect(); return b.left < k.left || b.right > k.right || b.top < k.top || b.bottom > k.bottom; }).length; });
  klopt(buiten === 0, `${buiten} pins buiten beeld bij het openen`);
  const lagen = await page.locator('.kr-lenzen > *').evaluateAll((l) => new Set(l.filter((e) => e.offsetHeight).map((e) => Math.round(e.getBoundingClientRect().top + e.offsetHeight / 2))).size);
  klopt(lagen === 1, `de knoppen staan op ${lagen} regels`);
  await foto('negen-1440');

  t.stap = 'standen uit en aan';
  for (const [naam, id] of [['In gesprek', 'praat'], ['Geboekt', 'boek'], ['Wacht op antwoord', 'wacht-1'], ['Nu niet', 'nuniet'], ['Geen antwoord', 'oud-1']]) {
    const b = lens(page, new RegExp(`^${naam}`));
    await b.click();
    klopt((await b.getAttribute('aria-pressed')) === 'false' && await pin(page, id).count() === 0, `${naam} uit haalt de pin niet weg`);
    await b.click();
    klopt(await pin(page, id).count() === 1, `${naam} aan zet de pin niet terug`);
  }
  await lens(page, /^Niet meer mailen/).click();
  klopt(await pin(page, 'slot').count() === 1, 'Niet meer mailen toont de plek niet');
  await lens(page, /^Niet meer mailen/).click();
  klopt(await pin(page, 'slot').count() === 0, 'Niet meer mailen gaat niet weer uit');

  t.stap = 'aanwijzen met de muis';
  await pin(page, 'nuniet').hover();
  const kaartje = page.locator('.kr-kaartje');
  await kaartje.waitFor();
  const tekst = (await kaartje.innerText()).replace(/\s+/g, ' ');
  for (const x of ['Festival Nu Niet', 'Evenement · Proefstad · 5,8 km', 'Nu niet, later weer', 'Gemaild naar info@nuniet.nl', 'Antwoord: ze zitten dit jaar vol', 'Hierna: Groovy probeert het weer vanaf', 'Klik om bij te werken']) klopt(tekst.includes(x), `in het kaartje ontbreekt "${x}": ${tekst}`);
  klopt(await page.locator('.kl-pin title').count() === 0, 'de pin heeft nog een tooltip van de browser');
  await foto('aanwijzen');
  await page.mouse.move(5, 5);
  await kaartje.waitFor({ state: 'detached' });

  t.stap = 'aanwijzen met het toetsenbord';
  await page.getByRole('button', { name: 'Alles in beeld' }).focus();
  await page.locator('.kr-leaflet').evaluate((e) => e.focus());
  await page.keyboard.press('Tab');
  await kaartje.waitFor();
  const eerste = await page.evaluate(() => document.activeElement.getAttribute('data-id'));
  klopt(Boolean(eerste), 'Tab komt niet op een pin');
  await page.keyboard.press('Enter');
  await page.locator('.kr-plek').waitFor();
  klopt(await kaartje.count() === 0, 'het kaartje blijft staan na Enter');
  await page.keyboard.press('Escape');
  await page.locator('.kr-plek').waitFor({ state: 'detached' });

  t.stap = 'Topkansen en Alle goede';
  await laag(page, /^Topkansen/).click();
  klopt(await page.locator('.kl-stip').count() === 15, 'Topkansen toont niet 15 stippen');
  klopt(await page.locator('.kl-keuze').count() === 1, 'de keuze van Groovy heeft geen oranje ring');
  klopt(await page.locator('.kr-keuzenr').count() === 1, 'het nummer van de keuze staat niet in de lijst');
  await foto('topkansen');
  await laag(page, /^Alle goede/).click();
  klopt(await page.locator('.kl-stip').count() === 30, 'Alle goede toont niet 30 stippen');
  klopt((await laag(page, /^Topkansen/).getAttribute('aria-pressed')) === 'false', 'er staan twee lagen tegelijk aan');

  t.stap = 'Hele database';
  await laag(page, /^Hele database/).click();
  klopt(await page.locator('.kl-bol').count() === 3, `${await page.locator('.kl-bol').count()} bollen in plaats van 3`);
  klopt(await page.locator('.kl-ringen circle').count() === 4 && await page.locator('.kl-vlekgroep').count() === 1, 'de ringen of de witte vlek ontbreken');
  const over = await page.evaluate(() => {
    const mid = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width / 2]; };
    const bol = [...document.querySelectorAll('.kl-bol .kl-rand')].map(mid);
    return [...document.querySelectorAll('.kl-pin .kl-rand')].map(mid).filter(([x, y, r]) => bol.some(([a, b, s]) => Math.hypot(a - x, b - y) < r + s - 3)).length;
  });
  klopt(over === 0, `${over} pins liggen over een bol`);
  await foto('database');
  t.stap = 'klik op een bol';
  const voor = await page.locator('.kl-ringen circle').first().getAttribute('r');
  await page.locator('.kl-bol', { hasText: '21' }).click();
  await page.locator('.kr-aantal', { hasText: 'Eendorp' }).waitFor();
  klopt(await page.locator('.kr-rij').count() === 21, `${await page.locator('.kr-rij').count()} plekken in plaats van 21`);
  klopt((await page.locator('.kl-ringen circle').first().getAttribute('r')) === voor, 'een klik op een bol zoomt in');
  klopt((await page.locator('.kr-rij .kr-tier').first().textContent()).includes('Top'), 'de beste staat niet bovenaan');
  await foto('bol');
  await page.locator('.kr-rij').first().click();
  await page.locator('.kr-plek').getByRole('button', { name: 'Schrijf een bericht' }).or(page.locator('.kr-plek .kr-taak')).first().waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '‹ Alles' }).click();
  await laag(page, /^Hele database/).click();
  klopt(await page.locator('.kl-bol, .kl-ringen circle').count() === 0, 'Hele database gaat niet uit');

  t.stap = 'zoeken';
  const zoek = page.getByPlaceholder('Zoek op naam, plaats of soort');
  await zoek.fill('Databaseplek 41');
  await page.locator('.kr-aantal', { hasText: '1 gevonden' }).waitFor();
  klopt(await pin(page, 'db-41').count() === 1, 'de gevonden plek staat niet op de kaart');
  await zoek.fill('ons oordeel');
  await page.locator('.kr-rij .kr-pil', { hasText: 'Past niet bij ons' }).waitFor();
  await zoek.fill('');
  t.stap = 'filters en voortgang';
  await page.getByRole('button', { name: /^Filters/ }).click();
  await page.locator('.kr-paneel').getByRole('button', { name: /^Cafés en bars/ }).click();
  klopt(await pin(page, 'wacht-1').count() === 0 && await pin(page, 'praat').count() === 1, 'het filter op soort werkt niet');
  await page.getByRole('button', { name: 'Wis alles' }).click();
  await page.getByRole('button', { name: 'Voortgang' }).click();
  const v = await page.locator('.kr-voortgang').innerText();
  klopt(/Benaderd\s*9/.test(v) && /Reactie\s*4/.test(v) && v.includes('1 van 4 geboekt'), `Voortgang klopt niet: ${v.slice(0, 160).replace(/\s+/g, ' ')}`);
  await foto('voortgang');

  t.stap = 'Pijplijn';
  await page.goto(`${basis}/#/t/groovy/tab/pijplijn`);
  await page.locator('.kolom').first().waitFor();
  const kolom = async (n) => (await page.locator('.kolom', { has: page.locator('.kolom-kop', { hasText: n }) }).locator('.pijp-kaart').allTextContents()).join('|');
  klopt((await kolom('Nu niet')).includes('Festival Nu Niet'), 'Nu niet heeft geen eigen kolom');
  klopt((await kolom('Past niet bij ons')).includes('Café Ons Oordeel') && !(await kolom('Past niet bij ons')).includes('Bar Op Slot'), 'Past niet en Niet meer mailen staan door elkaar');
  klopt((await kolom('Niet meer mailen')).includes('Bar Op Slot'), 'Niet meer mailen heeft geen eigen kolom');
  t.stap = 'scoutrapport, plek op slot';
  await page.goto(`${basis}/#/t/groovy/tab/scoutrapport`);
  await page.getByText('Deze plek staat op slot.').waitFor();
  klopt(await page.getByRole('button', { name: 'Doen', exact: true }).count() === 0, 'een plek op slot heeft nog een knop Doen');
  t.stap = '#te-versturen';
  await page.goto(`${basis}/#/t/groovy/k/te-versturen`);
  await page.getByRole('button', { name: 'Klaar (2)' }).waitFor();
});

// ---------- 3. Wat is er gebeurd? ----------
const gebeurd = () => deel('Wat is er gebeurd', repo([...NEGEN(), ...DATABASE()], extraNegen()), {}, async ({ page, t, klopt, foto, nep, postvak }) => {
  const paneel = page.locator('.kr-plek');
  const open = async (id) => {
    await page.keyboard.press('Escape');
    await paneel.waitFor({ state: 'detached' });
    await pin(page, id).click();
    await paneel.waitFor();
  };
  const laatste = () => postvak().slice(-1)[0];
  const wachtOp = async (n) => { for (let i = 0; i < 100 && postvak().length < n; i++) await page.waitForTimeout(50); };
  const gelijk = (velden) => { const l = laatste(); for (const [k, x] of Object.entries(velden)) klopt(l?.[k] === x, `${k} is ${JSON.stringify(l?.[k])}, niet ${JSON.stringify(x)}`); };
  const knop = (n) => paneel.getByRole('button', { name: n, exact: true });
  const stand = (id) => pin(page, id).getAttribute('data-stand');

  t.stap = 'Positief antwoord';
  await open('wacht-1');
  await knop('Positief antwoord').click();
  await paneel.getByLabel('Wat zeiden ze?').fill('ze willen graag een zondagmiddag');
  await foto('antwoord');
  await knop('Opslaan').click();
  await wachtOp(1);
  gelijk({ soort: 'plek', contact: 'wacht-1', actie: 'stand', waarde: 'in gesprek', aan_zet: 'tom', tekst: 'ze willen graag een zondagmiddag' });
  await paneel.getByText('Jij bent aan zet: antwoorden.').waitFor();
  klopt(await stand('wacht-1') === 'gesprek', 'de pin is niet meteen paars');
  t.stap = 'Ik heb geantwoord';
  await knop('Ik heb geantwoord').click();
  await wachtOp(2);
  gelijk({ actie: 'stand', waarde: 'in gesprek', aan_zet: 'zij' });
  await paneel.getByText('Zij zijn aan zet', { exact: false }).first().waitFor();
  t.stap = 'twee keer terugdraaien';
  await knop('Terugdraaien').click();
  await wachtOp(3);
  gelijk({ actie: 'terugdraaien', waarde: postvak()[1].id });
  await paneel.getByText('Jij bent aan zet: antwoorden.').waitFor();
  await knop('Terugdraaien').click();
  await wachtOp(4);
  for (let i = 0; i < 40 && await stand('wacht-1') !== 'wacht'; i++) await page.waitForTimeout(50);
  klopt(await stand('wacht-1') === 'wacht', 'na terugdraaien wacht de plek niet weer op antwoord');

  t.stap = 'Nu niet';
  await open('oud-2');
  await paneel.getByRole('button', { name: 'Herinnering verstuurd' }).waitFor();
  await knop('Nu niet').click();
  klopt(await knop('Opslaan').isDisabled(), 'Opslaan kan zonder datum');
  await paneel.getByText('Over een half jaar').click();
  await foto('nu-niet');
  await knop('Opslaan').click();
  await wachtOp(5);
  gelijk({ actie: 'stand', waarde: 'nu-niet', contact: 'oud-2' });
  klopt(laatste().vanaf > dagIso(175) && laatste().vanaf < dagIso(190) && !('tekst' in laatste()), `vanaf klopt niet: ${JSON.stringify(laatste())}`);
  await paneel.getByText('Groovy probeert het weer vanaf').waitFor();
  klopt(await paneel.getByRole('button', { name: 'Herinnering verstuurd' }).count() === 0, 'de herinnering staat er nog na Nu niet');
  t.stap = 'Nu niet, eigen datum';
  await knop('Nu niet: andere datum').click();
  await paneel.getByText('Kies een datum').click();
  await paneel.getByLabel('Weer proberen vanaf').fill(dagIso(300));
  await knop('Opslaan').click();
  await wachtOp(6);
  gelijk({ waarde: 'nu-niet', vanaf: dagIso(300) });

  t.stap = 'Geboekt en nog een optreden';
  await open('boek');
  await knop('Nog een optreden').click();
  await paneel.getByLabel('Datum van het optreden').fill(dagIso(-3));
  await paneel.getByLabel('Notitie', { exact: false }).first().fill('trio, 15 uur');
  await knop('Opslaan').click();
  await wachtOp(7);
  gelijk({ actie: 'optreden', waarde: dagIso(-3), tekst: 'trio, 15 uur' });
  await pin(page, 'boek').locator('.kl-keer', { hasText: '2×' }).waitFor();
  klopt((await page.locator('.kr-cijfers').textContent()).includes('2 van 4 geboekt'), 'het tweede optreden telt niet mee voor het doel');
  await paneel.locator('.kr-optredens', { hasText: 'Gespeeld' }).waitFor();
  await foto('twee-optredens');
  t.stap = 'optreden vervallen';
  await paneel.locator('.kr-optredens li', { hasText: 'Gespeeld' }).getByRole('button', { name: 'Vervallen' }).click();
  await wachtOp(8);
  gelijk({ actie: 'optreden-vervallen', waarde: dagIso(-3) });
  await pin(page, 'boek').locator('.kl-keer').waitFor({ state: 'detached' });

  t.stap = 'favoriet';
  await knop('Maak favoriet').click();
  await wachtOp(9);
  gelijk({ actie: 'favoriet', waarde: 'aan', contact: 'boek' });
  await pin(page, 'boek').locator('.kl-hart').waitFor();
  await page.keyboard.press('Escape');
  await lens(page, /^Favoriet/).click();
  klopt(await page.locator('.kl-pin').count() === 1, 'Favoriet filtert niet');
  await lens(page, /^Favoriet/).click();

  t.stap = 'Past niet bij ons';
  await open('wacht-3');
  await knop('Past niet bij ons').click();
  await wachtOp(10);
  gelijk({ actie: 'stand', waarde: 'afgewezen', contact: 'wacht-3' });
  await paneel.getByText('Ons eigen oordeel', { exact: false }).waitFor();

  t.stap = 'Niet meer mailen';
  await laag(page, /^Topkansen/).click();
  await open('db-0');
  await paneel.getByRole('button', { name: 'Ik heb hem verstuurd' }).waitFor();
  await knop('Niet meer mailen').click();
  klopt(postvak().length === 10, 'Niet meer mailen vraagt geen bevestiging');
  await foto('niet-meer');
  await knop('Ja, niet meer mailen').click();
  await wachtOp(11);
  gelijk({ actie: 'stand', waarde: 'niet-meer-benaderen', contact: 'db-0' });
  await paneel.getByText('gooi het daar weg', { exact: false }).waitFor();
  klopt(await paneel.getByRole('button', { name: /verstuurd|Schrijf een bericht/ }).count() === 0, 'een plek op slot heeft nog een concept of een knop voor een bericht');
  await foto('op-slot');
  await page.keyboard.press('Escape');
  klopt(await pin(page, 'db-0').count() === 0, 'de pin van een plek op slot blijft staan');
  klopt((await page.locator('.kr-klaarregel').count()) === 0, 'het concept van een plek op slot telt nog mee als klaar');
  t.stap = 'van het slot';
  await lens(page, /^Niet meer mailen/).click();
  await open('db-0');
  await knop('Van het slot halen').click();
  klopt(postvak().length === 11, 'van het slot halen vraagt geen bevestiging');
  await knop('Ja, haal van het slot').click();
  await wachtOp(12);
  gelijk({ actie: 'terugdraaien', waarde: postvak()[10].id, van_slot: true });
  await paneel.getByRole('button', { name: 'Ik heb hem verstuurd' }).waitFor();
  t.stap = 'van een oud slot, met een datum';
  await open('slot');
  await knop('Van het slot halen').click();
  klopt(await knop('Ja, haal van het slot').isDisabled(), 'een oud slot kan eraf zonder datum');
  await paneel.getByText('Volgend jaar').click();
  await knop('Ja, haal van het slot').click();
  await wachtOp(13);
  gelijk({ actie: 'stand', waarde: 'nu-niet', contact: 'slot', van_slot: true });

  t.stap = 'verstuurd: dan pas op de kaart';
  await open('db-0');
  await paneel.getByRole('button', { name: 'Ik heb hem verstuurd' }).click();
  await wachtOp(14);
  gelijk({ soort: 'concept-status', status: 'verstuurd' });
  await paneel.getByText('Gemaild naar info@db-0.nl').first().waitFor();
  klopt(await stand('db-0') === 'wacht', 'na versturen staat de plek niet als Wacht op antwoord op de kaart');

  t.stap = 'terugdraaien van een klik die al verwerkt is';
  const klik = { id: 'klik-verwerkt', datum: new Date().toISOString(), van: 'tom', soort: 'plek', contact: 'wacht-2', actie: 'stand', waarde: 'nu-niet', vanaf: dagIso(90) };
  nep.zet('teams/groovy/postvak/klik-verwerkt.json', JSON.stringify(klik));
  nep.zet('teams/groovy/verwerkt.json', JSON.stringify({ postvak: { 'oude-klik': 'x', 'klik-verwerkt': new Date().toISOString() } }));
  nep.zet('teams/groovy/contacten.csv', nep.bestanden.get('teams/groovy/contacten.csv').replace(/^("wacht-2".*?)"benaderd","([^"]*)","[^"]*",""/m, `$1"nu-niet","$2","Opnieuw voorstellen","${dagIso(90)}"`));
  nep.zet('teams/groovy/verloop.csv', `${nep.bestanden.get('teams/groovy/verloop.csv')}"wacht-2","${dagIso(0)}","nu-niet","","klik-verwerkt"\n`);
  nep.zet('teams/groovy/terugdraaien.json', JSON.stringify({ 'klik-verwerkt': { datum: dagIso(0), contact: 'wacht-2', soort: 'nu-niet', voor: { status: 'benaderd', volgende_datum: '' }, na: { status: 'nu-niet', volgende_datum: dagIso(90) }, concepten: {}, nmb: [] } }));
  await page.reload();
  await pin(page, 'wacht-2').waitFor();
  klopt(await stand('wacht-2') === 'nuniet', 'de verwerkte klik staat niet op de kaart');
  await open('wacht-2');
  await knop('Terugdraaien').click();
  await wachtOp(15);
  gelijk({ actie: 'terugdraaien', waarde: 'klik-verwerkt' });
  for (let i = 0; i < 40 && await stand('wacht-2') !== 'wacht'; i++) await page.waitForTimeout(50);
  klopt(await stand('wacht-2') === 'wacht', 'terugdraaien van een verwerkte klik is niet meteen te zien');
});

// ---------- 4. telefoon, tablet en 300 plekken ----------
const veel = () => {
  const standen = [['benaderd', 'gemaild'], ['benaderd', 'gemaild'], ['nu-niet', 'nu-niet'], ['in gesprek', 'antwoord'], ['raak', 'optreden'], ['herinnerd', 'herinnerd']];
  let z = 7;
  const toeval = () => { z = (z * 16807) % 2147483647; return z / 2147483647; };
  return Array.from({ length: 300 }, (_, i) => {
    const [status, soort] = standen[i % standen.length];
    const oud = i % 2 ? 50 : 5;
    const kern = i % 3 === 0; // een derde dicht op elkaar in de stad
    return { id: `veel-${i}`, naam: `Plek ${i}`, status, contact: g(oud), datum: status === 'nu-niet' ? dagIso(100) : '', tier: 'SA'[i % 2], favoriet: i % 40 === 0, plaats: kern ? 'Proefstad' : 'Omgeving',
      lat: MIDDEN.lat + (toeval() - 0.5) * (kern ? 0.03 : 0.5), lon: MIDDEN.lon + (toeval() - 0.5) * (kern ? 0.05 : 0.8), gebeurd: [[g(oud), 'gemaild', ''], [g(oud - 1), soort, soort === 'optreden' ? 'duo' : 'proef', `k${i}`]] };
  });
};
const smal = (naam, breedte, hoogte, extra) => deel(naam, repo([...NEGEN(), ...DATABASE()], extraNegen()), { viewport: { width: breedte, height: hoogte }, hasTouch: true, ...extra }, async ({ page, t, klopt, foto }) => {
  t.stap = 'openen';
  await pin(page, 'nuniet').waitFor();
  klopt(await page.evaluate(() => document.documentElement.scrollWidth) <= breedte, 'de pagina is breder dan het scherm');
  await foto(`negen-${breedte}`);
  t.stap = 'tikken op een pin';
  await pin(page, 'nuniet').tap();
  await page.locator('.kr-plek').waitFor();
  klopt(await page.locator('.kr-plek').evaluate((e) => getComputedStyle(e).position) === 'fixed', 'de plek opent niet als onderpaneel');
  klopt(await page.locator('.kr-kaartje').count() === 0, 'er staat een kaartje bij de pin na een tik');
  await page.locator('.kr-plekstand', { hasText: 'Antwoord: ze zitten dit jaar vol' }).waitFor();
  const klein = await page.evaluate(() => [...document.querySelectorAll('.kaart-tab *')].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className.baseVal ?? e.className).slice(0, 5));
  klopt(!klein.length, `tekst kleiner dan 12 px: ${klein.join(', ')}`);
  await foto(`plek-${breedte}`);
  await page.getByRole('button', { name: '‹ Lijst' }).click();
  t.stap = 'bol op een smal scherm';
  await laag(page, /^Hele database/).tap();
  await page.locator('.kl-bol').first().tap();
  await page.locator('.kr-terugalles').waitFor();
  await foto(`bol-${breedte}`);
});
const druk = () => deel('300 plekken', repo([...veel(), ...DATABASE()]), { viewport: { width: 1440, height: 860 } }, async ({ page, t, klopt, foto }) => {
  t.stap = 'openen';
  await page.locator('.kl-pin').first().waitFor();
  const meet = () => page.evaluate(() => {
    const l = [...document.querySelectorAll('.kl-pin')].map((e) => { const b = e.querySelector('.kl-rand').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2, n: Number(e.querySelector('.kl-aantal')?.textContent || 1) }; });
    let raak = 0;
    l.forEach((a, i) => l.slice(i + 1).forEach((b) => { if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 5) raak++; }));
    return { pins: l.length, plekken: l.reduce((s, x) => s + x.n, 0), raak };
  });
  const m = await meet();
  klopt(m.plekken === 300, `samen ${m.plekken} plekken in plaats van 300`);
  klopt(m.raak <= m.pins * 0.03, `${m.raak} pins liggen over elkaar (van ${m.pins})`);
  klopt(m.pins > 40 && m.pins < 260, `${m.pins} pins: te veel of te weinig samengevoegd`);
  await foto('300');
  t.stap = 'snelheid';
  const ms = await page.evaluate(async () => {
    const b = document.querySelector('.kr-lens');
    const t0 = performance.now();
    for (let i = 0; i < 6; i++) { b.click(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); }
    return (performance.now() - t0) / 6;
  });
  klopt(ms < 400, `een knop aan of uit duurt ${Math.round(ms)} ms`);
  t.stap = 'samengevoegde pin';
  await page.locator('.kl-samen').last().click();
  await page.locator('.kr-aantal', { hasText: 'plekken bij elkaar' }).waitFor();
  await page.getByRole('button', { name: 'Inzoomen' }).first().click();
  await page.waitForTimeout(900);
  klopt((await meet()).raak <= 8, 'na inzoomen liggen pins over elkaar');
  await foto('300-ingezoomd');
  if (process.env.DEBUG_TEKST) console.log(JSON.stringify({ ...m, ms: Math.round(ms) }));
});

// ---------- de mail wordt bijgehouden ----------
const post = () => {
  const nep = repo([
    benaderd({ id: 'terug', naam: 'Café Adres Weg', status: 'onderzocht', stap: 'Ander adres zoeken: de mail kwam terug', lat: 53.6, lon: 3.6, gebeurd: [[g(1), 'gemaild', ''], [g(1), 'niet-bezorgd', 'De mail naar info@terug.nl kwam terug']] }),
    benaderd({ id: 'auto', naam: 'Café Met Vakantie', datum: dagIso(9), lat: 53.62, lon: 3.55, gebeurd: [[g(1), 'gemaild', ''], [g(1), 'automatisch', 'Automatisch antwoord: dicht tot maandag']] }),
    benaderd({ id: 'beantwoord', naam: 'Hotel Beantwoord', status: 'in gesprek', stap: 'Wacht op hen (vandaag)', lat: 53.58, lon: 3.68, gebeurd: [[g(3), 'gemaild', ''], [g(1), 'antwoord', 'ze willen weten wat kan']] }),
    { id: 'nieuw-mail', naam: 'Bistro Mail', lat: 53.64, lon: 3.62 }, { id: 'nieuw-form', naam: 'Bistro Formulier', lat: 53.62, lon: 3.65 },
  ], {
    'teams/groovy/te-versturen/2099-01-01-mail.md': concept('2099-01-01-mail', 'nieuw-mail'),
    'teams/groovy/te-versturen/2099-01-01-form.md': concept('2099-01-01-form', 'nieuw-form').replace('kanaal: mail', 'kanaal: contactformulier').replace('adres: info@nieuw-form.nl', 'adres: https://nieuw-form.nl/contact'),
    'teams/groovy/berichten/2026-12-22T1000-groovy-mail.json': JSON.stringify({ id: '2026-12-22T1000-groovy-mail', team: 'groovy', kanaal: 'aanvragen', soort: 'vraag', datum: new Date(Date.now() - 86400000).toISOString(), titel: 'Hotel Beantwoord wil meer weten', tekst: 'Ze willen weten wat kan.', contact: 'beantwoord', draad: '18c2f5a3b4d6e7f8', wacht_op_tom: false }),
  });
  const b = JSON.parse(nep.bestanden.get('bedrijf.json'));
  b.via_github.mail = ['groovy'];
  nep.zet('bedrijf.json', JSON.stringify(b));
  return deel('Mail', nep, { viewport: { width: 1440, height: 860 } }, async ({ page, t, klopt, foto }) => {
    t.stap = 'wie is aan zet';
    await pin(page, 'auto').waitFor();
    klopt(await pin(page, 'terug').count() === 0, 'een mail die terugkwam telt nog als benaderd');
    klopt(await page.locator('.kaart-laag .kl-zet').count() === 0, 'Tom antwoordde al in Gmail, maar staat nog aan zet');
    t.stap = 'automatisch antwoord';
    await pin(page, 'auto').click();
    await page.locator(':visible', { hasText: /^Automatisch antwoord: dicht tot maandag$/ }).first().waitFor();
    await foto('mail-automatisch');
    t.stap = 'uitleg bij een mail en bij een formulier';
    await laag(page, /^Alle goede/).click();
    await pin(page, 'nieuw-mail').click();
    await page.getByText('Dan ziet Groovy dat vanzelf', { exact: false }).waitFor();
    await foto('mail-concept');
    await pin(page, 'nieuw-form').click();
    await page.getByText('Dit gaat niet via Gmail', { exact: false }).waitFor();
    await foto('mail-formulier');
    t.stap = '#te-versturen';
    await page.goto(`${basis}/#/t/groovy/k/te-versturen`);
    await page.getByText('Wat je in Gmail verstuurt, ziet Groovy vanzelf', { exact: false }).waitFor();
    klopt(await page.locator('.concept .mail-noot').count() === 1, 'de waarschuwing hoort alleen bij het formulier');
    await foto('mail-te-versturen');
  });
};

try {
  await Promise.all([post(), leeg(), knoppen(), gebeurd(), smal('Telefoon', 412, 915, { isMobile: true }), smal('Tablet', 800, 1000), druk()]);
} finally {
  await browser.close();
  stop();
}
if (fouten.length) {
  console.error('Kaarttest mislukt:');
  for (const f of fouten) console.error(`- ${f}`);
  process.exit(1);
}
console.log('Kaarttest geslaagd: leeg, negen en 300 plekken, alle knoppen en lagen, aanwijzen met muis en toetsenbord, telefoon en tablet, wat er in de mail gebeurde, en elke knop onder Wat is er gebeurd?.');
