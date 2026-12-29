// <pm-list>: un plan visto como lista para tachar (la compra, la maleta). Es la vista="lista" de <pm-hilo>:
// no guarda nada ni sabe de memoria; todo lo hace con la API del plan.
//
//   <pm-hilo memoria="compra" vista="lista"></pm-hilo>
//
// Lo que tiene hijas es una sección; lo suelto va arriba. En la caja: «pan», «pan, leche» o «Frutería: peras».
// Apuntar algo que ya estaba lo vuelve a poner por coger. Lo tachado baja al final de su sección.
// Propiedad: .plan. Partes: ::part(alta), ::part(seccion), ::part(cosa). Tokens: los de <pm-tree>.
import { define, sheet } from './core/dom.js';
import { ficha, esSeccion } from './core/plan-org.js';

const styles = sheet(`
:host { display: block; color: var(--pm-text, #444); font: 400 17px/1.35 var(--pm-font, system-ui, sans-serif); }
:host([hidden]), [hidden] { display: none !important; }
* { box-sizing: border-box; }
ul { list-style: none; margin: 0; padding: 0; }
button, input, select { font: inherit; color: var(--pm-strong, #111); border-radius: 10px; }
button { cursor: pointer; background: none; border: 1px solid var(--pm-border, #ccc); min-height: 48px; padding: 0 14px; }
:focus-visible { outline: 3px solid var(--pm-accent, #2f6fab); outline-offset: 1px; }
form { position: sticky; top: 0; z-index: 2; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; padding: 8px 0; background: var(--pm-surface, #fff); }
input, select { min-width: 0; min-height: 48px; padding: 0 12px; background: var(--pm-surface, #fff); border: 2px solid var(--pm-border, #ccc); }
input { border-color: var(--pm-accent, #2f6fab); }
select { grid-column: 1 / -1; font-size: 15px; }
.mas { background: var(--pm-strong, #111); border-color: var(--pm-strong, #111); color: var(--pm-surface, #fff); font-weight: 700; }
.como, .vacia { margin: 0; font-size: 13px; color: var(--pm-muted, #666); }
.cuenta { display: flex; justify-content: space-between; gap: 12px; margin: 12px 0 6px; font-weight: 700; color: var(--pm-strong, #111); }
.barra { height: 8px; border-radius: 99px; overflow: hidden; background: var(--pm-border, #ccc); }
.barra i { display: block; height: 100%; background: var(--pm-good, #2d7d45); transition: width .3s; }
h3 { display: flex; justify-content: space-between; gap: 10px; margin: 20px 0 2px; padding-bottom: 4px; border-bottom: 2px solid var(--pm-border, #ccc); font-size: 12px; letter-spacing: .1em; text-transform: uppercase; color: var(--pm-muted, #666); }
li { display: flex; gap: 6px; border-bottom: 1px solid var(--pm-fill, rgba(127, 127, 127, .16)); }
.cosa { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; min-height: 56px; padding: 6px 2px; border: 0; text-align: left; overflow-wrap: anywhere; touch-action: manipulation; }
.cosa i { flex: none; width: 28px; height: 32px; display: grid; place-items: center; background: var(--pm-muted, #666); clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); }
.cosa i::after { content: ''; width: 22px; height: 25px; background: var(--pm-surface, #fff); clip-path: inherit; }
[aria-checked=true] { color: var(--pm-muted, #666); text-decoration: line-through; }
[aria-checked=true] i { background: var(--pm-good, #2d7d45); }
[aria-checked=true] i::after { width: 14px; height: 11px; background: var(--pm-surface, #fff); clip-path: polygon(0 50%, 18% 32%, 40% 60%, 82% 0, 100% 18%, 40% 100%); }
small { display: block; font-size: 13px; color: var(--pm-muted, #666); }
.quita { align-self: center; flex: none; width: 48px; padding: 0; font-size: 22px; }
.deshacer { position: sticky; bottom: 8px; z-index: 3; display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 12px; padding: 6px 6px 6px 14px; background: var(--pm-surface, #fff); border: 2px solid var(--pm-accent, #2f6fab); border-radius: 12px; color: var(--pm-strong, #111); }
.pie { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.pie button { font-size: 15px; }
button[aria-pressed=true] { background: var(--pm-strong, #111); color: var(--pm-surface, #fff); }
button:disabled { opacity: .4; cursor: default; }
@media (prefers-reduced-motion: reduce) { .barra i { transition: none; } }
`);
const el = (t, props = {}, ...hijos) => { const n = Object.assign(document.createElement(t), props); n.append(...hijos); return n; };
const atr = (n, atributos) => { for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v); return n; };
const YO = { por: 'persona' };

export class PmList extends HTMLElement {
    constructor() {
        super();
        const raiz = this.attachShadow({ mode: 'open' });
        raiz.adoptedStyleSheets = [styles];
        this.caja = atr(el('input', { autocomplete: 'off', placeholder: 'Apuntar…', disabled: true }), { 'aria-label': 'Apuntar algo', enterkeyhint: 'done' });
        this.donde = atr(el('select'), { 'aria-label': 'En qué sección' });
        const alta = atr(el('form', {}, this.caja, el('button', { className: 'mas', textContent: 'Añadir' }), this.donde), { part: 'alta' });
        alta.onsubmit = (e) => { e.preventDefault(); this.apunta(this.caja.value); };
        this.total = el('span');
        this.lleno = el('i');
        this.cuerpo = el('div');
        this.aviso = atr(el('span'), { role: 'status' });
        this.vuelta = el('button', { type: 'button', textContent: 'Deshacer', onclick: () => this.deshaz() });
        this.tostada = el('div', { className: 'deshacer', hidden: true }, this.aviso, this.vuelta);
        this.otraVez = el('button', { type: 'button', textContent: 'Volver a empezar', onclick: () => this.empieza() });
        this.quitar = atr(el('button', { type: 'button', textContent: 'Quitar cosas' }), { 'aria-pressed': 'false' });
        this.quitar.onclick = () => { this.quitando = !this.quitando; this.quitar.setAttribute('aria-pressed', String(this.quitando)); this.pinta(); };
        raiz.append(alta, el('p', { className: 'como', textContent: 'Varias a la vez, con comas. «Frutería: peras» abre sección.' }),
            el('div', { className: 'cuenta' }, this.total), atr(el('div', { className: 'barra' }, this.lleno), { 'aria-hidden': 'true' }),
            this.cuerpo, this.tostada, el('div', { className: 'pie' }, this.otraVez, this.quitar));
        this.oye = () => this.pinta();
    }

    connectedCallback() {
        this.plan?.addEventListener('datos', this.oye);
        this.plan?.listo.then(() => { this.caja.disabled = false; this.pinta(); });
    }
    disconnectedCallback() { this.plan?.removeEventListener('datos', this.oye); }

    // secciones y cosas. Si todo cuelga de un único título («* La compra»), el título no es sección
    reparte() {
        const ns = this.plan.tareas(), hijas = new Map();
        ns.forEach((n) => { const p = n.padre ?? null; if (!hijas.has(p)) hijas.set(p, []); hijas.get(p).push(n); });
        let base = null;
        const unico = hijas.get(null);
        if (unico?.length === 1 && hijas.get(unico[0].id)?.some((n) => hijas.has(n.id))) base = unico[0].id;
        const hojas = (n) => (hijas.has(n.id) ? hijas.get(n.id).flatMap(hojas) : [n]);
        const arriba = hijas.get(base) || [];
        return {
            base,
            sueltas: arriba.filter((n) => !hijas.has(n.id) && !esSeccion(n)),
            secciones: arriba.filter((n) => hijas.has(n.id) || esSeccion(n)).map((n) => ({ ...n, cosas: hojas(n).filter((x) => !esSeccion(x)) })),
        };
    }

    apunta(texto) {
        const antes = this.plan.tareas();
        let t = texto.trim(), seccion = this.donde.value || null;
        if (!t) return;
        const { base, secciones } = this.reparte();
        const con = /^([^:,]{1,40}):\s+(.+)$/s.exec(t);
        if (con) {
            seccion = secciones.find((s) => ficha(s.nombre) === ficha(con[1]))?.id ?? null;
            t = con[2];
        }
        const nombres = t.split(/(?:,\s+|[;\n])/).map((x) => x.trim()).filter(Boolean);
        const yaEstaban = [];
        for (const nombre of nombres) {
            const { sueltas, secciones: ss } = this.reparte();
            const ya = [...sueltas, ...ss.flatMap((s) => s.cosas)].find((n) => ficha(n.nombre) === ficha(nombre));
            if (ya) { this.plan.cambia(ya.id, 'pendiente', YO); yaEstaban.push(ya.nombre); continue; }
            if (con && seccion === null) seccion = this.plan.crea({ nombre: con[1].trim(), padre: base }, YO).id;
            this.plan.crea({ nombre, padre: seccion ?? base }, YO);
        }
        this.caja.value = '';
        this.pinta();
        if (seccion) this.donde.value = seccion;
        this.dice(yaEstaban.length ? `Ya estaba, vuelve a la lista: ${yaEstaban.join(', ')}` : `Apuntado: ${nombres.join(', ')}`, antes);
        this.caja.focus();
    }

    tacha(n) {
        this.esconde();
        this.plan.cambia(n.id, n.estado === 'hecho' ? 'pendiente' : 'hecho', YO);
    }

    quita(n) {
        const antes = this.plan.tareas(), madre = n.padre;
        this.plan.borra(n.id, YO);
        // una sección que se queda vacía se va con su última cosa
        if (madre !== undefined && madre !== this.reparte().base && !this.plan.tareas({ padre: madre }).length) this.plan.borra(madre, YO);
        this.dice(`Quitado: ${n.nombre}`, antes);
        this.vuelta.focus();
    }

    empieza() {
        const antes = this.plan.tareas();
        antes.filter((n) => n.estado === 'hecho').forEach((n) => this.plan.cambia(n.id, 'pendiente', YO));
        this.dice('Todo por coger otra vez.', antes);
    }

    dice(texto, antes) {
        this.antes = antes;
        this.aviso.textContent = texto;
        this.tostada.hidden = false;
        clearTimeout(this.reloj);
        this.reloj = setTimeout(() => this.esconde(), 6000);
    }
    esconde() { this.tostada.hidden = true; this.antes = null; }
    deshaz() {
        if (this.antes) this.plan.escribe(this.antes, 'persona');
        this.esconde();
        this.caja.focus();
    }

    fila(n) {
        const hecha = n.estado === 'hecho';
        const boton = atr(el('button', { type: 'button', className: 'cosa', onclick: () => this.tacha(n) }, el('i'), el('span', {}, n.nombre, ...(n.nota ? [el('small', {}, n.nota)] : []))), { role: 'checkbox', 'aria-checked': String(hecha) });
        boton.firstChild.setAttribute('aria-hidden', 'true');
        boton.dataset.id = n.id;
        const li = el('li', {}, boton);
        li.part = 'cosa';
        if (this.quitando) li.append(atr(el('button', { type: 'button', className: 'quita', textContent: '×', onclick: () => this.quita(n) }), { 'aria-label': 'Quitar ' + n.nombre }));
        return li;
    }

    pinta() {
        if (!this.plan || this.caja.disabled) return;
        const { sueltas, secciones } = this.reparte();
        const todas = [...sueltas, ...secciones.flatMap((s) => s.cosas)];
        const quedan = todas.filter((n) => n.estado !== 'hecho').length;
        const orden = (ns) => [...ns].sort((a, b) => (a.estado === 'hecho') - (b.estado === 'hecho'));
        const foco = this.shadowRoot.activeElement?.dataset.id;
        const bloques = [];
        if (sueltas.length) bloques.push(el('ul', {}, ...orden(sueltas).map((n) => this.fila(n))));
        for (const s of secciones) {
            const n = s.cosas.filter((c) => c.estado !== 'hecho').length;
            const caja = el('section', {}, el('h3', {}, el('span', {}, s.nombre), el('span', {}, n ? `${n} por coger` : 'listo')), el('ul', {}, ...orden(s.cosas).map((c) => this.fila(c))));
            caja.part = 'seccion';
            bloques.push(caja);
        }
        if (!todas.length) bloques.push(el('p', { className: 'vacia', textContent: 'Nada apuntado. Escribe arriba.' }));
        this.cuerpo.replaceChildren(...bloques);
        this.total.textContent = !todas.length ? '' : quedan ? `${quedan} por coger de ${todas.length}` : 'Todo en el carro.';
        this.lleno.style.width = `${todas.length ? (100 * (todas.length - quedan)) / todas.length : 0}%`;
        this.otraVez.disabled = quedan === todas.length;
        const elegida = this.donde.value;
        this.donde.replaceChildren(el('option', { value: '', textContent: 'Arriba, sin sección' }), ...secciones.map((s) => el('option', { value: s.id, textContent: s.nombre })));
        this.donde.value = secciones.some((s) => s.id === elegida) ? elegida : '';
        this.donde.hidden = !secciones.length;
        if (foco) [...this.cuerpo.querySelectorAll('.cosa')].find((b) => b.dataset.id === foco)?.focus({ preventScroll: true });
    }
}
define('pm-list', PmList);
