// Test van Groovy als boekingskantoor: het menu, Vandaag, het dossier, de pijplijn, de agenda en Praat met Groovy.
// Een nep-repo met alleen verzonnen plekken. Loopt mee met test/rook.mjs, en kan ook los: node test/kantoor.mjs.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { laadPlaywright, vindChrome, nepGithub, serveer, nieuwVenster } from './nep.mjs';

const dagIso = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date(Date.now() + n * 86400000));
const toen = (min) => new Date(Date.now() - min * 60000).toISOString();
const csv = (rijen) => `${rijen.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')}\n`;
const KOP = ['id', 'naam', 'functie', 'organisatie', 'soort', 'spoor', 'plaats', 'adres', 'kanaal', 'bron', 'datum_gevonden', 'status', 'laatste_contact', 'volgende_stap', 'volgende_datum', 'notitie', 'tier', 'tier_reden', 'favoriet', 'kennismakingslink'];
const g = (n) => dagIso(-n);
const PLEKKEN = [
  { id: 'vraag', naam: 'Hotel Vraagteken', status: 'in gesprek', contact: g(1), stap: 'Tom is aan zet: antwoorden', gebeurd: [[g(6), 'gemaild', 'Gemaild naar info@vraag.example'], [g(1), 'antwoord', 'ze willen een prijs voor hun borrel']] },
  { id: 'boek', naam: 'Strandtent Geboekt', status: 'raak', contact: g(20), datum: dagIso(5), stap: 'Optreden', gebeurd: [[g(20), 'gemaild', ''], [dagIso(5), 'optreden', 'zomerborrel', 'klik-1']] },
  { id: 'gespeeld', naam: 'Café Gespeeld', status: 'raak', contact: g(40), datum: g(3), stap: 'Optreden', gebeurd: [[g(40), 'gemaild', ''], [g(3), 'optreden', 'opening', 'klik-2']] },
  { id: 'optie', naam: 'Podium Optie', status: 'in gesprek', contact: g(10), stap: 'Zij zijn aan zet', gebeurd: [[g(12), 'gemaild', ''], [g(10), 'antwoord', 'leuk'], [dagIso(50), 'optie', 'jubileum', 'klik-3']] },
  { id: 'wacht', naam: 'Bistro Wacht', status: 'benaderd', contact: g(2), datum: dagIso(12), stap: 'Herinnering', gebeurd: [[g(2), 'gemaild', 'Gemaild naar info@wacht.example']] },
  { id: 'later', naam: 'Festival Later', status: 'nu-niet', contact: g(5), datum: dagIso(200), stap: 'Opnieuw voorstellen', gebeurd: [[g(5), 'gemaild', ''], [g(4), 'nu-niet', 'vol']] },
  { id: 'nieuw', naam: 'Restaurant Nieuw' },
];
const VOORSTEL = '**Wat ze schreven:** ze willen een prijs voor hun borrel.\n\n**Mijn voorstel** (staat als concept in de draad, jij vult aan en verstuurt):\n\n> Beste Proef,\n>\n> Wat leuk! Een duo kost [Tom: prijs].\n>\n> Groet\n\n[Open de mail in Gmail](https://mail.google.com/mail/?authuser=proef@example.com#all/abc)';
const concept = (id, contact, soort, rest = '') => `---\nid: ${id}\naan: Team\norganisatie: ${contact}\nkanaal: mail\nadres: info@${contact}.example\nbron: https://voorbeeld.example\nonderwerp: Proef\nsoort: ${soort}\ncontact: ${contact}\nstatus: klaar\ngmail_concept: 18c2f5a3b4d6e7f8\ngmail_account: proef@example.com\n${rest}---\nHoi,\n\nProeftekst.\n`;
const bericht = (b) => [`teams/groovy/berichten/${b.id}.json`, JSON.stringify({ team: 'groovy', ...b })];

function repo(vol = true) {
  const team = (id, naam, extra) => ({ id, naam, project: naam, rolTekst: 'Proef', kleur: '#D9661F', gloed: '#FFCBA4', status: 'actief', statustekst: '', model: 'Sonnet', ritme: [{ dag: 'za', tijd: '10:00' }], taart: 5, ...extra });
  const pl = vol ? PLEKKEN : [PLEKKEN[6]];
  const bestanden = new Map(Object.entries({
    'bedrijf.json': JSON.stringify({ naam: 'Superblaze', tijdzone: 'Europe/Amsterdam', via_github: { snelle_lijn: false }, teams: [
      team('groovy', 'Groovy', { project: 'Proefband', indeling: 'boekingskantoor', kanalen: ['updates', 'vragen', 'besluiten', 'te-versturen', 'aanvragen'], tabs: ['kaart', 'pijplijn', 'agenda', 'scoutrapport'] }),
      team('coda', 'Coda', { kanalen: ['updates', 'vragen'], tabs: [] }),
    ] }),
    'teams/coda/stand.md': '# Stand\n',
    'teams/groovy/stand.md': '# Stand\n\nProefstand.\n',
    'teams/groovy/verwerkt.json': JSON.stringify({ postvak: {} }),
    'teams/groovy/cijfers.json': JSON.stringify({ doel: { label: 'optredens geboekt', huidig: 0, streef: 4, wanneer: 'de zomer' }, cijfers: [] }),
    'teams/groovy/contacten.csv': csv([KOP, ...pl.map((p) => [p.id, '', '', p.naam, 'cafe', 'horeca', 'Proefstad', `info@${p.id}.example`, 'mail', 'https://voorbeeld.example', g(60), p.status || 'nieuw', p.contact, p.stap, p.datum, '', 'A', 'Proefreden', '', ''])]),
    'teams/groovy/verloop.csv': csv([['contact', 'datum', 'soort', 'tekst', 'bron'], ...pl.flatMap((p) => (p.gebeurd || []).map(([d, s, t, b]) => [p.id, d, s, t, b || 'gmail']))]),
    'teams/groovy/plekken-geo.json': JSON.stringify({ centrum: { naam: 'Proefstad', lat: 53.6, lon: 3.6 }, plekken: Object.fromEntries(pl.map((p, i) => [p.id, { lat: 53.6 + i * 0.01, lon: 3.6, precisie: 'adres', km: 5, woonplaats: 'Proefstad' }])) }),
  }));
  if (vol) for (const [k, v] of [
    ['teams/groovy/afspraken.json', JSON.stringify({ plekken: { boek: { tijd: '15.00 tot 17.00', bezetting: 'Duo', open: 'Stroom', bijgewerkt: g(1) } } })],
    ['teams/groovy/te-versturen/2099-01-01-check.md', concept('2099-01-01-check', 'boek', 'check', `optreden: ${dagIso(5)}\n`)],
    ['teams/groovy/te-versturen/2099-01-02-dank.md', concept('2099-01-02-dank', 'gespeeld', 'bedankje', `optreden: ${g(3)}\n`)],
    ...[1, 2, 3].map((n) => [`teams/groovy/te-versturen/2099-01-03-m${n}.md`, concept(`2099-01-03-m${n}`, `los${n}`, 'eerste').replace(/contact: .*\n/, '')]),
    bericht({ id: '2026-01-01T1000-groovy-a', datum: toen(90), kanaal: 'aanvragen', soort: 'vraag', contact: 'vraag', titel: 'Hotel Vraagteken wil een prijs', tekst: VOORSTEL }),
    bericht({ id: '2026-01-01T1001-groovy-b', datum: toen(80), kanaal: 'besluiten', soort: 'besluit', titel: 'Meedoen aan een proefpodium?', tekst: 'Ik zou het doen.', deadline: dagIso(4), als_je_niets_doet: 'dan verloopt het.', opties: [{ id: 'ja', label: 'Ja, doe maar' }, { id: 'nee', label: 'Dit jaar niet' }] }),
    bericht({ id: '2026-01-01T1002-groovy-c', datum: toen(70), kanaal: 'updates', soort: 'update', titel: 'Een proefupdate', tekst: 'Gewoon nieuws.' }),
  ]) bestanden.set(k, v);
  return { bestanden, ...nepGithub(bestanden) };
}

const fouten = [];
const SCHERMEN = process.env.SCHERMEN;
if (SCHERMEN) mkdirSync(SCHERMEN, { recursive: true });
const { chromium } = laadPlaywright();
const browser = await chromium.launch({ executablePath: vindChrome(), headless: true });
const { basis, stop } = await serveer();

async function deel(naam, nep, opties, fn) {
  const t = { stap: 'openen' };
  let context; let page;
  try {
    context = await nieuwVenster(browser, nep, opties);
    await context.route('https://service.pdok.nl/**', (r) => r.abort());
    page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => fouten.push(`${naam}: fout in de pagina: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.startsWith('https://service.pdok.nl/')) fouten.push(`${naam}: console: ${m.text()}`); });
    const klopt = (ok, tekst) => { if (!ok) fouten.push(`${naam}, ${t.stap}: ${tekst}`); };
    const post = () => nep.geschreven.filter((p) => p.includes('/postvak/')).map((p) => JSON.parse(nep.bestanden.get(p)));
    const breed = async () => {
      const te = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.kt-lijst, .kt-detail, .kt-achter, .kt-k, .kt-kop')].filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName));
      klopt(!te.length, `loopt buiten beeld: ${te.join(', ')}`);
      const pil = await page.locator('.kt-p').evaluateAll((l) => Math.max(0, ...l.map((e) => e.offsetHeight)));
      klopt(pil < 34, `een pil is ${pil} hoog`);
    };
    const foto = async (f) => { await breed(); if (SCHERMEN) { await page.waitForTimeout(200); await page.screenshot({ path: join(SCHERMEN, `kantoor-${f}.png`) }); } };
    // Drukt op een knop en geeft terug wat er in het postvak bij kwam.
    const schrijft = async (doe, n = 1) => {
      const voor = post().length;
      await doe();
      for (let i = 0; i < 60 && post().length < voor + n; i++) await page.waitForTimeout(100);
      const bij = post().slice(voor);
      klopt(bij.length === n, `${bij.length} keer geschreven in plaats van ${n}`);
      return bij;
    };
    const naar = async (h) => { await page.goto(`${basis}/${h}`); };
    await fn({ page, t, klopt, foto, naar, schrijft, detail: page.locator('.kt-detail'), lijst: page.locator('.kt-lijst') });
    const mis = nep.geschreven.filter((p) => !p.startsWith('teams/groovy/postvak/'));
    klopt(!mis.length, `de app schreef buiten het postvak: ${mis.join(', ')}`);
  } catch (e) {
    fouten.push(`${naam}, ${t.stap}: ${e.message.split('\n').slice(0, 3).join(' ')}`);
    if (SCHERMEN) await page?.screenshot({ path: join(SCHERMEN, `kantoor-fout-${naam}.png`) }).catch(() => {});
  } finally { await context?.close(); }
}
const kaartje = (page, naam) => page.locator('.kt-lijst .kt-k', { hasText: naam });
const pilOp = (vak, tekst) => vak.locator('.kt-stap .ja', { hasText: tekst }).waitFor();

const vandaag = () => deel('Vandaag', repo(), { viewport: { width: 1440, height: 900 } }, async ({ page, t, klopt, foto, naar, schrijft, detail, lijst }) => {
  t.stap = 'openen';
  await naar('#/t/groovy');
  await lijst.getByRole('heading', { name: 'Vandaag' }).waitFor();
  const koppen = await lijst.locator('h3').allTextContents();
  klopt(koppen.join('|') === 'Eerst antwoorden|Versturen|Beslissen|Voor een optreden|Loopt vanzelf', `de groepen kloppen niet: ${koppen.join('|')}`);
  klopt(await lijst.locator('.kt-k').count() === 5, `${await lijst.locator('.kt-k').count()} kaartjes in plaats van 5`);
  klopt((await page.locator('.kt-menu .kt-n').textContent()) === '5', 'de teller in het menu klopt niet');
  klopt((await lijst.locator('.sub').first().textContent()).startsWith('Vijf dingen, ongeveer'), 'de regel onder Vandaag klopt niet');
  klopt((await detail.locator('h2').textContent()) === 'Hotel Vraagteken', 'het eerste staat niet meteen open');
  await foto('vandaag-1440');

  t.stap = 'antwoorden';
  await pilOp(detail, 'In gesprek');
  await detail.getByText('Een duo kost [Tom: prijs]').waitFor();
  klopt((await detail.getByRole('link', { name: 'Open in Gmail' }).getAttribute('href')).startsWith('https://mail.google.com/'), 'geen link naar Gmail');
  await detail.getByRole('button', { name: 'Anders schrijven' }).click();
  await page.locator('#kt-anders').fill('korter graag');
  let [b] = await schrijft(() => detail.getByRole('button', { name: 'Vraag het Groovy' }).click());
  klopt(b.soort === 'bericht' && b.contact === 'vraag' && b.tekst.endsWith('korter graag'), `Anders schrijven schreef ${JSON.stringify(b)}`);
  await detail.getByRole('button', { name: 'Kunnen we niet' }).click();
  [b] = await schrijft(() => detail.getByRole('button', { name: 'Vraag het Groovy' }).click());
  klopt(b.contact === 'vraag' && /kunnen dan niet/.test(b.tekst), 'Kunnen we niet schreef iets anders');
  await detail.getByLabel(/^Vraag Groovy iets over/).fill('Hoe groot is het terras?');
  [b] = await schrijft(() => detail.getByRole('button', { name: 'Stuur' }).click());
  klopt(b.contact === 'vraag' && b.tekst === 'Hoe groot is het terras?', 'de vraag bij de plek klopt niet');
  await detail.locator('.kt-gesprek li.tom', { hasText: 'Hoe groot is het terras?' }).waitFor();

  t.stap = 'de afspraak';
  await detail.getByRole('button', { name: 'Aanpassen' }).click();
  await detail.locator('input[name=prijs]').fill('€ 350');
  await detail.locator('input[name=bezetting]').fill('Trio');
  [b] = await schrijft(() => detail.getByRole('button', { name: 'Bewaar', exact: true }).click());
  klopt(b.soort === 'plek' && b.actie === 'afspraak' && JSON.stringify(b.velden) === JSON.stringify({ bezetting: 'Trio', prijs: '€ 350' }), `de afspraak schreef ${JSON.stringify(b)}`);
  await detail.locator('.kt-dl dd', { hasText: '€ 350' }).waitFor();
  await foto('dossier');

  t.stap = 'ik heb geantwoord';
  [b] = await schrijft(() => detail.getByRole('button', { name: 'Ik heb geantwoord' }).click());
  klopt(b.soort === 'antwoord' && b.op === '2026-01-01T1000-groovy-a', `Ik heb geantwoord schreef ${JSON.stringify(b)}`);
  await detail.getByText('Nu zijn zij aan zet').waitFor();
  klopt((await detail.locator('h2').textContent()) === 'Hotel Vraagteken', 'het dossier verdween na het antwoord');
  klopt(await kaartje(page, 'Hotel Vraagteken').count() === 0, 'het kaartje staat er nog');

  t.stap = 'de stapel mails';
  await kaartje(page, '3 nieuwe mails').click();
  await detail.getByText('Alle drie staan als concept in Gmail').waitFor();
  await detail.getByRole('button', { name: 'Bekijk ze hier' }).click();
  klopt(await detail.locator('.kt-stapel details').count() === 3, 'niet alle mails staan in de stapel');
  await detail.locator('.kt-stapel summary').first().click();
  await foto('stapel');

  t.stap = 'een besluit';
  await kaartje(page, 'Meedoen aan een proefpodium?').click();
  await detail.getByText('dan verloopt het.').waitFor();
  await foto('besluit');
  await detail.getByRole('button', { name: 'Dit jaar niet' }).click();
  [b] = await schrijft(() => detail.getByRole('button', { name: 'Verstuur je keuze' }).click());
  klopt(b.soort === 'antwoord' && b.op === '2026-01-01T1001-groovy-b' && b.keuze === 'nee', `het besluit schreef ${JSON.stringify(b)}`);

  t.stap = 'een optreden';
  await kaartje(page, 'Strandtent Geboekt').click();
  await pilOp(detail, 'Geboekt');
  await detail.getByRole('heading', { name: 'De laatste check' }).waitFor();
  await detail.locator('.kt-dl dd', { hasText: '15.00 tot 17.00' }).waitFor();
  await foto('optreden');
  const twee = await schrijft(() => detail.getByRole('button', { name: 'Is al geregeld' }).click(), 2);
  klopt(twee[0]?.velden?.geregeld === dagIso(5) && twee[1]?.soort === 'concept-status' && twee[1]?.status === 'niet versturen', `Is al geregeld schreef ${JSON.stringify(twee)}`);
  await detail.getByText('Groovy stuurt hier niets meer voor').waitFor();
  klopt(await kaartje(page, 'Strandtent Geboekt').count() === 0, 'het optreden staat er nog');

  t.stap = 'een bedankje';
  await kaartje(page, 'Café Gespeeld').click();
  await detail.getByRole('heading', { name: 'Een bedankje' }).waitFor();
  await pilOp(detail, 'Gespeeld');
});

const rest = () => deel('Schermen', repo(), { viewport: { width: 1440, height: 900 } }, async ({ page, t, klopt, foto, naar, schrijft, detail, lijst }) => {
  const menu = (l) => page.locator('.kt-menu').getByRole('link', { name: l });
  t.stap = 'pijplijn';
  await naar('#/t/groovy');
  await menu('Pijplijn').click();
  await lijst.getByRole('heading', { name: 'Pijplijn' }).waitFor();
  const tel = await lijst.locator('.kt-stap b').allTextContents();
  klopt(tel.join() === '1,1,1,1,1', `de stappen tellen ${tel.join()}`);
  await foto('pijplijn');
  await lijst.locator('.kt-stap button').nth(2).click();
  klopt((await lijst.locator('.kt-k b').allTextContents()).join() === 'Podium Optie', 'kiezen op Optie toont iets anders');
  await lijst.locator('.kt-stap button').nth(2).click();
  await lijst.getByRole('button', { name: /^Nu niet/ }).click();
  await kaartje(page, 'Festival Later').waitFor();
  await lijst.getByRole('searchbox').fill('restaurant nieuw');
  await kaartje(page, 'Restaurant Nieuw').click();
  await detail.getByText('Nog geen contact gehad').waitFor();
  klopt(await detail.locator('.kt-stap').count() === 0, 'een nieuwe plek heeft al een stap');
  t.stap = 'een optie noteren';
  await lijst.getByRole('searchbox').fill('bistro');
  await kaartje(page, 'Bistro Wacht').click();
  await detail.getByText('herinnering klaar', { exact: false }).waitFor();
  await detail.locator('.kt-gebeurd').getByRole('button', { name: /optie/i }).first().click();
  await detail.locator('.kt-gebeurd input[type=date]').fill(dagIso(30));
  const [b] = await schrijft(() => detail.locator('.kt-gebeurd').getByRole('button', { name: /^(Bewaar|Opslaan|Noteer)/ }).first().click());
  klopt(b.actie === 'optie' && b.waarde === dagIso(30), `de optie schreef ${JSON.stringify(b)}`);
  await pilOp(detail, 'Optie');

  t.stap = 'agenda';
  await menu('Agenda').click();
  await lijst.getByRole('heading', { name: 'Agenda' }).waitFor();
  for (const n of ['Strandtent Geboekt', 'Podium Optie', 'Bistro Wacht', 'Meedoen aan een proefpodium?']) klopt(await kaartje(page, n).count() === 1, `${n} staat niet in de agenda`);
  await foto('agenda');
  await kaartje(page, 'Podium Optie').click();
  await pilOp(detail, 'Optie');
  await kaartje(page, 'Meedoen aan een proefpodium?').click();
  await detail.getByRole('button', { name: 'Ja, doe maar' }).waitFor();

  t.stap = 'praat met Groovy';
  await menu('Praat met Groovy').click();
  await page.getByText('Een proefupdate').waitFor();
  await page.getByRole('link', { name: 'Over Hotel Vraagteken ›' }).waitFor();
  await foto('praat');
  await page.getByPlaceholder('Bericht aan Groovy').fill('Hoi Groovy');
  const [p] = await schrijft(() => page.locator('.kanaal').getByRole('button', { name: 'Stuur', exact: true }).click());
  klopt(p.soort === 'bericht' && p.kanaal === 'vragen' && p.tekst === 'Hoi Groovy', `het bericht schreef ${JSON.stringify(p)}`);
  t.stap = 'oude links';
  await naar('#/t/groovy/k/te-versturen');
  await page.locator('.concept').first().waitFor();
  await naar('#/t/groovy/achter/stand');
  await page.getByText('Proefstand.').waitFor();
  await naar('#/t/groovy/tab/kaart/boek');
  await page.getByRole('link', { name: /Open het dossier/ }).click();
  await detail.getByRole('heading', { name: 'Strandtent Geboekt' }).waitFor();
  t.stap = 'een ander team';
  await naar('#/t/coda');
  await page.getByPlaceholder('Bericht aan Coda in #updates').waitFor();
  klopt(await page.locator('.kantoor').count() === 0, 'een ander team kreeg ook het kantoor');
});

const smal = (naam, width, height, opties = {}) => deel(naam, repo(), { viewport: { width, height }, hasTouch: true, ...opties }, async ({ page, t, klopt, foto, naar, detail, lijst }) => {
  t.stap = 'vandaag';
  await naar('#/t/groovy');
  await lijst.getByRole('heading', { name: 'Vandaag' }).waitFor();
  const telefoon = width < 761;
  klopt(await detail.isVisible() === !telefoon, telefoon ? 'het dossier staat al open' : 'het dossier staat er niet naast');
  await foto(`${naam}-vandaag`);
  await kaartje(page, 'Hotel Vraagteken').click();
  await detail.getByRole('link', { name: 'Open in Gmail' }).waitFor();
  await foto(`${naam}-dossier`);
  if (telefoon) {
    klopt(!await lijst.isVisible(), 'de lijst staat nog in beeld');
    await detail.getByRole('link', { name: '‹ Vandaag' }).click();
    await lijst.waitFor();
    const laag = await page.locator('.kt-menu a, .kt-stap button, .kt-lijst .knop').evaluateAll((l) => l.filter((e) => e.offsetHeight && e.offsetHeight < 32).map((e) => e.textContent));
    klopt(!laag.length, `te kleine knoppen: ${laag.join(', ')}`);
  }
  for (const s of ['pijplijn', 'agenda', 'praat', 'kaart']) { t.stap = s; await naar(`#/t/groovy/tab/${s}`); await page.locator(`.kantoor.s-${s}`).waitFor(); await page.waitForTimeout(300); await foto(`${naam}-${s}`); }
});

const leeg = () => deel('Leeg', repo(false), {}, async ({ page, t, klopt, foto, naar, lijst }) => {
  t.stap = 'niets te doen';
  await naar('#/t/groovy');
  await lijst.getByText('Niets te doen. Alles loopt.').waitFor();
  klopt(await page.locator('.kt-menu .kt-n').count() === 0, 'er staat een teller bij nul dingen');
  await foto('leeg');
  await naar('#/t/groovy/tab/pijplijn');
  await lijst.getByText('Nog niemand benaderd.').waitFor();
  await naar('#/t/groovy/tab/agenda');
  await lijst.getByText('Nog geen optredens of opties.', { exact: false }).waitFor();
});

try {
  await Promise.all([vandaag(), rest(), smal('Telefoon', 412, 915, { isMobile: true }), smal('Tablet', 1000, 900), leeg()]);
} finally { await browser.close(); stop(); }
if (fouten.length) {
  console.error('Kantoortest mislukt:');
  for (const f of fouten) console.error(`- ${f}`);
  process.exit(1);
}
console.log('Kantoortest geslaagd: Vandaag, het dossier met elke knop, de stapel mails, een besluit, een optreden, de pijplijn, de agenda, Praat met Groovy, telefoon en tablet, en een lege start.');
