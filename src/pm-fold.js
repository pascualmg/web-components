// <pm-fold>: molécula. «Plegar todo» y «Desplegar todo» para un árbol, una línea de tiempo o un plan.
//
//   <pm-fold de="obra"></pm-fold>  <pm-tree id="obra">…</pm-tree>
//   <pm-fold><pm-tree>…</pm-tree></pm-fold>
//
// Vale cualquier elemento con .pliegaTodo(rama?) y .despliegaTodo(rama?): <pm-tree>, <pm-timeline> plegable y <pm-plan>.
// Atributos: de (id del que manda; sin él, el que lleva dentro) · rama (id: solo esa rama).
// Propiedad: .objetivo (el elemento, si se quiere dar desde código).
// Eventos: ninguno propio; el objetivo lanza su 'pliega'.
// Partes: ::part(botones), ::part(plegar), ::part(desplegar). Tokens: --pm-border, --pm-strong, --pm-accent, --pm-font.
import { define, sheet, objetivo } from './core/dom.js';
import './pm-tree.js';

const styles = sheet(`
:host { display: block; font: 400 14px/1.4 var(--pm-font, system-ui, sans-serif); }
:host([hidden]) { display: none; }
div { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; margin-bottom: 8px; }
button { font: inherit; min-height: 44px; padding: 0 14px; cursor: pointer; color: var(--pm-strong, #111); background: none; border: 1px solid var(--pm-border, #ccc); border-radius: 8px; }
button:hover { border-color: var(--pm-accent, #2f6fab); }
button:focus-visible { outline: 2px solid var(--pm-accent, #2f6fab); outline-offset: 2px; }
button:disabled { opacity: .4; cursor: default; }
`);

export class PmFold extends HTMLElement {
    static observedAttributes = ['de'];

    constructor() {
        super();
        const raiz = this.attachShadow({ mode: 'open' });
        raiz.adoptedStyleSheets = [styles];
        const caja = document.createElement('div');
        caja.part = 'botones';
        caja.setAttribute('role', 'group');
        caja.setAttribute('aria-label', 'Plegado');
        this.botones = [['plegar', 'Plegar todo', 'pliegaTodo'], ['desplegar', 'Desplegar todo', 'despliegaTodo']].map(([parte, texto, metodo]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.part = parte;
            b.textContent = texto;
            b.disabled = true;
            b.onclick = () => this.destino?.[metodo]?.(this.getAttribute('rama') ?? undefined);
            return b;
        });
        caja.append(...this.botones);
        raiz.append(caja, document.createElement('slot'));
    }

    connectedCallback() { if (!this.aMano) this.busca(); }
    attributeChangedCallback() { if (this.isConnected) this.busca(); }

    get objetivo() { return this.destino ?? null; }
    set objetivo(t) { this.aMano = !!t; this.pon(t); }

    pon(t) { this.destino = t; this.botones.forEach((b) => { b.disabled = !t; }); }

    async busca() { const t = await objetivo(this); if (!this.aMano) this.pon(t); }
}
define('pm-fold', PmFold);
