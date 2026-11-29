// <pm-share url="https://..." text="Título del post"></pm-share>
// Botones para compartir: LinkedIn, X, WhatsApp, correo y copiar enlace. En móviles con
// Web Share API añade "Compartir…" (la hoja nativa del sistema).
// Solo enlaces de "intención" (sin scripts ni rastreadores de terceros).
//
// Atributos:  url (por defecto, la página actual) · text (por defecto, el título del documento)
//             heading (texto encima; heading="" lo quita)
// Partes:     ::part(button) ::part(heading)
import { PmElement, define, sheet, esc } from './core/dom.js';

const enc = encodeURIComponent;

export class PmShare extends PmElement {
    static observedAttributes = ['url', 'text', 'heading'];

    static styles = sheet(`
        :host { display: block; }
        p { font-weight: 600; color: var(--pm-strong); margin-bottom: 10px; }
        .row { display: flex; flex-wrap: wrap; gap: 8px; }
        a, button {
            display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 999px;
            font: 600 14px var(--pm-font); cursor: pointer; text-decoration: none;
            border: 1px solid var(--pm-border); background: var(--pm-surface); color: var(--pm-text);
            transition: border-color .15s, transform .15s;
        }
        a:hover, button:hover { border-color: var(--pm-accent); color: var(--pm-strong); transform: translateY(-1px); text-decoration: none; }
        a:focus-visible, button:focus-visible { outline: 2px solid var(--pm-accent); outline-offset: 2px; }
        .ok { border-color: var(--pm-accent-2); color: var(--pm-accent-2); }
    `);

    connectedCallback() { this.render(); }
    attributeChangedCallback() { if (this.isConnected) this.render(); }

    render() {
        const url = this.getAttribute('url') || location.href;
        const text = this.getAttribute('text') || document.title;
        const heading = this.hasAttribute('heading') ? this.getAttribute('heading') : 'Comparte este post';
        const links = [
            ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`],
            ['X', `https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(text)}`],
            ['WhatsApp', `https://wa.me/?text=${enc(text + ' ' + url)}`],
            ['Correo', `mailto:?subject=${enc(text)}&body=${enc(url)}`],
        ];
        this.shadowRoot.innerHTML = `
            ${heading ? `<p part="heading">${esc(heading)}</p>` : ''}
            <div class="row">
                ${navigator.share ? '<button type="button" class="native" part="button">📤 Compartir…</button>' : ''}
                ${links.map(([n, h]) => `<a part="button" href="${esc(h)}" target="_blank" rel="noopener">${n}</a>`).join('')}
                <button type="button" class="copy" part="button">🔗 Copiar enlace</button>
            </div>`;
        this.shadowRoot.querySelector('.native')?.addEventListener('click', () => navigator.share({ url, title: text }).catch(() => {}));
        const copy = this.shadowRoot.querySelector('.copy');
        copy.addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(url); copy.textContent = '✅ Copiado'; copy.classList.add('ok'); }
            catch { copy.textContent = url; }
            setTimeout(() => { copy.textContent = '🔗 Copiar enlace'; copy.classList.remove('ok'); }, 1800);
        });
    }
}

define('pm-share', PmShare);
export default PmShare;
