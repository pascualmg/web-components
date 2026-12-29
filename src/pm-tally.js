// <pm-tally>: molécula. El recuento de un árbol: cuánto va hecho y cuántas tareas hay en cada estado.
//
//   <pm-tally de="obra"></pm-tally>  <pm-tree id="obra">…</pm-tree>
//   <pm-tally><pm-tree>…</pm-tree></pm-tally>
//
// Cuenta las hojas (como el «3 de 7» del árbol), y en «te toca», además, las ramas con pregunta. Sigue los cambios en vivo.
// Tocar un estado lleva a la siguiente tarea que está así.
// Atributos: de (id del árbol; sin él, el que lleva dentro). Propiedad: .nodos, si no hay árbol.
// Eventos: 'elige' { id, estado } al tocar un estado; con preventDefault() no llama a .muestra(id) del árbol.
// Partes: ::part(barra), ::part(total), ::part(estado). Tokens: los de <pm-hex>, --pm-border, --pm-strong, --pm-font.
import { define, sheet, objetivo } from './core/dom.js';
import { ESTADOS, estadoDe } from './pm-hex.js';
import './pm-tree.js';

const ORDEN = ['te toca', 'en marcha', 'en espera', 'pendiente', 'hecho'];
// cómo se dice cada estado cuando son varias
const VARIAS = { 'pendiente': 'pendientes', 'hecho': 'hechas' };
const styles = sheet(`
:host { display: block; container-type: inline-size; color: var(--pm-strong, #111); font: 400 14px/1.4 var(--pm-font, system-ui, sans-serif); }
:host([hidden]) { display: none; }
.cuenta { margin-bottom: 8px; }
p { margin: 0 0 4px; font-weight: 600; }
.barra { height: 8px; border-radius: 99px; overflow: hidden; background: var(--pm-border, #ccc); }
.barra i { display: block; height: 100%; background: var(--pm-good, #2d7d45); transition: width .3s; }
ul { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 8px 0 0; padding: 0; }
button { display: flex; align-items: center; gap: 7px; min-height: 44px; padding: 0 10px; cursor: pointer; font: inherit; color: inherit; background: none; border: 1px solid var(--pm-border, #ccc); border-radius: 8px; }
button:hover { border-color: var(--pm-accent, #2f6fab); }
button:focus-visible { outline: 2px solid var(--pm-accent, #2f6fab); outline-offset: 2px; }
@container (max-width: 460px) { button { min-width: 44px; justify-content: center; } .nombre { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; } }
@media (prefers-reduced-motion: reduce) { .barra i { transition: none; } }
`);
const el = (t, props = {}, ...hijos) => { const n = Object.assign(document.createElement(t), props); n.append(...hijos); return n; };

export class PmTally extends HTMLElement {
    static observedAttributes = ['de'];

    constructor() {
        super();
        const raiz = this.attachShadow({ mode: 'open' });
        raiz.adoptedStyleSheets = [styles];
        this.total = el('p', { part: 'total' });
        this.lleno = el('i');
        this.barra = el('div', { className: 'barra', part: 'barra' }, this.lleno);
        this.barra.setAttribute('aria-hidden', 'true');
        this.estados = el('ul');
        this.caja = el('div', { className: 'cuenta', hidden: true }, this.total, this.barra, this.estados);
        raiz.append(this.caja, el('slot'));
        this.lista = [];
        this.turno = {};
    }

    connectedCallback() { this.busca(); }
    disconnectedCallback() { this.suelta(); }
    attributeChangedCallback() { if (this.isConnected) this.busca(); }

    get nodos() { return structuredClone(this.lista); }
    set nodos(ns) { this.lista = Array.isArray(ns) ? ns : []; this.pinta(); }

    suelta() { this.sus?.unsubscribe(); this.sus = null; this.destino = null; }

    async busca() {
        const vez = this.vez = (this.vez || 0) + 1;
        const t = await objetivo(this);
        if (vez !== this.vez || !this.isConnected) return;
        this.suelta();
        this.destino = t;
        this.sus = t?.nodos$?.subscribe((ns) => { this.lista = ns; this.pinta(); });
    }

    // por estado, los ids en el mismo orden en que se ven en el árbol
    reparte() {
        const hijos = new Map();
        const ids = new Set(this.lista.map((n) => String(n.id)));
        this.lista.forEach((n) => {
            const p = n.padre != null && ids.has(String(n.padre)) ? String(n.padre) : '';
            if (!hijos.has(p)) hijos.set(p, []);
            hijos.get(p).push(n);
        });
        const por = Object.fromEntries(ESTADOS.map((e) => [e, []]));
        const hojas = [];
        const baja = (p) => (hijos.get(p) || []).map((n, i) => [n, n.orden ?? i]).sort((a, b) => a[1] - b[1]).forEach(([n]) => {
            const id = String(n.id), estado = estadoDe(n.estado);
            if (!hijos.has(id)) { if (n.seccion && estado === 'pendiente') return; hojas.push(estado); por[estado].push(id); return; }
            if (estado === 'te toca' && n.pregunta) por[estado].push(id);
            baja(id);
        });
        baja('');
        return { por, hojas };
    }

    pinta() {
        const { por, hojas } = this.reparte();
        const hechas = hojas.filter((e) => e === 'hecho').length;
        this.caja.hidden = !hojas.length;
        this.total.textContent = `${hechas} de ${hojas.length} ${hojas.length === 1 ? 'hecha' : 'hechas'}`;
        this.lleno.style.width = `${hojas.length ? (100 * hechas) / hojas.length : 0}%`;
        const foco = this.shadowRoot.activeElement?.dataset.estado;
        this.estados.replaceChildren(...ORDEN.filter((e) => por[e].length).map((estado) => {
            const marca = el('pm-hex');
            marca.setAttribute('estado', estado);
            marca.setAttribute('mudo', '');
            const n = por[estado].length, dicho = n === 1 ? estado.replace('hecho', 'hecha') : VARIAS[estado] || estado;
            const b = el('button', { type: 'button', part: 'estado' }, marca, el('span', {}, `${n}`), el('span', { className: 'nombre' }, dicho));
            b.dataset.estado = estado;
            b.title = `${n} ${dicho}: ir a la siguiente`;
            b.setAttribute('aria-label', `${n} ${dicho}`);
            b.onclick = () => this.salta(estado, por[estado]);
            return el('li', {}, b);
        }));
        if (foco) this.estados.querySelector(`[data-estado="${foco}"]`)?.focus({ preventScroll: true });
    }

    salta(estado, ids) {
        const i = this.turno[estado] = ((this.turno[estado] ?? -1) + 1) % ids.length;
        const sigue = this.dispatchEvent(new CustomEvent('elige', { bubbles: true, composed: true, cancelable: true, detail: { id: ids[i], estado } }));
        if (sigue) this.destino?.muestra?.(ids[i]);
    }
}
define('pm-tally', PmTally);
