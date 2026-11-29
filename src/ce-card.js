// <ce-card icon="🧗" heading="El arnés, primero" href="/blog/..." more="Leer más">
//     Texto de la tarjeta (HTML libre).
// </ce-card>
//
// Atributos (todos opcionales):
//   icon       emoji o texto corto encima del título
//   heading    título
//   href       si está, aparece el enlace "Leer más →" al pie
//   more       texto del enlace (Leer más)
//   featured   tarjeta destacada (borde y fondo con el color de acento)
//
// Partes para estilar desde fuera: ::part(card) ::part(icon) ::part(heading) ::part(more)
import { CeElement, define, sheet, template, stamp } from './core/dom.js';

const tpl = template(`
    <article class="card" part="card">
        <span class="icon" part="icon"></span>
        <h3 part="heading"></h3>
        <div class="body"><slot></slot></div>
        <a class="more" part="more"></a>
    </article>
`);

export class CeCard extends CeElement {
    static observedAttributes = ['icon', 'heading', 'href', 'more'];

    static styles = sheet(`
        :host { display: block; height: 100%; }
        .card {
            height: 100%; display: flex; flex-direction: column; gap: 8px;
            background: var(--ce-surface); border: 1px solid var(--ce-border);
            border-radius: var(--ce-radius); padding: 22px;
            transition: transform .2s ease, border-color .2s ease;
        }
        .card:hover { transform: translateY(-3px); border-color: var(--ce-accent); }
        :host([featured]) .card {
            border-color: var(--ce-accent);
            background: radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, var(--ce-accent) 16%, transparent), transparent 60%), var(--ce-surface);
        }
        .icon { font-size: 28px; line-height: 1; }
        .icon:empty, h3:empty { display: none; }
        h3 { font-size: 18px; }
        .more { margin-top: auto; padding-top: 6px; font-weight: 600; }
        .more:not([href]) { display: none; }
    `);

    connectedCallback() {
        if (!this.ready) { this.shadowRoot.append(stamp(tpl)); this.ready = true; }
        this.paint();
    }

    attributeChangedCallback() { if (this.ready) this.paint(); }

    paint() {
        const $ = (s) => this.shadowRoot.querySelector(s);
        $('.icon').textContent = this.getAttribute('icon') || '';
        $('h3').textContent = this.getAttribute('heading') || '';
        const more = $('.more');
        const href = this.getAttribute('href');
        if (href) more.href = href; else more.removeAttribute('href');
        more.textContent = `${this.getAttribute('more') || 'Leer más'} →`;
    }
}

define('ce-card', CeCard);
export default CeCard;
