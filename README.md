# Superblaze werkplek

De werkplek van Tom voor de teams van Superblaze. Een web-app zonder server: hij praat in de browser rechtstreeks met de GitHub-API en leest de privérepo `Superblaze`.

In deze repo staat alleen code. Geen gegevens, geen sleutels.

## Zo werkt het

- Tom logt in met een fine-grained token van GitHub die alleen bij `Superblaze` kan, met lees- en schrijfrecht op de inhoud. De sleutel staat alleen in de browser van Tom.
- De app haalt de lijst met bestanden op in één verzoek en daarna alleen bestanden die nieuw of veranderd zijn. Wat al eens is opgehaald, onthoudt de browser.
- Tom schrijft alleen in `teams/<naam>/postvak/` en, om een team te pauzeren, in `bedrijf.json`. De teams schrijven nooit in die bestanden.
- De app verstuurt nooit iets. Hij opent je mail of kopieert een tekst.
- Tekst van de teams wordt opgeschoond voordat hij op het scherm komt, omdat die deels van het web komt.
- Staat de snelle lijn aan (`via_github` in `bedrijf.json`), dan ziet Tom na het versturen "<team> leest het". De app ververst dan elke 15 seconden tot het team het bericht verwerkt heeft, hooguit een kwartier (bij de bouwer 35 minuten). Het antwoord zelf komt van een GitHub Action in de datarepo.

## Bestanden

| Pad | Wat |
| --- | --- |
| `index.html` | De pagina, met een strenge Content-Security-Policy |
| `app.css` | De stijl (G3.1: rustig wit glas) |
| `js/app.js` | Opstarten, routes en schrijven naar GitHub |
| `js/github.js` | De koppeling met de GitHub-API |
| `js/model.js` | De repo inlezen en de afgeleide gegevens |
| `js/home.js`, `js/werkplek.js`, `js/concepten.js`, `js/tabs.js`, `js/instellingen.js` | De schermen |
| `js/kaart.js`, `js/kaart-data.js`, `js/kaart-laag.js` | De kaart van Groovy |
| `js/kantoor.js`, `js/dossier.js`, `js/vandaag-data.js` | Groovy als boekingskantoor: het menu en de schermen, alles over één plek, en het rekenwerk. Staat aan met `"indeling": "boekingskantoor"` in `bedrijf.json` |
| `js/scout.js`, `js/scout-data.js` | Het scoutrapport van Groovy. Foto's laden als link van de site van de plek, zonder referrer |
| `js/dashboard.js` | Het dashboard Cijfers van Iris en de zeven blokken die ook bevroren in haar weekrapport staan, uit `cijfers-reeks.json`. Eigen SVG-grafieken |
| `js/plek-stand.js` | Hoe een plek ervoor staat: de lijst en het verloop, met de klikken van Tom die nog verwerkt moeten worden er meteen in |
| `js/plek-taak.js` | Het takenpaneel bij een concept, op de kaart en in het scoutrapport |
| `vendor/` | Preact, htm, marked en DOMPurify, als losse bestanden |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installeren op het startscherm |
| `test/rook.mjs` | Rooktest: opent de app in Chrome met een nep-repo en loopt de schermen langs. Draait `test/kaart.mjs` en `test/kantoor.mjs` mee |
| `test/kaart.mjs` | Test van de kaart van Groovy: leeg, negen en 300 plekken, elke knop, computer, tablet en telefoon |
| `test/kantoor.mjs` | Test van Groovy als boekingskantoor: Vandaag, het dossier met elke knop, pijplijn, agenda, Praat met Groovy, computer, tablet en telefoon |
| `test/nep.mjs` | Wat de tests delen: Chrome, een server voor de app en de nep-GitHub |

Er is geen bouwstap. Wat in deze repo staat, is wat GitHub Pages toont.

## Testen

Draai de rooktest voor elke push:

```
npm install --prefix /tmp/pw playwright-core
PW_DIR=/tmp/pw node test/rook.mjs
```

Hij gebruikt de Chrome die op de computer staat (of `CHROME=<pad>`) en praat niet met GitHub. Met `SCHERMEN=<map>` bewaart hij van elk scherm een afdruk.

## Licenties van de bibliotheken

Preact (MIT), htm (Apache 2.0), marked (MIT), DOMPurify (Apache 2.0 of MPL 2.0).
