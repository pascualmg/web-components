// <pm-hex>: átomo. El hexágono que dice en qué estado está algo, el mismo del árbol y de la línea de tiempo.
//
//   <pm-hex estado="hecho">comprar el billete</pm-hex>
//
// Atributos: estado = 'pendiente' (si no se dice) | 'en marcha' | 'en espera' | 'te toca' | 'hecho' (valen R, S, T y ok)
//            mudo (es adorno: el estado ya lo dice el texto de al lado y el lector de pantalla se lo salta).
// Partes: ::part(marca). Tokens: --pm-muted, --pm-accent, --pm-good, --pm-bar, --pm-surface.
import { define, sheet } from './core/dom.js';

export const ESTADOS = ['pendiente', 'en marcha', 'en espera', 'te toca', 'hecho'];
const CORTO = { R: 'en marcha', S: 'en espera', T: 'te toca', ok: 'hecho' };
export const estadoDe = (valor) => { const e = CORTO[valor] || valor; return ESTADOS.includes(e) ? e : 'pendiente'; };

const styles = sheet(`
:host { display: inline-flex; align-items: center; gap: 7px; vertical-align: middle; }
:host([hidden]) { display: none; }
i { flex: none; display: grid; place-items: center; width: 16px; height: 18px; background: var(--pm-muted, #666); clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); }
i::after { content: ''; width: 11px; height: 13px; background: var(--pm-surface, #fff); clip-path: inherit; }
.en-marcha { background: var(--pm-accent, #2f6fab); }
.en-marcha::after { width: 8px; height: 9px; }
.en-espera::after { width: 8px; height: 2px; clip-path: none; }
.te-toca { background: var(--pm-bar, #d0214f); }
.te-toca::after { content: '?'; width: auto; height: auto; background: none; clip-path: none; color: var(--pm-surface, #fff); font: 700 11px/1 system-ui, sans-serif; }
.hecho { background: var(--pm-good, #2d7d45); }
.hecho::after { width: 8px; height: 7px; clip-path: polygon(0 50%, 18% 32%, 40% 60%, 82% 0, 100% 18%, 40% 100%); }
`);

export class PmHex extends HTMLElement {
    static observedAttributes = ['estado', 'mudo'];

    constructor() {
        super();
        const raiz = this.attachShadow({ mode: 'open' });
        raiz.adoptedStyleSheets = [styles];
        this.marca = document.createElement('i');
        this.marca.part = 'marca';
        raiz.append(this.marca, document.createElement('slot'));
    }

    connectedCallback() { this.pinta(); }
    attributeChangedCallback() { this.pinta(); }

    pinta() {
        const estado = estadoDe(this.getAttribute('estado'));
        const mudo = this.hasAttribute('mudo');
        this.marca.className = estado.replace(' ', '-');
        for (const [a, v] of [['role', mudo ? null : 'img'], ['aria-label', mudo ? null : estado], ['aria-hidden', mudo ? 'true' : null]]) {
            if (v === null) this.marca.removeAttribute(a); else this.marca.setAttribute(a, v);
        }
    }
}
define('pm-hex', PmHex);
