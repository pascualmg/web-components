// <pm-latest-posts limit="3" author="pascual"></pm-latest-posts>
// Los últimos posts de un blog Cohete, como tarjetas. Sirve para cualquier web: el endpoint
// responde con CORS abierto.
//
// Atributos:
//   src        API del blog (https://pascualmg.dev/post). Debe aceptar ?limit= y ?author=
//              y devolver [{ headline, author, datePublished, url, comments? }]
//              (si trae `comments`, se muestra: sirve para la vista "lo más comentado")
//   limit      cuántos (3)
//   author     solo los de este autor (todos)
//   heading    título encima (sin título si no está)
//   locale     idioma de la fecha (es-ES)
//
// También acepta los datos por propiedad: el.data = [{ headline, author, datePublished, url }]
// Partes: ::part(heading) ::part(list) ::part(item)
import { PmElement, define, sheet, esc } from './core/dom.js';

const API = 'https://pascualmg.dev/post';

export class PmLatestPosts extends PmElement {
    static observedAttributes = ['src', 'limit', 'author', 'heading', 'locale'];

    static styles = sheet(`
        h2 { font-size: 20px; margin-bottom: 14px; }
        ol { list-style: none; display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
        a.item {
            display: flex; flex-direction: column; gap: 6px; height: 100%;
            padding: 16px 18px; border-radius: var(--pm-radius);
            background: var(--pm-surface); border: 1px solid var(--pm-border);
            color: var(--pm-text); transition: transform .2s ease, border-color .2s ease;
        }
        a.item:hover { text-decoration: none; transform: translateY(-3px); border-color: var(--pm-accent); }
        .title { color: var(--pm-strong); font-weight: 700; line-height: 1.3; }
        .meta { font: 12px var(--pm-mono); color: var(--pm-muted); margin-top: auto; }
        .more { color: var(--pm-accent); font-weight: 600; font-size: 14px; }
        .status { color: var(--pm-muted); }
    `);

    connectedCallback() { this.load(); }

    attributeChangedCallback() { if (this.isConnected && !this._data) this.load(); else if (this._data) this.paint(this._data); }

    set data(arr) { this._data = Array.isArray(arr) ? arr : []; this.paint(this._data); }
    get data() { return this._data; }

    async load() {
        if (this._data) return this.paint(this._data);
        const url = new URL(this.getAttribute('src') || API, location.href);
        url.searchParams.set('limit', this.getAttribute('limit') || '3');
        const author = this.getAttribute('author');
        if (author) url.searchParams.set('author', author); else url.searchParams.delete('author');
        const ticket = (this.ticket = (this.ticket || 0) + 1);
        this.shadowRoot.innerHTML = `<p class="status">Cargando…</p>`;
        try {
            const r = await fetch(url);
            if (!r.ok) throw new Error(r.status);
            const posts = await r.json();
            if (ticket === this.ticket) this.paint(posts);
        } catch {
            if (ticket === this.ticket) this.shadowRoot.innerHTML = `<p class="status">No he podido cargar los posts.</p>`;
        }
    }

    paint(posts) {
        const limit = Number(this.getAttribute('limit')) || 3;
        const locale = this.getAttribute('locale') || 'es-ES';
        const fecha = (iso) => iso ? new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
        const heading = this.getAttribute('heading');
        this.shadowRoot.innerHTML = `
            ${heading ? `<h2 part="heading">${esc(heading)}</h2>` : ''}
            <ol part="list">${posts.slice(0, limit).map(p => `
                <li><a class="item" part="item" href="${esc(p.url)}">
                    <span class="title">${esc(p.headline)}</span>
                    <span class="meta">${esc(p.author)} · ${esc(fecha(p.datePublished))}${Number.isFinite(p.comments) ? ` · 💬 ${p.comments}` : ''}</span>
                    <span class="more">Leer →</span>
                </a></li>`).join('')}
            </ol>`;
    }
}

define('pm-latest-posts', PmLatestPosts);
export default PmLatestPosts;
