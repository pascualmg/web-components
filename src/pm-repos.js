// <pm-repos user="pascualmg" limit="6"></pm-repos>
// Los repos públicos de un usuario de GitHub, en tarjetas: nombre, qué hace, lenguaje,
// estrellas y última actividad. Tira de la API pública de GitHub (sin token).
//
// Atributos:
//   user      usuario u organización de GitHub (obligatorio)
//   limit     cuántos mostrar (6)
//   only      lista separada por comas: SOLO estos repos y en ese orden (curado a mano)
//   exclude   lista separada por comas de repos a ocultar
//   forks     si está, incluye forks (por defecto se ocultan)
//   heading   título encima
//
// La API pública permite 60 peticiones/hora por IP: la respuesta se guarda en sessionStorage
// durante la visita. Si falla, no rompe la página: muestra un enlace al perfil.
// Partes: ::part(heading) ::part(grid) ::part(card)
import { PmElement, define, sheet, esc } from './core/dom.js';

const LANG_COLORS = { PHP: '#4F5D95', JavaScript: '#f1e05a', TypeScript: '#3178c6', Nix: '#7e7eff', Haskell: '#5e5086', Shell: '#89e051', Python: '#3572A5', 'Emacs Lisp': '#c065db', HTML: '#e34c26', CSS: '#563d7c', Go: '#00ADD8', Rust: '#dea584' };
const list = (v) => (v || '').split(',').map(s => s.trim()).filter(Boolean);

export class PmRepos extends PmElement {
    static observedAttributes = ['user', 'limit', 'only', 'exclude', 'forks', 'heading'];

    static styles = sheet(`
        h2 { font-size: 20px; margin-bottom: 14px; }
        .grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); }
        a.card {
            display: flex; flex-direction: column; gap: 8px; height: 100%;
            padding: 16px 18px; border-radius: var(--pm-radius);
            background: var(--pm-surface); border: 1px solid var(--pm-border); color: var(--pm-text);
            transition: transform .2s ease, border-color .2s ease;
        }
        a.card:hover { text-decoration: none; transform: translateY(-3px); border-color: var(--pm-accent); }
        .name { font: 700 15px var(--pm-mono); color: var(--pm-strong); word-break: break-word; }
        .desc { font-size: 14px; line-height: 1.45; overflow-wrap: anywhere; }
        a.card { min-width: 0; }
        .meta { margin-top: auto; display: flex; flex-wrap: wrap; gap: 12px; font: 12px var(--pm-mono); color: var(--pm-muted); }
        .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 5px; vertical-align: -1px; }
        .status { color: var(--pm-muted); }
    `);

    connectedCallback() { this.load(); }
    attributeChangedCallback() { if (this.isConnected) this.load(); }

    async load() {
        const user = this.getAttribute('user');
        if (!user) return;
        const ticket = (this.ticket = (this.ticket || 0) + 1);
        const key = `pm-repos:${user}`;
        let repos = null;
        try { repos = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { /* sin storage */ }
        if (!repos) {
            this.shadowRoot.innerHTML = `<p class="status">Cargando repos…</p>`;
            try {
                const r = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed`);
                if (!r.ok) throw new Error(r.status);
                repos = (await r.json()).map(x => ({
                    name: x.name, description: x.description, url: x.html_url, language: x.language,
                    stars: x.stargazers_count, pushed: x.pushed_at, fork: x.fork, archived: x.archived,
                }));
                try { sessionStorage.setItem(key, JSON.stringify(repos)); } catch { /* lleno o bloqueado */ }
            } catch {
                if (ticket === this.ticket) this.shadowRoot.innerHTML = `<p class="status">No he podido cargar los repos. <a href="https://github.com/${esc(user)}">Míralos en GitHub →</a></p>`;
                return;
            }
        }
        if (ticket === this.ticket) this.paint(repos);
    }

    paint(all) {
        const only = list(this.getAttribute('only'));
        const exclude = new Set(list(this.getAttribute('exclude')));
        let repos = only.length
            ? only.map(n => all.find(r => r.name.toLowerCase() === n.toLowerCase())).filter(Boolean)
            : all.filter(r => (this.hasAttribute('forks') || !r.fork) && !r.archived && !exclude.has(r.name));
        repos = repos.slice(0, Number(this.getAttribute('limit')) || 6);
        const fecha = (iso) => new Date(iso).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
        const heading = this.getAttribute('heading');
        this.shadowRoot.innerHTML = `
            ${heading ? `<h2 part="heading">${esc(heading)}</h2>` : ''}
            <div class="grid" part="grid">${repos.map(r => `
                <a class="card" part="card" href="${esc(r.url)}" target="_blank" rel="noopener">
                    <span class="name">${esc(r.name)}</span>
                    <span class="desc">${esc(r.description || 'Sin descripción (de momento).')}</span>
                    <span class="meta">
                        ${r.language ? `<span><span class="dot" style="background:${LANG_COLORS[r.language] || 'var(--pm-accent)'}"></span>${esc(r.language)}</span>` : ''}
                        ${r.stars ? `<span>★ ${r.stars}</span>` : ''}
                        <span>${esc(fecha(r.pushed))}</span>
                    </span>
                </a>`).join('')}
            </div>`;
    }
}

define('pm-repos', PmRepos);
export default PmRepos;
