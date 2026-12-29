// <pm-hilo>: Hilo, un árbol de tareas multiuso con línea de tiempo, memoria y eventos. Lo manejan igual una persona
// y un programa (o una IA).
//
//   <pm-hilo memoria="viaje" compacto barra><pre>
//   * El viaje
//   ** DONE Billetes
//   ** TOCA Alojamiento
//   </pre></pm-hilo>
//
// Por dentro: <pm-tally>, <pm-fold>, <pm-tree>, <pm-timeline> y, al señalar una tarea, una barra con su ruta, su
// historia y su rama. Con vista="lista" es una lista para tachar (<pm-list>); con vista="hexagonos" el árbol se ve
// como un panal de hexágonos (<pm-hexmap>). Arriba, siempre, «Árbol | Panal»: al cambiar, cada tarea viaja de un sitio al otro
// (core/viaje.js; con movimiento reducido, un fundido corto).
// Los datos de partida: dentro de la etiqueta (<pre> con org, listas <ul> u <ol>, texto org, o <script> con JSON, org
// o markdown; con <pre> y listas se lee también sin JavaScript), src (.json, .org, .md) o .nodos y .data.
// El JSON puede ser la lista o { nodos, sucesos, org }.
// Atributos: memoria="clave" (se guarda y se recupera solo; lo guardado gana a los datos de la página) ·
//   vista="lista" | "hexagonos" · autor="nombre" (va en la historia; en el panal de otros sale quién ha tocado) · src · max (30) · tema = noche | papel | terminal · los de <pm-tree>
//   (editable, anadir, compacto, ordenable, comentable, barra, recuerda).
//
// API (esperar antes a «await plan.listo»; los errores son PlanError con .codigo):
//   .crea(nombre | { nombre, id, padre, antes, estado, quien, nota, ... }) → tarea
//   .cambia(id, hecho | { campo: valor })   .mueve(id, { padre, antes, despues })   .borra(id)
//   .anota(id, texto)   .tarea(id)   .tareas({ estado, quien, padre, texto } | función)   .toca()
//   Último argumento opcional { por: persona } si lo ha pedido alguien a mano.
//   .exporta(org | json) → texto   .importa(texto u objeto) sustituye todo   .olvida() vuelve a lo de la página
//   .muestra(id) · .pliegaTodo(rama?) · .despliegaTodo(rama?) · .anota({ texto }) (suceso suelto)
// Guardar fuera del navegador: PmHilo.almacen = { lee, escribe, ... } o plan.almacen (ver core/memoria.js).
// Propiedades: .listo · .nodos · .data · .estado · .historial · .elegida · .almacen · .arbol y .linea (las piezas).
// Eventos (suben y salen del shadow):
//   muta { que: crear | estado | mover | nombre | nota | responder | editar | quitar, id, campos,
//            antes, despues, por: persona | codigo | fuera }: uno por tarea cambiada, venga de donde venga.
//   memoria { que: guardado | recuperado | fuera | conflicto | roto | nueva | error, clave, conflictos? }
//   listo · elige { id | null, nodo | null, desde, suceso? }
//   cambio (solo lo que hace la persona en el árbol), evento, abre, fallo (los de <pm-tree>) · pliega · datos.
// Flujos: .muta$ .elige$ .pliega$ .cambios$ .nodos$ .toca$ .eventos$, con subscribe, map, filter, distinct y from() de RxJS.
// Partes: ::part(cabecera), ::part(panel), ::part(titulo), ::part(arbol), ::part(linea), ::part(seleccion), ::part(lista), ::part(hexagonos), ::part(vistas), ::part(pie).
// Tokens: los de <pm-tree>: --pm-surface, --pm-fill, --pm-text, --pm-strong, --pm-muted, --pm-border, --pm-accent, --pm-good, --pm-bar, --pm-font.
import { define, sheet } from './core/dom.js';
import './pm-tree.js';
import './pm-timeline.js';
import './pm-hex.js';
import './pm-tally.js';
import './pm-fold.js';
import './pm-list.js';
import './pm-hexmap.js';
import { foto, viaja } from './core/viaje.js';
import { canon, compara, leeOrg, escribeOrg, ficha, libre, esSeccion, CORTO, ESTADOS } from './core/plan-org.js';
import { Memoria, almacenLocal } from './core/memoria.js';

const DEL_ARBOL = ['editable', 'anadir', 'compacto', 'ordenable', 'comentable', 'barra', 'recuerda'];
const styles = sheet(`
:host { display: block; position: relative; container-type: inline-size; color: var(--pm-text, #444); font: 400 16px/1.4 var(--pm-font, system-ui, sans-serif); }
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
@container (min-width: 720px) { .paneles { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } .paneles.ancha { grid-template-columns: minmax(0, 1fr); } }
.vistas { display: flex; gap: 4px; margin: 0 0 12px; padding: 4px; border: 2px solid var(--pm-border, #ccc); border-radius: 14px; }
.vistas button { flex: 1; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 15px; font-weight: 700; color: var(--pm-strong, #111); border-radius: 10px; }
.vistas button[aria-pressed=true] { background: var(--pm-strong, #111); color: var(--pm-surface, #fff); }
.vistas i { width: 13px; height: 15px; background: currentColor; clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); }
.vistas [data-vista=""] i { height: 13px; clip-path: polygon(0 0, 100% 0, 100% 18%, 0 18%, 0 41%, 100% 41%, 100% 59%, 25% 59%, 25% 82%, 100% 82%, 100% 100%, 25% 100%, 25% 41%, 0 41%); }
.vistas [data-vista=lista] i { height: 13px; clip-path: polygon(0 0, 100% 0, 100% 20%, 0 20%, 0 40%, 100% 40%, 100% 60%, 0 60%, 0 80%, 100% 80%, 100% 100%, 0 100%); }
@container (min-width: 640px) { .vistas { width: max-content; margin-inline: auto; } .vistas button { flex: none; min-width: 150px; padding: 0 22px; } }
.capa { position: absolute; inset: 0; pointer-events: none; z-index: 20; }
.capa i, .capa b { position: absolute; clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); }
.capa b { inset: 3px; }
.capa span { position: absolute; inset: 0 8%; display: grid; place-content: center; text-align: center; overflow: hidden; }
.propios { flex: 1 1 100%; align-items: center; }
.propios span { flex: 1 1 100%; color: var(--pm-strong, #111); }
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
.pie { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 0 16px; margin-top: 8px; font-size: 13px; color: var(--pm-muted, #666); }
.pie p { margin: 0; flex: 1 1 200px; padding: 12px 0; }
details { margin-left: auto; text-align: right; }
summary { cursor: pointer; min-height: 44px; line-height: 44px; }
summary:focus-visible { outline: 2px solid var(--pm-accent, #2f6fab); border-radius: 5px; }
.llevar { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.llevar button { min-height: 44px; padding: 0 12px; border: 1px solid var(--pm-border, #ccc); border-radius: 8px; color: var(--pm-strong, #111); }
textarea { width: 100%; margin-top: 6px; font: 12px ui-monospace, monospace; color: var(--pm-strong, #111); background: transparent; }
.voz { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`);
const el = (t, props = {}, ...hijos) => { const n = Object.assign(document.createElement(t), props); n.append(...hijos); return n; };
const atr = (n, atributos) => { for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v); return n; };
const copia = (x) => structuredClone(x);
const AVISOS = {
    guardado: 'Guardado en este navegador.', recuperado: 'Guardado en este navegador.',
    fuera: 'Actualizado con cambios hechos en otro sitio.', conflicto: 'Cambiado a la vez en dos sitios: se ha quedado lo de aquí.',
    roto: 'Lo guardado no se podía leer. Está apartado y sigues con lo de la página.',
    nueva: 'Lo guardado es de una versión más nueva y no se toca. Aquí no se guarda.',
    error: 'No se puede guardar. Al cerrar, se pierde.',
};
export class PlanError extends Error {
    constructor(codigo, mensaje) { super(mensaje); this.name = 'PlanError'; this.codigo = codigo; }
}

export class PmHilo extends HTMLElement {
    static observedAttributes = [...DEL_ARBOL, 'max', 'src', 'vista', 'memoria', 'autor'];
    // dónde guarda el atributo «memoria»; se cambia para todos (PmHilo.almacen) o para uno (plan.almacen)
    static almacen = almacenLocal;

    constructor() {
        super();
        const raiz = this.attachShadow({ mode: 'open' });
        raiz.adoptedStyleSheets = [styles];
        this.sel = null;
        this.porSembrar = [];
        this.viaje = [];
        this.foto = [];
        this.listo = new Promise((si) => { this.yaEsta = si; });

        this.arbol = atr(el('pm-tree'), { id: 'arbol', part: 'arbol' });
        this.arbol.soloHttps = true;
        this.arbol.tope = 5000;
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
            el('div', { className: 'mandos' }, this.ver, this.solo, this.rama, soltar),
            this.propios = el('div', { className: 'mandos propios', hidden: true })), { part: 'seleccion', role: 'region', 'aria-label': 'Tarea señalada' });
        this.voz = atr(el('p', { className: 'voz' }), { role: 'status' });

        this.capa = atr(el('div', { className: 'capa' }), { 'aria-hidden': 'true' });
        raiz.append(
            this.selector(),
            this.cabecera = atr(el('div', { className: 'cab' }, resumen, pliegue), { part: 'cabecera' }),
            this.rejilla = el('div', { className: 'paneles' }, panel('arbol', 'Tareas', this.arbol), panel('historia', 'Historia', this.linea, this.cuantos)),
            this.senal, this.pie(), this.voz, this.capa);

        this.arbol.addEventListener('click', (e) => this.toque(e));
        this.arbol.addEventListener('cambio', () => { this.mano = true; });
        this.arbol.addEventListener('datos', (e) => { this.repasa(); this.cuenta(); this.luego(); this.dispatchEvent(new CustomEvent('datos', { detail: e.detail })); });
        this.arbol.addEventListener('evento', () => { this.repasa(); this.luego(); });
        this.arbol.addEventListener('pliega', () => { this.barra(); this.luego(); });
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
        this.ponVista();
        this.repasa();
        if (this.mem && !this.mem.viva) this.mem.abre();
        // en un microtask: las piezas de dentro ya estarán conectadas (y habrán leído lo que recuerdan)
        queueMicrotask(() => this.arranca());
    }

    disconnectedCallback() { this.mem?.cierra(); }

    attributeChangedCallback(nombre, antes, ahora) {
        if (antes === ahora) return;
        if (nombre === 'vista') { if (this.hecho && this.isConnected) this.cambiaVista(); else if (this.isConnected) this.ponVista(); return; }
        // quién está tocando: va en la historia, y a los demás les sale en el panal
        if (nombre === 'autor') { this.arbol.autor = ahora; return; }
        if (nombre === 'memoria') {
            // la memoria lleva el pasado: no se mezcla con lo que recordara el árbol
            if (ahora !== null) this.arbol.removeAttribute('recuerda');
            if (this.hecho) this.recuerdaDe();
            return;
        }
        if (nombre === 'recuerda' && this.hasAttribute('memoria')) return;
        if (nombre === 'src') { if (this.isConnected && this.arrancado) this.carga(ahora); return; }
        const pieza = nombre === 'max' ? this.linea : this.arbol;
        if (ahora === null) pieza.removeAttribute(nombre); else pieza.setAttribute(nombre, ahora);
    }

    async arranca() {
        if (!this.isConnected) return;
        if (this.arrancado) { this.siembra(); return; }
        this.arrancado = true;
        if (this.getAttribute('src')) await this.carga(this.getAttribute('src'));
        else {
            if (document.readyState === 'loading') await new Promise((si) => document.addEventListener('DOMContentLoaded', si, { once: true }));
            this.lee();
        }
        this.siembra();
        await this.recuerdaDe();
        this.hecho = true;
        this.foto = this.visibles();
        this.yaEsta(this);
        this.emite('listo', {});
    }

    // lo que hay escrito dentro de la etiqueta: <script> (JSON, org, markdown), <pre> (org), listas de HTML o texto org
    lee() {
        if (this.puesto) return;
        const s = this.querySelector(':scope > script[type="application/json"], :scope > script[type="text/org"], :scope > script[type="text/markdown"]');
        const pre = this.querySelector(':scope > pre');
        try {
            if (s?.type === 'application/json') this.data = JSON.parse(s.textContent);
            else if (s?.type === 'text/markdown') this.nodos = customElements.get('pm-tree').desdeTexto(s.textContent);
            else if (s || pre) this.data = leeOrg((s || pre).textContent.replace(/^\s*\n/, ''));
            else if (this.querySelector(':scope > ul, :scope > ol')) this.nodos = this.deLista();
            else if (this.textContent.trim()) this.data = leeOrg(this.textContent.trim());
        } catch (e) { console.error('pm-hilo: los datos de dentro no valen', e); }
    }

    // <ul> y <ol>, anidadas; un título antes de la lista es su sección; casilla marcada, <s> o <del> = hecho
    deLista() {
        const nodos = [], usados = new Set();
        const nueva = (texto, padre, hecha, enlace) => {
            const [n] = customElements.get('pm-tree').desdeTexto('- ' + (hecha ? '[x] ' : '') + texto.replace(/\s+/g, ' ').trim());
            if (!n) return undefined;
            const id = libre(n.id, usados);
            usados.add(id);
            nodos.push({ ...n, id, padre, ...(enlace && { enlace }) });
            return id;
        };
        const baja = (lista, padre) => {
            for (const li of lista.children) {
                const solo = li.cloneNode(true);
                solo.querySelectorAll('ul, ol').forEach((x) => x.remove());
                const hecha = !!solo.querySelector('input:checked, s, del');
                const id = nueva(solo.textContent, padre, hecha, solo.querySelector('a[href^="https://"]')?.getAttribute('href'));
                li.querySelectorAll(':scope > ul, :scope > ol').forEach((x) => baja(x, id ?? padre));
            }
        };
        let titulo;
        for (const h of this.children) {
            if (/^H[1-6]$/.test(h.tagName)) titulo = nueva(h.textContent);
            else if (/^[UO]L$/.test(h.tagName)) baja(h, titulo);
        }
        return nodos;
    }

    async carga(url) {
        if (!url) return;
        try {
            const r = await fetch(url);
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const t = await r.text();
            if (url !== this.getAttribute('src')) return;
            if (/\.org([?#]|$)/i.test(url)) this.data = leeOrg(t);
            else if (/\.(md|markdown)([?#]|$)/i.test(url)) this.nodos = customElements.get('pm-tree').desdeTexto(t);
            else this.data = JSON.parse(t);
        } catch (e) {
            console.error('pm-hilo: no puedo leer ' + url, e);
            this.emite('fallo', { src: url });
        }
    }

    // --- datos ---
    get nodos() { return this.arbol.nodos; }
    set nodos(ns) { this.data = { nodos: ns }; }
    get data() { return this.nodos; }
    // son los datos de la página: con memoria, lo guardado sigue ganando (para sustituirlo está importa())
    set data(d) {
        this.puesto = true;
        const doc = Array.isArray(d) ? { nodos: d } : d || {};
        this.org = doc.org;
        this.arbol.nodos = doc.nodos;
        this.porSembrar.push(...(doc.sucesos || []));
        this.siembra();
        if (this.mem) { this.partida = copia(this.doc()); this.mem.abre(); }
    }
    get estado() { return this.arbol.estado; }
    set estado(e) { this.puesto = true; this.arbol.estado = e; }
    get historial() { return this.arbol.historial; }
    // hasta estar en la página no se apunta: el árbol aún no ha recuperado lo que recordaba y lo pisaría
    siembra() {
        if (!this.isConnected || !this.arrancado) return;
        this.porSembrar.splice(0).forEach((e) => this.arbol.anota({ ...e, clave: e.clave ?? 'dato:' + JSON.stringify(e) }));
    }

    // --- memoria ---
    get almacen() { return this.propio || PmHilo.almacen; }
    set almacen(a) { this.propio = a; if (this.mem) this.recuerdaDe(); }
    doc() { return { nodos: this.visibles(), sucesos: this.arbol.historial, plegados: [...this.arbol.plegados], org: this.org }; }
    // la tarea que aún se está escribiendo no cuenta
    visibles() { const a = this.arbol; return canon(a.nodos.filter((n) => !(a.nace && n.id === a.editando))); }
    aplica(doc) {
        this.org = doc.org;
        if (doc.plegados) this.arbol.plegados = new Set(doc.plegados);
        this.arbol.restaura(doc.nodos, doc.sucesos);
        this.linea.conecta?.(this.arbol.eventos$);
        this.repasa();
    }
    async recuerdaDe() {
        this.mem?.cierra();
        this.mem = null;
        const nombre = this.getAttribute('memoria');
        this.estadoMem.hidden = nombre === null;
        if (nombre === null) return;
        const clave = 'pm-hilo:' + (nombre || location.pathname);
        // si ya había otra memoria, se parte otra vez de la página y no de lo que venía de la anterior
        if (this.partida) this.aplica(this.partida);
        else this.partida = copia(this.doc());
        this.mem = new Memoria({
            clave: clave + ':doc', almacen: this.almacen,
            dame: () => this.doc(),
            pon: (doc) => { const antes = this.por; this.por = 'fuera'; this.callado = !this.hecho; this.aplica(doc); this.callado = false; this.por = antes; },
            dice: (que, extra = {}) => {
                const texto = AVISOS[que];
                if (this.estadoMem.textContent !== texto) this.estadoMem.textContent = texto;
                this.emite('memoria', { que, clave, ...extra });
            },
        });
        await this.mem.abre();
    }
    luego() {
        if (!this.mem || !this.hecho || this.pendiente) return;
        this.pendiente = true;
        queueMicrotask(() => { this.pendiente = false; this.mem?.guarda(); });
    }
    // olvida lo guardado y vuelve a los datos de la página
    async olvida() { await this.mem?.olvida(); }

    // cada cambio, venga de donde venga, sale como 'muta': qué, antes, después y quién
    cuenta() {
        const ahora = this.visibles(), antes = this.foto;
        this.foto = ahora;
        const por = this.por || (this.mano || this.arbol.miMano ? 'persona' : 'codigo');
        this.mano = false;
        if (!this.hecho || this.callado) return;
        for (const c of compara(antes, ahora)) this.emite('muta', { ...c, por });
    }

    // --- API: por id, con errores claros. { por: 'persona' } en el último argumento si lo ha pedido alguien a mano ---
    exige() {
        if (!this.hecho && (this.isConnected || this.hasAttribute('memoria'))) throw new PlanError('no-listo', 'El plan aún está cargando: espera a «await plan.listo».');
    }
    lista() { this.exige(); return this.visibles(); }
    halla(ns, id) {
        const n = ns.find((x) => x.id === String(id));
        if (!n) throw new PlanError('no-existe', `No hay ninguna tarea con id «${id}». Mira plan.tareas() para ver las que hay.`);
        return n;
    }
    revisaCampos(campos) {
        const c = { ...campos };
        if ('nombre' in c && !String(c.nombre ?? '').trim()) throw new PlanError('sin-nombre', 'Una tarea necesita nombre.');
        if ('nombre' in c) c.nombre = String(c.nombre).trim();
        if (c.estado !== undefined) {
            c.estado = CORTO[c.estado] || c.estado;
            if (!ESTADOS.includes(c.estado)) throw new PlanError('estado-desconocido', `Estado «${campos.estado}» desconocido. Valen: ${ESTADOS.join(', ')} (o R, S, T, ok).`);
        }
        if (c.enlace && !/^https:\/\//.test(c.enlace)) throw new PlanError('enlace', 'Los enlaces tienen que empezar por https://');
        return c;
    }
    escribe(ns, por = 'codigo') {
        const antes = this.por, mano = this.arbol.miMano;
        this.por = por;
        this.arbol.miMano = por === 'persona';
        this.puesto = true;
        this.arbol.nodos = ns;
        this.arbol.miMano = mano;
        this.por = antes;
    }
    tarea(id) { return copia(this.halla(this.lista(), id)); }
    // filtro: { estado, quien, padre, texto } o una función
    tareas(filtro = {}) {
        const ns = this.lista();
        if (typeof filtro === 'function') return copia(ns.filter(filtro));
        const { estado, quien, padre, texto } = filtro;
        const e = estado === undefined ? undefined : this.revisaCampos({ estado }).estado;
        return copia(ns.filter((n) => (e === undefined || n.estado === e) && (quien === undefined || n.quien === quien)
            && (padre === undefined || (n.padre ?? null) === padre) && (texto === undefined || ficha(n.nombre).includes(ficha(texto)))));
    }
    // qué toca: lo que esté en «te toca»; si no, lo que esté en marcha; si no, lo siguiente pendiente. null si no queda nada
    toca() {
        const ns = this.lista(), madres = new Set(ns.map((n) => n.padre));
        const hoja = (estado) => ns.find((n) => n.estado === estado && !madres.has(n.id) && !esSeccion(n));
        const n = ns.find((x) => x.estado === 'te toca' && (x.pregunta || !madres.has(x.id))) || ns.find((x) => x.estado === 'te toca') || hoja('en marcha') || hoja('pendiente');
        if (!n) return null;
        const ruta = [];
        for (let p = ns.find((x) => x.id === n.padre); p; p = ns.find((x) => x.id === p.padre)) ruta.unshift(p.nombre);
        return { ...copia(n), ruta };
    }
    // crea('nombre') o crea({ nombre, id?, padre?, antes?, estado?, quien?, nota?, ... })
    crea(campos, { por } = {}) {
        const ns = this.lista(), { antes, ...c } = this.revisaCampos(typeof campos === 'string' ? { nombre: campos } : campos);
        if (!c.nombre) throw new PlanError('sin-nombre', 'Una tarea necesita nombre.');
        const usados = new Set([...ns.map((n) => n.id), ...this.arbol.historial.map((e) => String(e.id)), ...Object.keys(this.org?.trozos || {})]);
        if (c.id !== undefined && ns.some((n) => n.id === String(c.id))) throw new PlanError('id-repetido', `Ya hay una tarea con id «${c.id}».`);
        const hermana = antes === undefined ? null : this.halla(ns, antes);
        const padre = hermana ? hermana.padre : c.padre ?? undefined;
        if (padre !== undefined) this.halla(ns, padre);
        const n = { estado: 'pendiente', ...c, id: c.id === undefined ? libre(ficha(c.nombre), usados) : String(c.id), padre };
        ns.splice(hermana ? ns.indexOf(hermana) : ns.length, 0, n);
        this.escribe(ns, por);
        return this.tarea(n.id);
    }
    // cambia(id, 'hecho') o cambia(id, { estado, nombre, quien, ... }); un campo a null se borra
    cambia(id, campos, { por } = {}) {
        const ns = this.lista(), n = this.halla(ns, id);
        const c = this.revisaCampos(typeof campos === 'string' ? { estado: campos } : campos);
        for (const k of ['id', 'padre', 'orden']) if (k in c) throw new PlanError('campo', k === 'id' ? 'El id no se cambia.' : `«${k}» no se cambia aquí: usa mueve(id, { padre, antes, despues }).`);
        Object.assign(n, c);
        this.escribe(ns, por);
        return this.tarea(id);
    }
    // mueve(id, { padre, antes, despues }): antes o despues = id de una hermana; padre: null = a la raíz
    mueve(id, { padre, antes, despues } = {}, { por } = {}) {
        const ns = this.lista(), n = this.halla(ns, id), ref = antes ?? despues;
        const hermana = ref === undefined ? null : this.halla(ns, ref);
        if (hermana === n) return this.tarea(id);
        const destino = hermana ? hermana.padre : padre === undefined ? n.padre : padre ?? undefined;
        if (destino !== undefined) this.halla(ns, destino);
        for (let p = ns.find((x) => x.id === String(destino)); p; p = ns.find((x) => x.id === p.padre)) if (p === n) throw new PlanError('ciclo', `«${n.nombre}» no puede colgar de sí misma ni de una de sus hijas.`);
        const mismo = String(destino) === String(n.padre);
        ns.splice(ns.indexOf(n), 1);
        n.padre = destino === undefined ? undefined : String(destino);
        ns.splice(hermana ? ns.indexOf(hermana) + (antes === undefined ? 1 : 0) : ns.length, 0, n);
        this.escribe(ns, por);
        if (mismo) this.arbol.anota({ tipo: 'movida', id: n.id, nombre: n.nombre, a: n.estado, ...(por === 'persona' && { yo: true }) });
        return this.tarea(id);
    }
    // anota(id, texto): añade una línea a la nota de la tarea. anota({ texto, ... }): un suceso suelto en la historia
    anota(id, texto, { por } = {}) {
        if (id && typeof id === 'object') { this.arbol.anota(id); return undefined; }
        const ns = this.lista(), n = this.halla(ns, id), t = String(texto ?? '').trim();
        if (!t) throw new PlanError('sin-texto', 'La nota está vacía.');
        n.nota = n.nota ? `${n.nota}\n${t}` : t;
        this.escribe(ns, por);
        this.arbol.anota({ tipo: 'nota', id: n.id, nombre: n.nombre, texto: `Nota en «${n.nombre}»: ${t}`, ...(por === 'persona' && { yo: true }) });
        return this.tarea(id);
    }
    // borra la tarea y lo que cuelga; devuelve cuántas se han ido
    borra(id, { por } = {}) {
        const ns = this.lista(), fuera = new Set([this.halla(ns, id).id]);
        ns.forEach((n) => fuera.has(n.padre) && fuera.add(n.id));
        this.escribe(ns.filter((n) => !fuera.has(n.id)), por);
        return fuera.size;
    }
    // --- sacar y meter ---
    exporta(formato = 'org') {
        const { nodos, sucesos, org } = this.doc();
        if (formato === 'org') return escribeOrg({ nodos, sucesos, org });
        if (formato === 'json') return JSON.stringify({ formato: 'pm-hilo', v: 1, nodos, sucesos, ...(org && { org }) }, null, 2);
        throw new PlanError('formato', `Formato «${formato}» desconocido: org o json.`);
    }
    // sustituye todo el árbol y su historia por lo que venga (org o JSON, texto u objeto)
    importa(entra, { por = 'codigo' } = {}) {
        this.exige();
        let doc = entra;
        if (typeof entra === 'string') {
            if (/^\s*[[{]/.test(entra)) { try { doc = JSON.parse(entra); } catch (e) { throw new PlanError('formato', 'El JSON no se puede leer: ' + e.message); } } else doc = leeOrg(entra);
        }
        if (Array.isArray(doc)) doc = { nodos: doc };
        if (!Array.isArray(doc?.nodos) || doc.nodos.some((n) => !n || n.id == null)) throw new PlanError('formato', 'Se esperaba una lista de tareas con id, o { nodos, sucesos }.');
        const nodos = canon(doc.nodos);
        this.puesto = true;
        this.por = por;
        this.aplica({ nodos, sucesos: doc.sucesos || [], plegados: [], org: doc.org });
        this.por = undefined;
        this.luego();
        return nodos.length;
    }
    // --- el pie: la memoria dice cómo va y, detrás de un botón, llevárselo ---
    pie() {
        this.estadoMem = atr(el('p', { hidden: true }), { role: 'status' });
        const caja = el('textarea', { rows: 6, readOnly: true, hidden: true });
        caja.setAttribute('aria-label', 'Cópialo a mano');
        const manda = async (formato, baja, boton) => {
            const texto = this.exporta(formato);
            if (baja) {
                const a = el('a', { href: URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' })), download: `${ficha(this.getAttribute('memoria') || 'plan')}.${formato}` });
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                return;
            }
            const antes = boton.textContent;
            try { await navigator.clipboard.writeText(texto); boton.textContent = 'Copiado'; caja.hidden = true; }
            catch { caja.value = texto; caja.hidden = false; caja.select(); }
            setTimeout(() => { boton.textContent = antes; }, 1500);
        };
        const botones = [['Copiar .org', 'org'], ['Copiar JSON', 'json'], ['Descargar .org', 'org', true], ['Descargar JSON', 'json', true]].map(([texto, formato, baja]) => {
            const b = el('button', { type: 'button', textContent: texto });
            b.onclick = () => manda(formato, baja, b);
            return b;
        });
        return atr(el('div', { className: 'pie' }, this.estadoMem, el('details', {}, el('summary', { textContent: 'Copiar o descargar' }), el('div', { className: 'llevar' }, ...botones), caja)), { part: 'pie' });
    }
    // árbol o panal (y lista, si es como empezó): cambia la vista, no lo elegido ni lo plegado
    selector() {
        this.botonesVista = [['lista', 'Lista'], ['', 'Árbol'], ['hexagonos', 'Panal']].map(([vista, texto]) => {
            const b = el('button', { type: 'button', onclick: () => (vista ? this.setAttribute('vista', vista) : this.removeAttribute('vista')) }, atr(el('i'), { 'aria-hidden': 'true' }), texto);
            b.dataset.vista = vista;
            b.hidden = vista === 'lista';
            return b;
        });
        return atr(el('div', { className: 'vistas' }, ...this.botonesVista), { role: 'group', 'aria-label': 'Vista', part: 'vistas' });
    }
    enseñada() {
        if (this.vistaLista && !this.vistaLista.hidden) return { tipo: 'lista', raiz: this.vistaLista.shadowRoot, el: this.vistaLista };
        if (this.vistaHex && !this.vistaHex.hidden) return { tipo: 'panal', raiz: this.vistaHex.shadowRoot, el: this.vistaHex };
        return { tipo: 'arbol', raiz: this.arbol.shadowRoot, el: this.arbol };
    }
    // cada tarea viaja desde su sitio en una vista hasta el de la otra; pulsar a mitad sale desde donde iba cada una
    cambiaVista() {
        const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const antes = quieto ? null : foto(this.enseñada());
        this.viaje.forEach((a) => a.cancel());
        this.viaje = [];
        this.capa.replaceChildren();
        this.viajando = true;
        this.ponVista();
        const ahora = this.enseñada();
        if (ahora.tipo !== 'arbol') ahora.el.pinta();
        const funde = (e, delay, duration = 320) => e && this.viaje.push(e.animate([{ opacity: 0 }, { opacity: 1 }], { duration, delay, fill: 'backwards' }));
        if (quieto) funde(ahora.el, 0, 120);
        else {
            const madres = new Map(this.arbol.nodos.map((n) => [n.id, n.padre ?? null]));
            // en el panal, con varias raíces hay un centro común que hace de madre de todas
            const madre = (id) => (madres.has(id) ? madres.get(id) : null);
            this.viaje = viaja(antes, foto(ahora), { madre, capa: this.capa });
            // lo que no es tarea (territorios, rayas, contadores) entra cuando ya van llegando
            const adornos = { panal: 'svg, .leyenda, .migas', arbol: '.k, .lado, .p, .barra, .quien, .det', lista: 'h3, form, .cuenta, .como, .pie' }[ahora.tipo];
            // solo los que se ven: en un árbol grande hay cientos
            [...ahora.raiz.querySelectorAll(adornos)].filter((e) => { const r = e.getBoundingClientRect(); return r.height && r.bottom > 0 && r.top < innerHeight; }).slice(0, 60).forEach((e) => funde(e, 250, 420));
        }
        const este = this.viaje;
        Promise.allSettled(este.map((a) => a.finished)).then(() => { if (este === this.viaje) { this.viajando = false; this.viaje = []; } });
    }
    // vista="lista": la misma memoria y la misma API, enseñadas como una lista para tachar
    ponVista() {
        const lista = this.getAttribute('vista') === 'lista';
        this.cabecera.hidden = this.rejilla.hidden = lista;
        if (lista) this.senal.hidden = true;
        if (lista && !this.vistaLista) {
            this.vistaLista = atr(el('pm-list'), { part: 'lista' });
            this.vistaLista.plan = this;
            this.rejilla.after(this.vistaLista);
        }
        if (this.vistaLista) this.vistaLista.hidden = !lista;
        const hex = this.getAttribute('vista') === 'hexagonos';
        if (hex && !this.vistaHex) {
            this.vistaHex = atr(el('pm-hexmap'), { part: 'hexagonos' });
            this.vistaHex.plan = this;
            this.arbol.after(this.vistaHex);
        }
        if (this.vistaHex) this.vistaHex.hidden = !hex;
        this.arbol.hidden = hex;
        this.rejilla.classList.toggle('ancha', hex);
        if (hex) this.panel('arbol', true);
        const vista = lista ? 'lista' : hex ? 'hexagonos' : '';
        this.botonesVista.forEach((b) => {
            b.setAttribute('aria-pressed', String(b.dataset.vista === vista));
            if (lista && b.dataset.vista === 'lista') b.hidden = false;
        });
        this.barra();
    }

    // --- señalar ---
    get elegida() { return this.sel; }
    busca(id) { return this.arbol.nodos.find((n) => n.id === String(id)); }
    toque(e) {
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
        this.pintaSenal();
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
    pintaSenal() {
        this.arbol.senala?.(this.sel);
        this.linea.marca = this.familia();
        if (this.sel === null) this.filtra(false);
        this.barra();
    }
    repasa() {
        const h = this.arbol.historial.length;
        this.cuantos.textContent = h ? String(h) : '';
        if (this.sel !== null && !this.busca(this.sel)) this.elige(null, 'datos');
        else if (this.sel !== null) this.pintaSenal();
    }
    barra() {
        const nodo = this.sel === null ? null : this.busca(this.sel);
        this.senal.hidden = !nodo || this.getAttribute('vista') === 'lista';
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
        this.acciones(nodo);
        // en el mapa la barra tapa: lo que no tiene nada que hacer, fuera
        this.ver.hidden = this.solo.hidden = !sucesos && this.getAttribute('vista') === 'hexagonos';
    }
    // en hexágonos no hay detalle dentro de la tarea: lo que se puede hacer con ella va en la barra
    acciones(nodo) {
        const hex = this.getAttribute('vista') === 'hexagonos';
        this.propios.hidden = !hex;
        if (!hex) return;
        const boton = (texto, f) => el('button', { type: 'button', textContent: texto, onclick: f });
        const cambia = (campos) => this.cambia(nodo.id, campos, { por: 'persona' });
        const estado = CORTO[nodo.estado] || nodo.estado;
        const cosas = [];
        if (nodo.pregunta && estado === 'te toca') cosas.push(el('span', { textContent: String(nodo.pregunta) }), ...(nodo.opciones?.length ? nodo.opciones : ['Sí', 'No']).map((o) => boton(String(o), () => cambia({ respuesta: String(o), estado: 'en marcha' }))));
        if (this.hasAttribute('editable')) cosas.push(boton(estado === 'hecho' ? 'Reabrir' : 'Hecho', () => cambia({ estado: estado === 'hecho' ? 'pendiente' : 'hecho' })));
        cosas.push(boton('Ver en el árbol', () => { this.removeAttribute('vista'); this.muestra(nodo.id); }));
        this.propios.replaceChildren(...cosas);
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
        if (k) try { localStorage.setItem('pm-hilo:' + k, JSON.stringify(Object.keys(this.paneles).filter((n) => this.paneles[n].cuerpo.hidden))); } catch { /* sin storage */ }
        this.emite('pliega', { panel: nombre, abierto });
    }
    recupera() {
        const k = this.getAttribute('recuerda');
        if (!k) return;
        try {
            const cerrados = JSON.parse(localStorage.getItem('pm-hilo:' + k)) || [];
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
    get muta$() { return this.flujo('muta'); }
}
define('pm-hilo', PmHilo);
