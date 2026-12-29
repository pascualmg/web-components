// <pm-hexmap>: el árbol visto como un mapa de hexágonos, para saber de un vistazo qué falta. Es la vista="hexagonos"
// del organismo: los mismos datos, lo elegido y lo plegado son los suyos, y dónde va cada uno lo dice core/hex-layout.js.
//
// En medio, la raíz; alrededor, sus hijas por orden de prioridad; cada rama, junto a su madre. El color y el signo son
// el estado (nunca solo el color), el tamaño y la intensidad son el nivel, y una madre se llena según lo que lleva hecho.
// Lo que no cabe (o está plegado) sale agrupado: tocarlo entra en esa rama.
// Teclado: flechas arriba y abajo, a la madre y a la primera hija; izquierda y derecha, entre hermanas; Inicio y Fin;
// Intro elige (y entra en un grupo); Retroceso o Escape, sale de la rama.
// Propiedad: .plan. Partes: ::part(mapa), ::part(migas), ::part(leyenda). Tokens: los de <pm-tree>.
import { define, sheet } from './core/dom.js';
import { coloca, TODO, VECINAS } from './core/hex-layout.js';
import { estadoLimpio, canon, esSeccion } from './core/plan-org.js';

const CLASE = { pendiente: 'pendiente', 'en marcha': 'marcha', 'en espera': 'espera', 'te toca': 'toca', hecho: 'hecho' };
// el signo acompaña siempre al color
const SIGNO = { pendiente: '○', 'en marcha': '▶\uFE0E', 'en espera': '❚❚', 'te toca': '?', hecho: '✓' };
const HEX = 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)';

const styles = sheet(`
:host { display: block; min-width: 0; font: 600 13px/1.15 var(--pm-font, system-ui, sans-serif); color: var(--pm-strong, #111); --surf: var(--pm-surface, #fff); }
:host([hidden]) { display: none; }
[hidden] { display: none !important; }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.migas { display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px; min-height: 44px; font-weight: 400; color: var(--pm-muted, #666); }
.migas button { min-height: 44px; padding: 0 6px; text-decoration: underline; text-underline-offset: 4px; }
.migas .volver { padding: 0 14px; margin-right: 6px; border: 1px solid var(--pm-border, #ccc); border-radius: 8px; text-decoration: none; color: var(--pm-strong, #111); }
.migas button:focus-visible { outline: 2px solid var(--pm-accent, #2f6fab); border-radius: 6px; }
.migas b { color: var(--pm-strong, #111); }
.mapa { position: relative; margin: 6px auto; isolation: isolate; }
.celda { position: absolute; width: var(--w); height: calc(var(--w) * 1.1547); }
svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; z-index: 1; pointer-events: none; }
polygon { fill: color-mix(in srgb, var(--pm-strong, #111) var(--t), var(--surf)); stroke: color-mix(in srgb, var(--pm-strong, #111) var(--t), var(--surf)); stroke-width: 1; }
.raya { stroke: color-mix(in srgb, var(--pm-strong, #111) 55%, var(--surf)); stroke-width: 2.5; stroke-linecap: round; }
.vena { stroke: color-mix(in srgb, var(--pm-strong, #111) 50%, var(--surf)); stroke-width: 5; stroke-linecap: round; }
.celda { z-index: 2; pointer-events: none; }
.celda:has(.toca), .celda:has([aria-selected=true]), .celda:has(:focus-visible) { z-index: 3; }
.hex { pointer-events: auto; position: absolute; inset: 0; transform: scale(var(--s)); --c: var(--pm-strong, #111); --p: 9%; --rim: 62%; --borde: 2.5px; touch-action: manipulation; transition: filter .15s; outline: 0; }
.borde, .dentro { position: absolute; clip-path: ${HEX}; }
.borde { inset: 0; background: color-mix(in srgb, var(--c) calc(var(--rim) * var(--n)), var(--surf)); }
.dentro { inset: var(--borde); background: color-mix(in srgb, var(--c) calc(var(--p) * var(--n)), var(--surf)); overflow: hidden; }
.lleno { position: absolute; inset: 0; background: color-mix(in srgb, var(--pm-good, #2d7d45) 38%, transparent); transform: translateY(var(--falta)); }
.efecto { position: absolute; inset: 0; pointer-events: none; }
.destello { clip-path: none; }
.destello::before, .eco { content: ''; position: absolute; inset: 0; clip-path: ${HEX}; }
.destello::before { background: var(--pm-good, #2d7d45); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; padding: 5px; }
.destello.ajeno::before { background: var(--pm-accent, #2f6fab); }
.quien { inset: auto; left: 50%; top: -6px; z-index: 6; max-width: 130px; padding: 3px 9px; border-radius: 99px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: var(--pm-strong, #111); color: var(--surf); font: 700 12px/1.3 var(--pm-font, system-ui, sans-serif); translate: -50% 0; opacity: 0; }
.voz { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.lleno::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 2px; background: var(--pm-good, #2d7d45); }
.txt { position: absolute; inset: 14% 5%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; text-align: center; }
.signo { font: 700 calc(var(--w) * .17)/1 system-ui, sans-serif; color: var(--sc, currentColor); }
.nombre { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--lineas); overflow: hidden; max-width: 100%; font-size: var(--letra); overflow-wrap: anywhere; hyphens: auto; }
.estrecho .txt { inset: 10% 3%; gap: 1px; }
.cuanto { font-size: 11px; font-weight: 400; font-variant-numeric: tabular-nums; }
.marcha { --c: var(--pm-accent, #2f6fab); --p: 34%; --rim: 100%; --borde: 4px; --sc: var(--pm-accent, #2f6fab); }
.espera { --c: var(--pm-muted, #666); --p: 30%; --rim: 90%; }
.espera .dentro { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) calc(30% * var(--n)), var(--surf)) 0 6px, color-mix(in srgb, var(--c) 7%, var(--surf)) 6px 12px); }
.toca { --c: var(--pm-bar, #d0214f); color: var(--surf); filter: drop-shadow(0 0 7px color-mix(in srgb, var(--pm-bar, #d0214f) 75%, transparent)); }
.toca .borde, .toca .dentro { background: var(--c); }
.toca .signo { font-size: calc(var(--w) * .28); }
.latido { position: absolute; inset: 0; clip-path: ${HEX}; background: #fff; opacity: 0; pointer-events: none; }
.toca .lleno { background: color-mix(in srgb, var(--surf) 25%, transparent); }
.hecho { --c: var(--pm-good, #2d7d45); --p: 10%; --rim: 45%; --borde: 2px; --sc: var(--pm-good, #2d7d45); color: var(--pm-muted, #666); }
.hecho .lleno { display: none; }
.hecho .nombre { font-weight: 400; }
.centro .dentro { inset: max(var(--borde), 4px); }
.centro .borde { background: color-mix(in srgb, var(--pm-strong, #111) 75%, var(--surf)); }
.toca.centro .borde { background: var(--c); }
.grupo .dentro::after { content: ''; position: absolute; inset: 4px; clip-path: ${HEX}; background: color-mix(in srgb, var(--pm-strong, #111) 45%, transparent); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; padding: 2px; pointer-events: none; }
.hex:hover .dentro { filter: brightness(1.08); }
.hex[aria-selected=true] { --borde: 5px; transform: scale(calc(var(--s) * 1.08)); }
.hex[aria-selected=true] .borde { background: var(--pm-strong, #111); }
.hex[aria-selected=true]:not(.toca) { filter: drop-shadow(0 0 6px color-mix(in srgb, var(--pm-strong, #111) 60%, transparent)); }
.hex:focus-visible { --borde: 5px; transform: scale(calc(var(--s) * 1.1)); }
.hex:focus-visible .borde { background: var(--pm-accent, #2f6fab); }
.hex.toca:focus-visible .borde { background: var(--pm-strong, #111); }
.aviso { position: absolute; top: 0; right: 4%; z-index: 4; min-width: 20px; height: 22px; display: grid; place-items: center; clip-path: ${HEX}; background: var(--pm-bar, #d0214f); color: var(--surf); font: 700 13px/1 system-ui, sans-serif; pointer-events: none; }
.leyenda { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px; margin: 14px 0 4px; padding: 0; list-style: none; font-size: 12px; font-weight: 400; color: var(--pm-muted, #666); }
.leyenda li { display: flex; align-items: center; gap: 5px; }
.leyenda .hex { position: relative; inset: auto; flex: none; width: 20px; height: 23px; transform: none; filter: none; animation: none; --n: 1; --borde: 2px; pointer-events: none; }
.leyenda .txt { inset: 0; }
.leyenda .signo { font-size: 10px; }
@media (prefers-reduced-motion: no-preference) { .latido { animation: llama 2.6s ease-in-out infinite; } @keyframes llama { 50% { opacity: .16; } } }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
@media (forced-colors: active) { .borde { background: CanvasText; } .dentro { background: Canvas; } [aria-selected=true] .borde, :focus-visible .borde { background: Highlight; } }
`);
const el = (t, props = {}, ...hijos) => { const n = Object.assign(document.createElement(t), props); n.append(...hijos); return n; };
const atr = (n, atributos) => { for (const [k, v] of Object.entries(atributos)) if (v !== undefined) n.setAttribute(k, v); return n; };
const svg = (t, atributos) => atr(document.createElementNS('http://www.w3.org/2000/svg', t), atributos);

export class PmHexmap extends HTMLElement {
    constructor() {
        super();
        const raiz = this.attachShadow({ mode: 'open' });
        raiz.adoptedStyleSheets = [styles];
        this.foco = null;
        this.desde = 0;
        this.camino = [];
        this.donde = new Map();
        this.celdas = [];
        this.estados = new Map();
        this.llenos = new Map();
        this.ajenos = new Set();
        this.voz = atr(el('p', { className: 'voz' }), { role: 'status' });
        this.ajeno = (e) => { if (e.detail.por === 'fuera') this.ajenos.add(e.detail.id); };
        this.migas = atr(el('nav', { className: 'migas', hidden: true }), { part: 'migas', 'aria-label': 'Dónde estás' });
        this.mapa = atr(el('div', { className: 'mapa' }), { part: 'mapa', role: 'tree', 'aria-label': 'Tareas en panal' });
        this.leyenda = atr(el('ul', { className: 'leyenda' }), { part: 'leyenda', 'aria-hidden': 'true' });
        raiz.append(this.migas, this.mapa, this.leyenda, this.voz);
        this.mapa.addEventListener('keydown', (e) => this.tecla(e));
        this.oye = () => this.luego();
        this.elegido = (e) => { if (e.detail.desde !== 'hexagonos' && e.detail.id !== null) this.asoma(e.detail.id); this.luego(); };
        this.medidor = new ResizeObserver(() => { const w = this.clientWidth; if (w && w !== this.anchura) this.pinta(); });
    }

    connectedCallback() {
        for (const t of ['datos', 'pliega']) this.plan?.addEventListener(t, this.oye);
        this.plan?.addEventListener('elige', this.elegido);
        this.plan?.addEventListener('muta', this.ajeno);
        this.medidor.observe(this);
        this.luego();
    }
    disconnectedCallback() {
        for (const t of ['datos', 'pliega']) this.plan?.removeEventListener(t, this.oye);
        this.plan?.removeEventListener('elige', this.elegido);
        this.plan?.removeEventListener('muta', this.ajeno);
        this.medidor.disconnect();
    }

    luego() { if (this.pendiente) return; this.pendiente = true; queueMicrotask(() => { this.pendiente = false; this.pinta(); }); }

    // --- entrar y salir de ramas ---
    entra(foco, desde = 0, conFoco) {
        this.camino.push({ foco: this.foco, desde: this.desde });
        this.foco = foco;
        this.desde = desde;
        this.donde.clear();
        this.pinta();
        if (conFoco) this.enfoca(this.celdas[desde ? 1 : 0]?.id);
    }
    sale(conFoco) {
        if (!this.camino.length) return false;
        const de = this.foco;
        Object.assign(this, this.camino.pop());
        this.donde.clear();
        this.pinta();
        if (conFoco) this.enfoca(de);
        return true;
    }
    // que la tarea elegida desde fuera se vea aquí
    asoma(id) {
        // escondido no se puede pintar: queda apuntado para cuando se enseñe
        if (!this.clientWidth) { this.porAsomar = id; return; }
        this.pinta();
        const se = () => this.celdas.some((c) => c.id === id);
        const n = this.por?.get(id);
        if (!n || se()) return;
        Object.assign(this, { camino: [], foco: null, desde: 0 });
        this.pinta();
        if (se()) return;
        Object.assign(this, { camino: [{ foco: null, desde: 0 }], foco: n.padre ?? null });
        this.pinta();
        for (let mas, i = 0; i < this.por.size && !se() && (mas = this.celdas.find((c) => c.mas)); i++) { this.desde = mas.desde; this.pinta(); }
    }

    // --- pintar ---
    // por tarea: hojas hechas y totales
    cuenta(nodos) {
        const hijas = new Map();
        nodos.forEach((n) => { const p = n.padre ?? TODO; if (!hijas.has(p)) hijas.set(p, []); hijas.get(p).push(n); });
        const sabe = new Map();
        const mira = (id, n) => {
            const hs = hijas.get(id) || [];
            const x = hs.length ? { hechas: 0, total: 0 } : esSeccion(n) ? { hechas: 0, total: 0 } : { hechas: n?.estado === 'hecho' ? 1 : 0, total: 1 };
            for (const h of hs) { const y = mira(h.id, h); x.hechas += y.hechas; x.total += y.total; }
            sabe.set(id, x);
            return x;
        };
        mira(TODO);
        return sabe;
    }

    pinta() {
        const W = this.clientWidth;
        if (!this.plan || !this.isConnected || !W) return;
        this.anchura = W;
        if (this.porAsomar !== undefined) {
            const id = this.porAsomar;
            this.porAsomar = undefined;
            this.asoma(id);
            return;
        }
        const a = this.plan.arbol;
        const orden = canon(a.nodos.filter((n) => !(a.nace && n.id === a.editando)));
        orden.forEach((n) => { n.estado = estadoLimpio(n.estado); });
        this.por = new Map(orden.map((n) => [n.id, n]));
        if (this.foco !== null && !this.por.has(this.foco)) Object.assign(this, { foco: null, desde: 0, camino: [] });
        const estrecho = W < 520;
        // la celda nunca baja de aquí: con la escala del último nivel aún quedan 44 px para el dedo
        const menor = estrecho ? 60 : 82, mayor = estrecho ? 112 : 124;
        const ancho = Math.max(1.5, Math.min(6, (W / menor - 1.15) / 2));
        const { celdas } = coloca(orden, { foco: this.foco, desde: this.desde, plegados: a.plegados, ancho, alto: estrecho ? 6 : 4, antes: this.donde });
        this.celdas = celdas;
        this.donde = new Map(celdas.map((c) => [c.id, { q: c.q, r: c.r }]));
        const xs = celdas.map((c) => c.q + c.r / 2), rs = celdas.map((c) => c.r);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), r0 = Math.min(...rs), r1 = Math.max(...rs);
        const w = Math.floor(Math.max(menor, Math.min(mayor, W / (x1 - x0 + 1.2))));
        const alto = w * 1.1547;
        const lugar = (c) => ({ x: (c.q + c.r / 2 - x0) * w + w * 0.085, y: (c.r - r0) * alto * 0.75 + w * 0.09 });
        const mapaW = (x1 - x0 + 1.17) * w, mapaH = (r1 - r0) * alto * 0.75 + alto + w * 0.18;

        // las celdas se reaprovechan: así una animación en marcha no se corta al repintar
        const hay = new Map([...this.mapa.querySelectorAll('.celda')].map((d) => [d.dataset.id, d]));
        const viejos = new Map([...hay].map(([id, d]) => [id, d.getBoundingClientRect()]));
        const conFoco = this.shadowRoot.activeElement?.closest?.('.celda')?.dataset.id;
        const sabe = this.cuenta(orden), sel = this.plan.elegida, porId = new Map(celdas.map((c) => [c.id, c]));
        const rama = (c) => { while (c.nivel > 1) c = porId.get(c.madre); return c; };
        const ramas = celdas.filter((c) => c.nivel === 1).map((c) => c.id);
        // debajo, el territorio de cada rama (con su frontera) y las venas que unen a cada tarea con los suyos
        const suelo = svg('g', {}), venas = svg('g', {}), rayas = svg('g', {}), botones = [];
        // el mismo lienzo siempre: su aparición no se corta al repintar
        const lienzo = (this.lienzo ||= svg('svg', { 'aria-hidden': 'true' }));
        atr(lienzo, { viewBox: `0 0 ${mapaW} ${mapaH}` }).replaceChildren();
        lienzo.append(suelo, rayas, venas);
        const en = new Map(celdas.map((c) => [c.q + ',' + c.r, c]));
        const medio = (c) => { const p = lugar(c); return [p.x + w / 2, p.y + alto / 2]; };
        const pico = [[0, -alto / 2], [w / 2, -alto / 4], [w / 2, alto / 4], [0, alto / 2], [-w / 2, alto / 4], [-w / 2, -alto / 4]];
        const enOrden = [], celebra = [];
        const baja = (id) => { enOrden.push(porId.get(id)); celdas.filter((h) => h.madre === id).forEach((h) => baja(h.id)); };
        baja(celdas[0].id);
        for (const c of enOrden) {
            const { x, y } = lugar(c);
            const n = this.por.get(c.id), s = c.mas ? null : sabe.get(c.id);
            const dentro = c.dentro.map((id) => this.por.get(id));
            const madre = c.madre !== null && porId.get(c.madre);
            if (madre) {
                const [cx, cy] = medio(c), suya = rama(c);
                const hexagono = svg('polygon', { points: pico.map(([px, py]) => `${cx + px},${cy + py}`).join(' ') });
                hexagono.style.setProperty('--t', `${[8, 15, 11][ramas.indexOf(suya.id) % 3]}%`);
                suelo.append(hexagono);
                // frontera: los lados que dan a otra rama o al vacío
                VECINAS.forEach(([dq, dr], lado) => {
                    const v = en.get((c.q + dq) + ',' + (c.r + dr));
                    if (v && v.madre !== null && rama(v) === suya) return;
                    const a = pico[(lado + 5) % 6], b = pico[lado];
                    rayas.append(svg('line', { class: 'raya', x1: cx + a[0], y1: cy + a[1], x2: cx + b[0], y2: cy + b[1] }));
                });
                const [jx, jy] = medio(porId.get(c.junto));
                venas.append(svg('line', { class: 'vena', x1: jx, y1: jy, x2: cx, y2: cy }));
            }
            let estado = c.mas ? (dentro.some((d) => d.estado === 'te toca') ? 'te toca' : dentro.every((d) => d.estado === 'hecho') ? 'hecho' : 'pendiente') : n ? n.estado : s.hechas === s.total && orden.length ? 'hecho' : 'pendiente';
            const nombre = c.mas ? `+${c.mas.length} más` : n ? n.nombre || 'Sin nombre' : 'Todo';
            const madreDeAlgo = !c.mas && (c.hijas > 0 || (c.id === TODO && orden.length > 0));
            const grupo = c.dentro.length > 0;
            // una madre con todo lo suyo hecho está hecha, aunque nadie la haya tachado
            if (madreDeAlgo && s.total && s.hechas === s.total && estado !== 'te toca') estado = 'hecho';
            const letra = w >= 100 ? 14 : w >= 74 ? 12.5 : 11;
            // una palabra que no cabe se corta con guion, no por donde caiga
            const cabe = Math.max(5, Math.floor((w * 0.86) / (letra * 0.6)));
            const escrito = nombre.split(' ').map((p) => (p.length > cabe ? p.slice(0, cabe - 1) + '\u00AD' + p.slice(cabe - 1) : p)).join(' ');
            const escondida = grupo && !c.mas && dentro.some((d) => d.estado === 'te toca');
            const texto = el('span', { className: 'txt' },
                atr(el('span', { className: 'signo', textContent: SIGNO[estado] }), { 'aria-hidden': 'true' }),
                el('span', { className: 'nombre', textContent: escrito }),
                // en pequeño no cabe el «3/7»: ya lo dice el llenado. De un grupo sí hace falta saber cuántas guarda
                ...(madreDeAlgo && w >= 74 ? [el('span', { className: 'cuanto', textContent: `${s.hechas}/${s.total}${grupo ? ' ▾' : ''}` })] : grupo && !c.mas ? [el('span', { className: 'cuanto', textContent: `+${c.dentro.length}` })] : []));
            const lleno = el('span', { className: 'lleno', hidden: !madreDeAlgo });
            const parte = madreDeAlgo && s.total ? s.hechas / s.total : 0;
            lleno.style.setProperty('--falta', `${100 * (1 - parte)}%`);
            const hermanas = celdas.filter((h) => h.madre === c.madre);
            const b = atr(el('button', { type: 'button', className: ['hex', CLASE[estado], c.madre === null ? 'centro' : '', grupo ? 'grupo' : ''].filter(Boolean).join(' ') },
                el('span', { className: 'borde' }), el('span', { className: 'dentro' }, lleno, texto), ...(estado === 'te toca' ? [el('span', { className: 'latido' })] : [])), {
                role: 'treeitem', tabindex: -1, title: nombre, lang: 'es',
                'aria-level': c.nivel + 1, 'aria-posinset': hermanas.indexOf(c) + 1, 'aria-setsize': hermanas.length,
                'aria-selected': String(c.id === sel && !c.mas),
                'aria-expanded': madreDeAlgo || c.mas ? String(!grupo) : undefined,
                'aria-label': [nombre, c.mas || c.id === TODO ? '' : estado, madreDeAlgo ? `${s.hechas} de ${s.total} hechas` : '', grupo ? `${c.dentro.length} dentro, Intro para entrar` : '', escondida ? 'dentro hay algo que te toca' : ''].filter(Boolean).join(', '),
            });
            const nivel = Math.min(3, c.nivel);
            b.style.setProperty('--s', [1.03, 0.95, 0.87, 0.8][nivel]);
            b.style.setProperty('--n', [1, 1, 0.72, 0.5][nivel]);
            b.style.setProperty('--letra', `${letra}px`);
            b.style.setProperty('--lineas', w >= 100 && !madreDeAlgo ? 3 : w < 74 && grupo ? 1 : 2);
            b.onclick = () => this.pica(c);
            const celda = hay.get(c.id) || el('div', { className: 'celda' });
            celda.replaceChildren(b, ...(escondida ? [atr(el('span', { className: 'aviso', textContent: '?' }), { 'aria-hidden': 'true' })] : []), ...celda.querySelectorAll(':scope > .efecto'));
            celda.dataset.id = c.id;
            celebra.push({ c, celda, estado, parte: madreDeAlgo ? parte : undefined, nombre });
            celda.style.cssText = `left:${x}px;top:${y}px`;
            botones.push(celda);
        }
        this.mapa.classList.toggle('estrecho', w < 74);
        this.mapa.style.cssText = `--w:${w}px;width:${mapaW}px;height:${mapaH}px`;
        this.mapa.replaceChildren(lienzo, ...botones);
        // una sola parada de tabulador
        const parada = botones.find((d) => d.dataset.id === conFoco) || botones.find((d) => d.dataset.id === sel) || botones[0];
        parada.firstChild.tabIndex = 0;
        if (conFoco !== undefined) parada.firstChild.focus({ preventScroll: true });
        this.desliza(viejos, botones);
        this.efectos(celebra, sel);
        this.pintaMigas();
        this.leyenda.replaceChildren(...['te toca', 'en marcha', 'en espera', 'pendiente', 'hecho'].filter((e) => orden.some((n) => n.estado === e)).map((e) =>
            el('li', {}, el('span', { className: 'hex ' + CLASE[e] }, el('span', { className: 'borde' }), el('span', { className: 'dentro' }, el('span', { className: 'txt' }, el('span', { className: 'signo', textContent: SIGNO[e] })))), e)));
    }

    // de donde estaba a donde va
    desliza(viejos, botones) {
        // recién enseñado (venía oculto) o a medio viaje desde otra vista: no hay de dónde deslizar
        if (!viejos.size || this.plan.viajando || [...viejos.values()].every((r) => !r.width) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const nuevos = botones.map((d) => [d, d.getBoundingClientRect()]);
        for (const [d, ahora] of nuevos) {
            const antes = viejos.get(d.dataset.id);
            if (!antes) { d.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); continue; }
            const dx = antes.left - ahora.left, dy = antes.top - ahora.top;
            if (Math.abs(dx) + Math.abs(dy) > 1) d.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
    }

    // lo que se acaba de hacer se celebra donde ha pasado; lo que ha tocado otra persona se señala con su nombre
    efectos(celdas) {
        const mueve = !this.plan.viajando && !matchMedia('(prefers-reduced-motion: reduce)').matches;
        const una = (celda, elemento, pasos, dura, mas) => {
            celda.append(elemento);
            const a = elemento.animate(pasos, { duration: dura, easing: 'ease-out', fill: 'both', ...mas });
            a.finished.then(() => elemento.remove(), () => elemento.remove());
        };
        const destello = (celda, clase = '') => una(celda, el('span', { className: 'efecto destello ' + clase }), [{ transform: 'scale(.9)', opacity: 1 }, { transform: 'scale(1.55)', opacity: 0 }], 650);
        for (const { c, celda, estado, parte } of celdas) {
            const era = this.estados.get(c.id), habia = this.llenos.get(c.id);
            if (mueve && era !== undefined && era !== estado && estado === 'hecho') {
                // el color que tenía se apaga, salta un aro y el ✓ entra de un brinco
                const eco = el('span', { className: 'efecto eco' });
                eco.style.background = era === 'te toca' ? 'var(--pm-bar, #d0214f)' : era === 'en marcha' ? 'var(--pm-accent, #2f6fab)' : 'var(--pm-strong, #111)';
                eco.style.transform = celda.firstChild.style.transform;
                una(celda, eco, [{ opacity: .7, transform: `scale(${celda.firstChild.style.getPropertyValue('--s')})` }, { opacity: 0, transform: 'scale(.5)' }], 550);
                destello(celda);
                celda.querySelector('.signo')?.animate([{ transform: 'scale(0)' }, { transform: 'scale(2.2)', offset: .55 }, { transform: 'none' }], { duration: 560, easing: 'ease-out' });
            }
            if (mueve && habia !== undefined && parte !== undefined && habia !== parte) {
                celda.querySelector('.lleno')?.animate([{ transform: `translateY(${100 * (1 - habia)}%)` }, { transform: `translateY(${100 * (1 - parte)}%)` }], { duration: 750, delay: 180, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
                if (parte > habia) celda.firstChild.animate([{ scale: 1 }, { scale: 1.09 }, { scale: 1 }], { duration: 420, delay: 300 });
            }
        }
        // de otra persona: un aro y su nombre sobre la celda (o sobre el grupo que la guarda), sin mover el foco
        const dicho = [];
        // lo primero que llega al abrir no lo ha tocado nadie delante de ti
        for (const id of this.estados.size ? this.ajenos : []) {
            const donde = celdas.find((x) => x.c.id === id) || celdas.find((x) => x.c.dentro.includes(id));
            if (!donde) continue;
            const suyo = this.plan.historial.filter((e) => String(e.id) === id && e.autor && Date.now() - new Date(e.cuando) < 120000).at(-1);
            const quien = suyo ? String(suyo.autor) : 'otra persona';
            donde.celda.querySelectorAll('.quien').forEach((x) => x.remove());
            if (mueve) destello(donde.celda, 'ajeno');
            una(donde.celda, atr(el('span', { className: 'efecto quien', textContent: quien }), { 'aria-hidden': 'true' }),
                mueve ? [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: .08 }, { opacity: 1, transform: 'none', offset: .85 }, { opacity: 0, transform: 'translateY(-6px)' }] : [{ opacity: 1 }, { opacity: 1 }], 3200);
            dicho.push(`${quien}: ${this.por.get(id)?.nombre ?? ''}`);
        }
        if (dicho.length) this.voz.textContent = dicho.join('. ');
        this.ajenos.clear();
        this.estados = new Map(celdas.map((x) => [x.c.id, x.estado]));
        this.llenos = new Map(celdas.filter((x) => x.parte !== undefined).map((x) => [x.c.id, x.parte]));
    }

    pintaMigas() {
        this.migas.hidden = !this.camino.length;
        if (!this.camino.length) return;
        const ruta = [];
        for (let n = this.por.get(this.foco); n; n = this.por.get(n.padre)) ruta.unshift(n);
        const volver = el('button', { type: 'button', className: 'volver', textContent: '‹ Volver', onclick: () => this.sale(true) });
        const salta = (id) => { Object.assign(this, { camino: [{ foco: null, desde: 0 }], foco: id, desde: 0 }); this.donde.clear(); this.pinta(); this.enfoca(this.celdas[0].id); };
        const pasos = ruta.slice(0, -1).flatMap((n) => [el('button', { type: 'button', textContent: n.nombre, onclick: () => salta(n.id) }), '›']);
        this.migas.replaceChildren(volver, ...pasos, el('b', { textContent: ruta.at(-1)?.nombre ?? 'Todo' }), ...(this.desde ? [el('span', { textContent: `(desde la ${this.desde + 1}.ª)` })] : []));
    }

    // --- tocar y teclado ---
    pica(c) {
        const teclado = this.shadowRoot.activeElement?.closest?.('.celda')?.dataset.id === c.id;
        if (c.mas) { this.entra(c.madre, c.desde, teclado); return; }
        this.plan.elige(c.id === TODO ? null : c.id, 'hexagonos');
        if (c.dentro.length) this.entra(c.id, 0, teclado);
        else this.pinta();
    }
    enfoca(id) {
        const todas = [...this.mapa.querySelectorAll('.celda')];
        const d = todas.find((x) => x.dataset.id === id) || todas[0];
        if (!d) return;
        todas.forEach((x) => { x.firstChild.tabIndex = x === d ? 0 : -1; });
        d.firstChild.focus();
    }
    tecla(e) {
        const id = e.target.closest('.celda')?.dataset.id, c = this.celdas.find((x) => x.id === id);
        if (!c) return;
        const hermanas = this.celdas.filter((x) => x.madre === c.madre), i = hermanas.indexOf(c);
        const hija = this.celdas.find((x) => x.madre === c.id);
        const flechas = { ArrowUp: c.madre, ArrowDown: hija?.id, ArrowLeft: hermanas[i - 1]?.id, ArrowRight: hermanas[i + 1]?.id, Home: this.celdas[0].id, End: [...this.mapa.querySelectorAll('.celda')].at(-1)?.dataset.id };
        if (Object.hasOwn(flechas, e.key)) {
            e.preventDefault();
            const va = flechas[e.key];
            if (va !== undefined && va !== null) this.enfoca(va);
            else if (e.key === 'ArrowDown' && c.dentro.length) this.pica(c);
            else if (e.key === 'ArrowUp') this.sale(true);
        } else if ((e.key === 'Backspace' || e.key === 'Escape') && this.sale(true)) {
            e.preventDefault();
            e.stopPropagation();
        }
    }
}
define('pm-hexmap', PmHexmap);
