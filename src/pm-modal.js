// <pm-modal button-text="Ver más">
//     <div>Contenido del modal (HTML libre)</div>
// </pm-modal>
//
// Botón que abre un <dialog> nativo: foco atrapado, Esc para cerrar y fondo bloqueado
// los pone el navegador, sin una línea nuestra. Clic fuera también cierra.
//
// Atributos:  button-text (Abrir) · open (abierto al cargar)
// Métodos:    show() · close()
// Partes:     ::part(button) ::part(dialog) ::part(close)
import { PmElement, define, sheet, template, stamp } from './core/dom.js';

const tpl = template(`
    <button class="btn primary" part="button" type="button"></button>
    <dialog part="dialog">
        <button class="close" part="close" type="button" aria-label="Cerrar">×</button>
        <slot></slot>
    </dialog>
`);

export class PmModal extends PmElement {
    static observedAttributes = ['button-text'];

    static styles = sheet(`
        :host { display: inline-block; }
        dialog {
            margin: auto;   /* la hoja base pone margin:0 a todo; el <dialog> necesita auto para centrarse */
            width: min(760px, calc(100vw - 32px)); max-height: calc(100dvh - 48px);
            padding: 0; border: 1px solid var(--pm-border); border-radius: var(--pm-radius);
            background: var(--pm-bg); color: var(--pm-text);
        }
        dialog::backdrop { background: color-mix(in srgb, #000 70%, transparent); backdrop-filter: blur(6px); }
        .close {
            position: sticky; top: 12px; float: right; margin: 12px 12px 0 0;
            width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--pm-border);
            background: var(--pm-surface); color: var(--pm-strong); font-size: 20px; cursor: pointer;
        }
    `);

    connectedCallback() {
        if (this.dialog) return;
        this.shadowRoot.append(stamp(tpl));
        this.dialog = this.shadowRoot.querySelector('dialog');
        this.shadowRoot.querySelector('[part=button]').addEventListener('click', () => this.show());
        this.shadowRoot.querySelector('.close').addEventListener('click', () => this.close());
        this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.close(); });
        this.attributeChangedCallback();
        if (this.hasAttribute('open')) this.show();
    }

    attributeChangedCallback() {
        const b = this.shadowRoot.querySelector('[part=button]');
        if (b) b.textContent = this.getAttribute('button-text') || 'Abrir';
    }

    show() { this.dialog.showModal(); }
    close() { this.dialog.close(); }
}

define('pm-modal', PmModal);
export default PmModal;
