// Praat met de GitHub-API, rechtstreeks vanuit de browser.
// Alleen de sleutel van Tom geeft toegang. Die staat alleen in deze browser.

import { b64ToText, textToB64 } from './util.js';

const API = 'https://api.github.com';

export class GitHubFout extends Error {
  constructor(boodschap, status) {
    super(boodschap);
    this.status = status;
  }
}

export class GitHub {
  constructor({ token, owner, repo, branch }) {
    this.token = token;
    this.owner = owner;
    this.repo = repo;
    this.branch = branch || 'main';
  }

  get base() {
    return `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}`;
  }

  async req(pad, opties = {}) {
    let res;
    try {
      res = await fetch(API + pad, {
        cache: 'no-store',
        ...opties,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(opties.body ? { 'Content-Type': 'application/json' } : {}),
          ...(opties.headers || {}),
        },
      });
    } catch (e) {
      throw new GitHubFout('Geen verbinding met GitHub. Controleer je internet.', 0);
    }
    if (res.ok) return res.status === 204 ? null : res.json();
    let detail = '';
    try { detail = (await res.json()).message || ''; } catch (e) { /* geen json */ }
    if (res.status === 401) throw new GitHubFout('GitHub kent deze sleutel niet. Hij is verlopen of verkeerd overgenomen.', 401);
    if (res.status === 403 && /rate limit/i.test(detail)) throw new GitHubFout('Even te veel verzoeken aan GitHub. Probeer het over een paar minuten opnieuw.', 403);
    if (res.status === 403) throw new GitHubFout('Deze sleutel mag dit niet. Geef hem lees- en schrijfrecht op de inhoud van de repo.', 403);
    if (res.status === 404) throw new GitHubFout('GitHub vindt de repo of het bestand niet. Klopt de naam, en kan de sleutel bij deze repo?', 404);
    if (res.status === 409) throw new GitHubFout('De repo is nog leeg.', 409);
    throw new GitHubFout(`GitHub gaf een fout (${res.status}). ${detail}`.trim(), res.status);
  }

  async repoInfo() {
    return this.req(this.base);
  }

  // Alle bestanden in de repo, in één verzoek.
  async tree() {
    const r = await this.req(`${this.base}/git/trees/${encodeURIComponent(this.branch)}?recursive=1`);
    return (r.tree || []).filter((t) => t.type === 'blob');
  }

  async blobText(sha) {
    const r = await this.req(`${this.base}/git/blobs/${sha}`);
    return b64ToText(r.content || '');
  }

  // Leest één bestand met zijn sha, nodig om het daarna te overschrijven.
  async bestand(pad) {
    const r = await this.req(`${this.base}/contents/${encodePad(pad)}?ref=${encodeURIComponent(this.branch)}`);
    return { sha: r.sha, tekst: b64ToText(r.content || '') };
  }

  // Schrijft één bestand. Zonder sha maakt het een nieuw bestand.
  async schrijf(pad, tekst, boodschap, sha) {
    return this.schrijfB64(pad, textToB64(tekst), boodschap, sha);
  }

  // Schrijft een bestand waarvan de inhoud al base64 is, zoals een bijlage.
  async schrijfB64(pad, b64, boodschap, sha) {
    const body = { message: boodschap, content: b64, branch: this.branch };
    if (sha) body.sha = sha;
    return this.req(`${this.base}/contents/${encodePad(pad)}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  bekijkUrl(pad) {
    return `https://github.com/${this.owner}/${this.repo}/blob/${this.branch}/${encodePad(pad)}`;
  }
}

function encodePad(pad) {
  return pad.split('/').map(encodeURIComponent).join('/');
}
