# Superblaze werkplek

De werkplek van Tom voor de teams van Superblaze. Een web-app zonder server: hij praat in de browser rechtstreeks met de GitHub-API en leest de privérepo `superblaze`.

In deze repo staat alleen code. Geen gegevens, geen sleutels.

## Zo werkt het

- Tom logt in met een fine-grained token van GitHub die alleen bij `superblaze` kan, met lees- en schrijfrecht op de inhoud. De sleutel staat alleen in de browser van Tom.
- De app haalt de lijst met bestanden op in één verzoek en daarna alleen bestanden die nieuw of veranderd zijn. Wat al eens is opgehaald, onthoudt de browser.
- Tom schrijft alleen in `teams/<naam>/postvak/` en, om een team te pauzeren, in `bedrijf.json`. De teams schrijven nooit in die bestanden.
- De app verstuurt nooit iets. Hij opent je mail of kopieert een tekst.
- Tekst van de teams wordt opgeschoond voordat hij op het scherm komt, omdat die deels van het web komt.

## Bestanden

| Pad | Wat |
| --- | --- |
| `index.html` | De pagina, met een strenge Content-Security-Policy |
| `app.css` | De stijl (G3.1: rustig wit glas) |
| `js/app.js` | Opstarten, routes en schrijven naar GitHub |
| `js/github.js` | De koppeling met de GitHub-API |
| `js/model.js` | De repo inlezen en de afgeleide gegevens |
| `js/home.js`, `js/werkplek.js`, `js/concepten.js`, `js/tabs.js`, `js/instellingen.js` | De schermen |
| `vendor/` | Preact, htm, marked en DOMPurify, als losse bestanden |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installeren op het startscherm |

Er is geen bouwstap. Wat in deze repo staat, is wat GitHub Pages toont.

## Licenties van de bibliotheken

Preact (MIT), htm (Apache 2.0), marked (MIT), DOMPurify (Apache 2.0 of MPL 2.0).
