// <ce-modal button-text="Ver más">
//     <div>Contenido del modal (HTML libre)</div>
// </ce-modal>
//
// Botón que abre un <dialog> nativo: foco atrapado, Esc para cerrar y fondo bloqueado
// los pone el navegador, sin una línea nuestra. Clic fuera también cierra.
//
// Atributos:  button-text (Abrir) · open (abierto al cargar)
// Métodos:    show() · close()
// Partes:     ::part(button) ::part(dialog) ::part(close)
import { CeElement, define, sheet, template, stamp } from './core/dom.js';

const tpl = template(`
    <button class="btn primary" part="button" type="button"></button>
    <dialog part="dialog">
        <button class="close" part="close" type="button" aria-label="Cerrar">×</button>
        <slot></slot>
    </dialog>
`);

export class CeModal extends CeElement {
    static observedAttributes = ['button-text'];

    static styles = sheet(`
        :host { display: inline-block; }
        dialog {
            width: min(760px, calc(100vw - 32px)); max-height: calc(100dvh - 48px);
            padding: 0; border: 1px solid var(--ce-border); border-radius: var(--ce-radius);
            background: var(--ce-bg); color: var(--ce-text);
        }
        dialog::backdrop { background: color-mix(in srgb, #000 70%, transparent); backdrop-filter: blur(6px); }
        .close {
            position: sticky; top: 12px; float: right; margin: 12px 12px 0 0;
            width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--ce-border);
            background: var(--ce-surface); color: var(--ce-strong); font-size: 20px; cursor: pointer;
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

define('ce-modal', CeModal);
export default CeModal;
