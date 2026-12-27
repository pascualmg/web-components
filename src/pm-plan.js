// <pm-plan>: organismo. Un árbol de tareas y su línea de tiempo sobre los mismos datos, señalándose el uno al otro.
//
//   <pm-plan compacto barra><script type="text/org">
//   * El viaje
//   ** DONE Billetes
//   ** TOCA Alojamiento
//   </script></pm-plan>
//
// Por dentro: <pm-tally> (recuento), <pm-fold> (todo de golpe), <pm-tree>, <pm-timeline> y, al señalar una tarea,
// una barra con su ruta, su historia y su rama.
// Los datos, como en <pm-tree>: dentro (JSON, org o markdown), src (.json, .org, .md) o las propiedades .nodos y .data.
// El JSON puede ser la lista o { nodos, sucesos }, con sucesos = lo ya pasado, como en <pm-timeline> (se añaden, no sustituyen).
// Atributos: los de <pm-tree> (editable, anadir, compacto, ordenable, comentable, barra, recuerda) · src ·
//            max (sucesos a la vista; 30) · tema = noche | papel | terminal (sin él, las --pm-* de la página).
// Métodos: .muestra(id) (señala y enseña; sin id, suelta) · .pliegaTodo(rama?) · .despliegaTodo(rama?) · .anota(suceso).
// Propiedades: .nodos · .data · .estado (vale con <pm-persist>) · .historial · .elegida · .arbol y .linea (las piezas).
// Eventos (suben y salen del shadow):
//   'elige' { id | null, nodo | null, desde: 'arbol' | 'linea' | 'resumen' | 'codigo' | 'teclado' | 'barra' | 'datos', suceso? }
//   'cambio', 'evento', 'abre', 'fallo' (los de <pm-tree>) · 'pliega' (rama, día o panel { panel, abierto }) ·
//   'datos' (la lista, en el propio elemento).
// Flujos: .elige$ .pliega$ .cambios$ .nodos$ .toca$ .eventos$, con subscribe, map, filter, distinct y from() de RxJS.
// Partes: ::part(cabecera), ::part(panel), ::part(titulo), ::part(arbol), ::part(linea), ::part(seleccion).
// Tokens: los de <pm-tree>: --pm-surface, --pm-fill, --pm-text, --pm-strong, --pm-muted, --pm-border, --pm-accent, --pm-good, --pm-bar, --pm-font.
import { define, sheet } from './core/dom.js';
import './pm-tree.js';
import './pm-timeline.js';
import './pm-hex.js';
import './pm-tally.js';
import './pm-fold.js';

const DEL_ARBOL = ['editable', 'anadir', 'compacto', 'ordenable', 'comentable', 'barra', 'recuerda'];
const styles = sheet(`
:host { display: block; container-type: inline-size; color: var(--pm-text, #444); font: 400 16px/1.4 var(--pm-font, system-ui, sans-serif); }
:host([hidden]) { display: none; }
:host([tema=noche]) { --pm-surface: #1b1922; --pm-text: #c9c7d1; --pm-strong: #f5f3fa; --pm-muted: #9a96a8; --pm-border: #4a4658; --pm-accent: #7cb0ea; --pm-good: #7fc98b; --pm-bar: #f2b84b; --pm-fill: #2a2734; }
:host([tema=papel]) { --pm-surface: #fbf8ef; --pm-text: #4b4750; --pm-strong: #1d1a22; --pm-muted: #716b78; --pm-border: #cfc8bb; --pm-accent: #2f6fab; --pm-good: #2d7d45; --pm-bar: #d0214f; --pm-fill: #efeadd; }
:host([tema=terminal]) { --pm-surface: #0b110c; --pm-text: #a9c4ae; --pm-strong: #e2f7e5; --pm-muted: #7c9a82; --pm-border: #2b4a32; --pm-accent: #e3b95b; --pm-good: #6fd584; --pm-bar: #e77f62; --pm-fill: #16241a; --pm-font: ui-monospace, monospace; }
:host([tema]) { background: var(--pm-surface); padding: 16px; border-radius: 14px; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
button { font: inherit; color: inherit; cursor: pointer; background: none; border: 0; padding: 0; }
button:focus-visible { outline: 2px solid var(--pm-accent, #2f6fab); outline-offset: 2px; border-radius: 5px; }
.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 0 16px; }
pm-tally { flex: 1 1 240px; min-width: 0; }
pm-fold { flex: none; }
.paneles { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px 28px; align-items: start; }
@container (min-width: 720px) { .paneles { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } }
section { min-width: 0; }
h3 { margin: 0 0 6px; border-bottom: 2px solid var(--pm-border, #ccc); font-size: 12px; letter-spacing: .1em; text-transform: uppercase; }
h3 button { display: flex; width: 100%; min-height: 44px; align-items: center; gap: 9px; color: var(--pm-muted, #666); font-weight: 700; letter-spacing: inherit; text-transform: inherit; }
h3 button::before { content: ''; width: 8px; height: 8px; border: solid currentColor; border-width: 0 2px 2px 0; transform: translateY(-2px) rotate(45deg); }
h3 button[aria-expanded=false]::before { transform: rotate(-45deg); }
h3 span { margin-left: auto; letter-spacing: 0; }
.senal { position: sticky; bottom: 8px; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-top: 12px; padding: 6px 8px 8px 12px; background: var(--pm-surface, #fff); border: 2px solid var(--pm-accent, #2f6fab); border-radius: 12px; }
.quien { flex: 1 1 200px; display: flex; align-items: center; gap: 10px; min-width: 0; color: var(--pm-strong, #111); overflow-wrap: anywhere; }
.quien small { display: block; font-size: 12px; color: var(--pm-muted, #666); }
.mandos { display: flex; flex-wrap: wrap; gap: 6px; }
.mandos button { min-height: 44px; padding: 0 12px; border: 1px solid var(--pm-border, #ccc); border-radius: 8px; font-size: 14px; color: var(--pm-strong, #111); }
.mandos .soltar { order: 1; min-width: 44px; font-size: 22px; border-color: transparent; }
@container (max-width: 460px) { .quien { flex-basis: 100%; padding-right: 48px; min-height: 44px; } .mandos { gap: 4px; } .mandos button { padding: 0 7px; font-size: 13px; } .mandos .soltar { position: absolute; top: 4px; right: 4px; font-size: 22px; } }
.mandos button[aria-pressed=true] { background: var(--pm-strong, #111); color: var(--pm-surface, #fff); }
.voz { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`);
const el = (t, props = {}, ...hijos) => { const n = Object.assign(document.createElement(t), props); n.append(...hijos); return n; };
const atr = (n, atributos) => { for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v); return n; };

export class PmPlan extends HTMLElement {
    static observedAttributes = [...DEL_ARBOL, 'max', 'src'];

    constructor() {
        super();
        const raiz = this.attachShadow({ mode: 'open' });
        raiz.adoptedStyleSheets = [styles];
        this.sel = null;
        this.porSembrar = [];

        this.arbol = atr(el('pm-tree'), { id: 'arbol', part: 'arbol' });
        this.linea = atr(el('pm-timeline'), { id: 'linea', part: 'linea', de: 'arbol', plegable: '' });
        const resumen = atr(el('pm-tally'), { de: 'arbol' });
        const pliegue = el('pm-fold');
        pliegue.objetivo = this;

        this.paneles = {};
        this.cuantos = el('span');
        const panel = (nombre, titulo, pieza, extra = '') => {
            const cuerpo = el('div', { id: 'c-' + nombre }, pieza);
            const boton = atr(el('button', { type: 'button', part: 'titulo' }, titulo, extra), { 'aria-expanded': 'true', 'aria-controls': cuerpo.id });
            boton.onclick = () => this.panel(nombre, cuerpo.hidden);
            this.paneles[nombre] = { boton, cuerpo };
            return atr(el('section', {}, el('h3', {}, boton), cuerpo), { part: 'panel' });
        };

        const boton = (texto, f) => el('button', { type: 'button', textContent: texto, onclick: f });
        this.hex = el('pm-hex');
        this.nombre = el('strong');
        this.ruta = el('small');
        this.ver = boton('Ver historia', () => this.verHistoria());
        this.solo = atr(boton('Filtrar', () => this.filtra(!this.linea.hasAttribute('solo'))), { 'aria-pressed': 'false' });
        this.rama = boton('Plegar rama', () => (this.arbol.plegados.has(this.sel) ? this.despliegaTodo(this.sel) : this.pliegaTodo(this.sel)));
        this.solo.title = 'Dejar en la historia solo lo de esta tarea';
        const soltar = atr(boton('×', () => this.suelta('barra')), { class: 'soltar', 'aria-label': 'Soltar', title: 'Soltar' });
        this.senal = atr(el('div', { className: 'senal', hidden: true },
            el('div', { className: 'quien' }, this.hex, el('span', {}, this.ruta, this.nombre)),
            el('div', { className: 'mandos' }, this.ver, this.solo, this.rama, soltar)), { part: 'seleccion', role: 'region', 'aria-label': 'Tarea señalada' });
        this.voz = atr(el('p', { className: 'voz' }), { role: 'status' });

        raiz.append(
            atr(el('div', { className: 'cab' }, resumen, pliegue), { part: 'cabecera' }),
            el('div', { className: 'paneles' }, panel('arbol', 'Tareas', this.arbol), panel('historia', 'Historia', this.linea, this.cuantos)),
            this.senal, this.voz);

        this.arbol.addEventListener('click', (e) => this.toca(e));
        this.arbol.addEventListener('datos', (e) => { this.repasa(); this.dispatchEvent(new CustomEvent('datos', { detail: e.detail })); });
        this.arbol.addEventListener('evento', () => this.repasa());
        this.arbol.addEventListener('pliega', () => this.barra());
        // los 'elige' de dentro se quedan dentro: fuera sale uno solo, el del plan
        this.linea.addEventListener('elige', (e) => {
            e.stopPropagation();
            const { id, suceso } = e.detail;
            if (this.paneles.arbol.cuerpo.hidden) { this.panel('arbol', true); this.arbol.muestra(id); }
            this.elige(id, 'linea', suceso);
        });
        resumen.addEventListener('elige', (e) => { e.preventDefault(); e.stopPropagation(); this.muestra(e.detail.id, 'resumen'); });
        this.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.sel !== null && !e.defaultPrevented) this.suelta('teclado'); });
    }

    connectedCallback() {
        // lo que se puso antes de que existiera la clase tapa a la propiedad
        for (const p of ['data', 'nodos', 'estado']) if (Object.hasOwn(this, p)) { const v = this[p]; delete this[p]; this[p] = v; }
        this.recupera();
        this.repasa();
        // en un microtask: las piezas de dentro ya estarán conectadas (y habrán leído lo que recuerdan)
        queueMicrotask(() => this.arranca());
    }

    attributeChangedCallback(nombre, antes, ahora) {
        if (antes === ahora) return;
        if (nombre === 'src') { if (this.isConnected && this.arrancado) this.carga(ahora); return; }
        const pieza = nombre === 'max' ? this.linea : this.arbol;
        if (ahora === null) pieza.removeAttribute(nombre); else pieza.setAttribute(nombre, ahora);
    }

    async arranca() {
        if (!this.isConnected) return;
        if (!this.arrancado) {
            this.arrancado = true;
            if (this.getAttribute('src')) this.carga(this.getAttribute('src'));
            else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => this.lee(), { once: true });
            else this.lee();
        }
        this.siembra();
    }

    lee() {
        const s = this.querySelector(':scope > script[type="application/json"], :scope > script[type="text/org"], :scope > script[type="text/markdown"]');
        if (!s || this.puesto) return;
        try {
            if (s.type === 'application/json') this.data = JSON.parse(s.textContent);
            else this.nodos = customElements.get('pm-tree').desdeTexto(s.textContent);
        } catch (e) { console.error('pm-plan: los datos de dentro no valen', e); }
    }

    async carga(url) {
        if (!url) return;
        try {
            const r = await fetch(url);
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const t = await r.text();
            if (url !== this.getAttribute('src')) return;
            if (/\.(org|md|markdown)([?#]|$)/i.test(url)) this.nodos = customElements.get('pm-tree').desdeTexto(t);
            else this.data = JSON.parse(t);
        } catch (e) {
            console.error('pm-plan: no puedo leer ' + url, e);
            this.emite('fallo', { src: url });
        }
    }

    // --- datos ---
    get nodos() { return this.arbol.nodos; }
    set nodos(ns) { this.puesto = true; this.arbol.nodos = ns; }
    get data() { return this.nodos; }
    set data(d) { if (Array.isArray(d)) { this.nodos = d; return; } this.nodos = d?.nodos; this.porSembrar.push(...(d?.sucesos || [])); this.siembra(); }
    get estado() { return this.arbol.estado; }
    set estado(e) { this.puesto = true; this.arbol.estado = e; }
    get historial() { return this.arbol.historial; }
    anota(suceso) { this.arbol.anota(suceso); }
    // hasta estar en la página no se apunta: el árbol aún no ha recuperado lo que recordaba y lo pisaría
    siembra() {
        if (!this.isConnected || !this.arrancado) return;
        this.porSembrar.splice(0).forEach((e) => this.anota({ ...e, clave: e.clave ?? 'dato:' + JSON.stringify(e) }));
    }

    // --- señalar ---
    get elegida() { return this.sel; }
    busca(id) { return this.arbol.nodos.find((n) => n.id === String(id)); }
    toca(e) {
        const camino = e.composedPath();
        const tiene = (clase) => camino.some((x) => x.classList?.contains(clase));
        // plegar, ordenar o añadir no es señalar
        if (tiene('p') && camino.some((x) => x.localName === 'button') || tiene('o') || tiene('h')) return;
        if (tiene('toca-ya')) { this.elige(this.arbol.abierto, 'arbol'); return; }
        const id = camino.find((x) => x.localName === 'li')?.dataset.id;
        if (id !== undefined) this.elige(id, 'arbol');
    }
    muestra(id, desde = 'codigo') {
        if (id == null) { this.suelta(desde); return; }
        if (!this.busca(id)) return;
        this.panel('arbol', true);
        this.arbol.muestra(id);
        this.elige(id, desde);
    }
    suelta(desde) {
        const antes = this.sel;
        // si el foco estaba en la barra que se va, vuelve a la tarea
        const enBarra = this.senal.contains(this.shadowRoot.activeElement);
        this.elige(null, desde);
        if (enBarra && antes !== null) this.arbol.foco(['.n', antes]);
    }
    elige(id, desde, suceso) {
        const nodo = id == null ? null : this.busca(id);
        if (nodo === undefined) return;
        const nuevo = nodo ? nodo.id : null;
        const igual = nuevo === this.sel;
        this.sel = nuevo;
        this.marca();
        if (igual && !suceso) return;
        this.voz.textContent = nodo ? `Señalada: ${nodo.nombre}` : 'Ninguna tarea señalada';
        this.emite('elige', { id: nuevo, nodo, desde, ...(suceso && { suceso }) });
    }
    // la tarea señalada y todo lo que cuelga de ella
    familia() {
        if (this.sel === null) return [];
        const todos = this.arbol.nodos, ids = new Set([this.sel]);
        for (let k = 0; k !== ids.size;) { k = ids.size; todos.forEach((n) => ids.has(n.padre) && ids.add(n.id)); }
        return [...ids];
    }
    marca() {
        this.arbol.senala?.(this.sel);
        this.linea.marca = this.familia();
        if (this.sel === null) this.filtra(false);
        this.barra();
    }
    repasa() {
        const h = this.arbol.historial.length;
        this.cuantos.textContent = h ? String(h) : '';
        if (this.sel !== null && !this.busca(this.sel)) this.elige(null, 'datos');
        else if (this.sel !== null) this.marca();
    }
    barra() {
        const nodo = this.sel === null ? null : this.busca(this.sel);
        this.senal.hidden = !nodo;
        if (!nodo) return;
        const ruta = [], vistos = new Set();
        for (let p = this.busca(nodo.padre); p && !vistos.has(p.id); p = this.busca(p.padre)) { vistos.add(p.id); ruta.unshift(p.nombre); }
        const familia = new Set(this.familia());
        const sucesos = this.arbol.historial.filter((e) => familia.has(String(e.id))).length;
        this.hex.setAttribute('estado', nodo.estado || 'pendiente');
        this.ruta.textContent = ruta.join(' › ');
        this.nombre.textContent = nodo.nombre || 'Sin nombre';
        this.ver.textContent = sucesos ? `Ver historia (${sucesos})` : 'Sin historia';
        this.ver.disabled = !sucesos;
        this.rama.hidden = familia.size < 2;
        this.rama.textContent = this.arbol.plegados.has(this.sel) ? 'Abrir rama' : 'Plegar rama';
    }
    filtra(si) {
        this.linea.toggleAttribute('solo', si);
        this.solo.setAttribute('aria-pressed', String(si));
    }
    verHistoria() {
        this.panel('historia', true);
        const dias = this.linea.doblados;
        if (dias?.size) this.linea.despliegaTodo();
        this.linea.shadowRoot.querySelector('li.marcado button')?.focus();
    }

    // --- plegar ---
    pliegaTodo(rama) { this.arbol.pliegaTodo?.(rama); if (rama == null) this.linea.pliegaTodo?.(); }
    despliegaTodo(rama) { this.arbol.despliegaTodo?.(rama); if (rama == null) this.linea.despliegaTodo?.(); }
    panel(nombre, abierto) {
        const { boton, cuerpo } = this.paneles[nombre];
        if (cuerpo.hidden !== abierto) return;
        cuerpo.hidden = !abierto;
        boton.setAttribute('aria-expanded', String(abierto));
        const k = this.getAttribute('recuerda');
        if (k) try { localStorage.setItem('pm-plan:' + k, JSON.stringify(Object.keys(this.paneles).filter((n) => this.paneles[n].cuerpo.hidden))); } catch { /* sin storage */ }
        this.emite('pliega', { panel: nombre, abierto });
    }
    recupera() {
        const k = this.getAttribute('recuerda');
        if (!k) return;
        try {
            const cerrados = JSON.parse(localStorage.getItem('pm-plan:' + k)) || [];
            for (const [nombre, { boton, cuerpo }] of Object.entries(this.paneles)) {
                cuerpo.hidden = cerrados.includes(nombre);
                boton.setAttribute('aria-expanded', String(!cuerpo.hidden));
            }
        } catch { /* sin storage o roto */ }
    }

    // --- eventos y flujos ---
    emite(tipo, detail) { this.dispatchEvent(new CustomEvent(tipo, { bubbles: true, composed: true, detail })); }
    flujo(tipo, ya) {
        const Flujo = this.arbol.cambios$.constructor;
        return new Flujo((sale) => {
            const f = (e) => sale(e.detail);
            this.addEventListener(tipo, f);
            ya?.(sale);
            return () => this.removeEventListener(tipo, f);
        });
    }
    get elige$() { return this.flujo('elige', (sale) => { if (this.sel !== null) sale({ id: this.sel, nodo: this.busca(this.sel), desde: 'codigo' }); }); }
    get pliega$() { return this.flujo('pliega'); }
    get cambios$() { return this.arbol.cambios$; }
    get nodos$() { return this.arbol.nodos$; }
    get toca$() { return this.arbol.toca$; }
    get eventos$() { return this.arbol.eventos$; }
}
define('pm-plan', PmPlan);
