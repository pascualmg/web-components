// <pm-tree>: un árbol de tareas para incrustar en cualquier página. Un solo fichero, sin dependencias.
//
//   <pm-tree compacto barra><script type="text/org">
//   * Mudanza
//   ** DONE Cajas
//   ** TOCA Furgoneta
//   </script></pm-tree>
//
// Los datos: el JSON o la lista de org o markdown de dentro, el atributo src (.json, .org o .md) o la propiedad .nodos.
// Por dentro es una lista plana, para cambiar una tarea sin reescribir el resto:
//   { id, nombre, padre?, orden?, estado?, nota?, pregunta?, opciones?: [texto], respuesta? }
//   estado: 'pendiente' (si no se dice) | 'en marcha' | 'en espera' | 'te toca' | 'hecho'; valen también R, S, T y ok.
//   Con «te toca» y «pregunta», quien mira contesta desde el árbol.
//   Opcionales: haz (qué se le pide), espera (a qué), que y sigue (textos), enlace y enlaceTexto,
//   quien (quién lleva la rama: en org, la etiqueta :@nombre:) y plegado (sale cerrada la primera vez).
// Atributos: editable · anadir (solo añadir tareas) · tema = noche | papel | terminal (sin él, hereda las --pm-* de la página).
//   compacto: una línea por tarea y el resto al picar (pensado para el móvil).
//   Con compacto: ordenable (subir y bajar entre hermanas) y comentable (contestar con tus palabras en cualquier tarea).
//   barra: arriba, lo que te toca y los botones de ordenar y añadir. recuerda="clave": lo abierto y plegado, en este navegador.
//   Campos extra en compacto: video (https o ruta relativa) y leida (la respuesta ya se ha leído).
// Desde código: .nodos (leer y poner), .pon({ id, ... }), .quita(id), .primera() (la primera «te toca»), .muestra(id),
//   .di(id, texto) (aviso bajo la tarea), .aTexto() (lista de markdown que vuelve a entrar), .estado ({ nodos, plegados }),
//   .injerta(padre, nodos, prefijo) (colgar el árbol de otro de una tarea) y customElements.get('pm-tree').desdeTexto(org o markdown).
//   .pliegaTodo(id?) y .despliegaTodo(id?): todo el árbol, o la rama que cuelga de id. .senala(id | null): la deja marcada.
// Eventos: 'cambio' { tipo: 'crear' | 'editar' | 'mover' | 'quitar' | 'responder', nodo, nodos } (lo que hace quien mira),
//   'datos' (la lista, cada vez que cambia), 'evento' (un suceso para la línea de tiempo), 'abre', 'pliega' y 'fallo'.
//   De plegar o desplegar todo sale un solo 'pliega' { id (o null), abierto, todo: true }.
// Como flujos: .cambios$, .nodos$, .toca$ y .eventos$ (guarda lo pasado y lo repite al que se conecta, como un
//   ReplaySubject), con subscribe, map, filter y distinct. Valen para RxJS con from(). Lo que ha pasado: .historial,
//   .anota({ texto }) para añadir, y <pm-timeline de="id-del-árbol"> para verlo.
//   .restaura(nodos, historial) repone un estado guardado sin contarlo como cambio; .tope = cuántos sucesos recuerda (200).
// No guarda tareas: escucha 'cambio' y guárdalas donde quieras, o envuélvelo en <pm-persist> o en <pm-tree-claude>.
// Los datos entran como texto, nunca como HTML.
(() => {
const ESTADOS = ['pendiente', 'en marcha', 'en espera', 'te toca', 'hecho'], CORTO = { R: 'en marcha', S: 'en espera', T: 'te toca', ok: 'hecho' }, CLASE = { 'en marcha': 'marcha', 'en espera': 'espera', 'te toca': 'toca' };
const MARCA = { ' ': 'pendiente', '-': 'en marcha', '?': 'te toca', x: 'hecho', X: 'hecho' }, SIGNO = { 'en marcha': '-', 'te toca': '?', hecho: 'x' };
const PALABRA = { TODO: 'pendiente', NEXT: 'en marcha', DOING: 'en marcha', STARTED: 'en marcha', WAITING: 'en espera', WAIT: 'en espera', HOLD: 'en espera', TOCA: 'te toca', DONE: 'hecho' };
const estado = n => { const e = CORTO[n.estado] || n.estado; return ESTADOS.includes(e) ? e : 'pendiente'; };
const ficha = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'tarea';

// un observable pequeño: lo justo para encadenar, y compatible con RxJS y compañía
class Flujo {
  constructor(alta) { this.alta = alta; }
  subscribe(o) { const next = typeof o === 'function' ? o : o?.next?.bind(o); let vivo = true, baja = null;
    const s = { unsubscribe() { if (!vivo) return; vivo = false; baja?.(); }, get closed() { return !vivo; } };
    baja = this.alta(v => { if (vivo) next?.(v); }); if (!vivo) baja(); return s; }
  tubo(f) { return new Flujo(sale => { const s = this.subscribe(f(sale)); return () => s.unsubscribe(); }); }
  map(f) { return this.tubo(sale => v => sale(f(v))); }
  filter(p) { return this.tubo(sale => v => { if (p(v)) sale(v); }); }
  distinct(clave = v => v) { return this.tubo(sale => { let antes; return v => { const c = JSON.stringify(clave(v)) ?? ''; if (c !== antes) { antes = c; sale(v); } }; }); }
  ['@@observable']() { return this; }
}
if (Symbol.observable) Flujo.prototype[Symbol.observable] = function () { return this; };

const css = `:host{display:block;container-type:inline-size;--f:var(--pm-surface,#fff);--t:var(--pm-text,#444);--s:var(--pm-strong,#111);--m:var(--pm-muted,#666);--l:var(--pm-border,#ccc);--a:var(--pm-accent,#2f6fab);--b:var(--pm-good,#2d7d45);--o:var(--pm-bar,#d0214f);color:var(--t);font:400 16px/1.4 var(--pm-font,system-ui,sans-serif)}
:host([tema=noche]){--f:#1b1922;--t:#c9c7d1;--s:#f5f3fa;--m:#9a96a8;--l:#4a4658;--a:#7cb0ea;--b:#7fc98b;--o:#f2b84b}:host([tema=papel]){--f:#fbf8ef;--t:#4b4750;--s:#1d1a22;--m:#716b78;--l:#cfc8bb;--a:#2f6fab;--b:#2d7d45;--o:#d0214f}:host([tema=terminal]){--f:#0b110c;--t:#a9c4ae;--s:#e2f7e5;--m:#7c9a82;--l:#2b4a32;--a:#e3b95b;--b:#6fd584;--o:#e77f62;font-family:ui-monospace,monospace}
:host([tema]){background:var(--f);padding:20px;border-radius:14px}:host([hidden]){display:none}*{box-sizing:border-box}ul{list-style:none;margin:0;padding:0}ul ul{padding-left:30px}
li{position:relative}ul ul>li::before{content:'';position:absolute;left:-19px;top:0;height:22px;width:15px;border:solid var(--l);border-width:0 0 2px 2px;border-radius:0 0 0 8px}ul ul>li:not(:last-child)::after{content:'';position:absolute;left:-19px;top:0;bottom:0;width:2px;background:var(--l)}
.fila{display:flex;align-items:flex-start;gap:6px;min-height:44px;padding:4px 0}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}button:focus-visible,input:focus-visible{outline:2px solid var(--a);outline-offset:1px;border-radius:5px}
.e{flex:none;width:30px;height:36px;display:grid;place-items:center}.e i{width:20px;height:23px;background:var(--m);clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);display:grid;place-items:center;transition:background .2s}.e i::after{content:'';width:14px;height:16px;background:var(--f);clip-path:inherit}
.marcha>.fila .e i{background:var(--a)}.marcha>.fila .e i::after{width:10px;height:11px}.espera>.fila .e i::after{content:'';width:10px;height:3px;clip-path:none;background:var(--f)}a{color:var(--a);font-size:14px}.toca>.fila .e i{background:var(--o)}.toca>.fila .e i::after{content:'?';width:auto;height:auto;background:none;clip-path:none;color:var(--f);font:700 13px/1 system-ui,sans-serif}.hecho>.fila .e i{background:var(--b)}.hecho>.fila .e i::after{width:10px;height:8px;clip-path:polygon(0 50%,18% 32%,40% 60%,82% 0,100% 18%,40% 100%)}
.c{flex:1;min-width:0;padding-top:6px}.n{text-align:left;color:var(--s);overflow-wrap:anywhere}.raiz>.fila .n{font-size:19px;font-weight:600}.hecho>.fila .n{color:var(--m);text-decoration:line-through}.k{margin-left:8px;font-size:14px;color:var(--m);white-space:nowrap}.nota,.r{margin:2px 0 0;font-size:14px;color:var(--m)}.r b{color:var(--b);font-weight:600}
.q{margin:6px 0 8px;padding:12px 14px;border-left:4px solid var(--o)}.q p{margin:0 0 10px;color:var(--s)}.q div{display:flex;flex-wrap:wrap;gap:8px}.q button,.mas{border:1px solid var(--l);border-radius:8px;padding:8px 14px;color:var(--s)}.q button:hover,.mas:hover{border-color:var(--a)}
.p{flex:none;width:28px;height:36px;color:var(--m)}.p::before{content:'';display:inline-block;width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg);transition:transform .2s}.p[aria-expanded=false]::before{transform:rotate(-45deg)}
.h{flex:none;display:flex;opacity:0;transition:opacity .15s}.fila:hover .h,.fila:focus-within .h{opacity:1}.h button{width:34px;height:36px;font-size:20px;color:var(--m)}.h button:hover{color:var(--s)}@media(hover:none){.h{opacity:1}}
input{width:100%;font:inherit;font-size:16px;color:var(--s);background:transparent;border:0;border-bottom:2px solid var(--a);padding:2px 0;border-radius:0}.mas{margin-top:12px}.ayuda{margin:10px 0 0;font-size:14px;color:var(--m)}@container(max-width:460px){ul ul{padding-left:20px}ul ul>li::before{left:-11px;width:9px}ul ul>li:not(:last-child)::after{left:-11px}.ayuda.teclas{display:none}}:host([compacto]) .fila{align-items:center}:host([compacto]) .fila{cursor:pointer}:host([compacto]) .c{padding:0}:host([compacto]) .n{display:block;width:100%;min-height:40px}:host([compacto]) input{min-height:40px}
.lado{flex:none;max-width:38%;text-align:right;font-size:13px;line-height:1.25;color:var(--m)}.lado.pide{background:var(--o);color:var(--f);font-weight:700;border-radius:6px;padding:4px 9px}
.quien{display:inline-block;vertical-align:1px;margin-left:8px;border:1px solid var(--l);border-radius:999px;padding:0 8px;font-size:12px;font-weight:400;line-height:18px;color:var(--m);white-space:nowrap}
.o{flex:none;display:flex;gap:5px}.o button{width:34px;height:42px;border:1px solid var(--l);border-radius:8px;font-size:11px;color:var(--s)}.o button:disabled{opacity:.22}:host([ordenable]) .lado,:host([ordenable]) .k,:host([ordenable]) .quien{display:none}
.barra{display:grid;gap:10px;margin:0 0 14px}.barra:empty{display:none}.toca-ya{display:grid;gap:2px;width:100%;text-align:left;padding:12px 14px;border-radius:12px;background:var(--o);color:var(--f);font-weight:600}.toca-ya b{font-size:12px;letter-spacing:.06em;text-transform:uppercase}.acciones{display:flex;gap:8px;justify-content:flex-end}.acciones:empty{display:none}.acciones button{border:1px solid var(--l);border-radius:8px;padding:0 14px;min-height:44px;color:var(--s)}.acciones button[aria-pressed=true]{background:var(--s);color:var(--f)}
.det{display:grid;gap:11px;margin:2px 0 14px;padding:14px;border-radius:12px;background:var(--pm-fill,rgba(127,127,127,.14))}.det p{margin:0}.det .preg{color:var(--s);font-weight:600}.det .nota,.det .dicho{font-size:14px;color:var(--m)}.det .dicho{color:var(--b)}
.ops{display:flex;flex-wrap:wrap;gap:8px}.ops button,.envia{border:1px solid var(--l);border-radius:8px;padding:10px 14px;min-height:44px;color:var(--s)}.ops button[aria-pressed=true]{background:var(--o);border-color:var(--o);color:var(--f);font-weight:700}.envia{justify-self:start}
textarea{width:100%;font:inherit;font-size:16px;color:var(--s);background:transparent;border:1px solid var(--l);border-radius:8px;padding:10px;resize:vertical}textarea:focus-visible{outline:2px solid var(--a)}video{display:block;width:100%;max-height:70vh;border-radius:8px;background:#000}
:host([compacto]) .marcha>.fila .e i{animation:late 2.4s ease-in-out infinite}@keyframes late{50%{opacity:.45}}.det.entra{animation:entra .22s ease-out}@keyframes entra{from{opacity:0;transform:translateY(-6px)}}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
.senalada>.fila{background:var(--pm-fill,rgba(127,127,127,.14));box-shadow:inset 3px 0 0 var(--a);border-radius:6px}`;
const el = (t, c, ...h) => { const n = document.createElement(t); if (c) n.className = c; n.append(...h.filter(x => x != null && x !== '')); return n; };
const boton = (c, texto, nombre, f) => { const b = el('button', c, texto); b.type = 'button'; if (nombre) { b.setAttribute('aria-label', nombre); b.title = nombre; } b.onclick = f; return b; };
class PmTree extends HTMLElement {
  static observedAttributes = ['editable', 'anadir', 'compacto', 'ordenable', 'comentable', 'barra', 'src'];
  // de una lista de org o de markdown a tareas: las estrellas o la sangría dicen quién cuelga de quién
  static desdeTexto(texto) {
    const nodos = [], pila = [], usados = new Set(); let bloque = false;
    const lineas = String(texto ?? '').split(/\r?\n/), sangria = Math.min(...lineas.filter(l => l.trim()).map(l => l.match(/^[ \t]*/)[0].length));
    for (const cruda of lineas) { const linea = cruda.slice(sangria);
      const b = /^\s*(```|#\+begin_|#\+end_)/i.exec(linea); if (b) { bloque = b[1] === '```' ? !bloque : b[1].toLowerCase() === '#+begin_'; continue; } if (bloque) continue;
      const titular = /^(\*+)[ \t]+(.+)$/.exec(linea), m = titular || /^([ \t]*)(?:[-+*]|\d+[.)])[ \t]+(.+)$/.exec(linea); if (!m) continue;
      const nivel = titular ? m[1].length : 100 + m[1].length; let t = m[2].trim(), est = 'pendiente', c;
      if ((c = /^\[([ xX?-])\](?:[ \t]+|$)/.exec(t))) { est = MARCA[c[1]]; t = t.slice(c[0].length); }
      if ((c = /^([A-Z]+)(?:[ \t]+|$)/.exec(t)) && Object.hasOwn(PALABRA, c[1])) { est = PALABRA[c[1]]; t = t.slice(c[0].length); }
      t = t.replace(/^\[#[A-Z]\][ \t]*/, '').replace(/[ \t]*\[(\d*\/\d*|\d*%)\]/g, '');
      const marcas = titular && /[ \t]+:([\p{L}\d_@#%:-]+):[ \t]*$/u.exec(t), quien = marcas && marcas[1].split(':').find(x => x.startsWith('@'))?.slice(1); if (marcas) t = t.slice(0, marcas.index); t = t.trim(); if (!t) continue;
      const base = ficha(t); let id = base; for (let k = 2; usados.has(id); k++) id = `${base}-${k}`; usados.add(id);
      while (pila.length && pila.at(-1).nivel >= nivel) pila.pop();
      nodos.push({ id, padre: pila.at(-1)?.id, nombre: t, estado: est, ...(quien && { quien }) }); pila.push({ id, nivel });
    }
    return nodos;
  }
  constructor() { super(); this.attachShadow({ mode: 'open' }); this.lista = []; this.plegados = new Set(); this.abierto = null; this.borradores = new Map(); this.avisos = new Map(); this.videos = new Map(); this.conocidos = new Set(); this.hechos = []; this.foto = null; this.sucedidos = 0; }
  connectedCallback() { this.vivo = true; this.recupera();
    if (this.getAttribute('src')) this.carga(this.getAttribute('src'));
    else if (!this.puesto) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => this.lee(), { once: true }); else this.lee(); }
    this.pinta(); }
  disconnectedCallback() { this.vivo = false; }
  attributeChangedCallback(nombre, antes, ahora) { if (!this.vivo || antes === ahora) return; if (nombre === 'src') { if (ahora) this.carga(ahora); return; } this.pinta(); }
  lee() { const s = this.querySelector(':scope > script[type="application/json"], :scope > script[type="text/org"], :scope > script[type="text/markdown"]'); if (!s || this.puesto) return;
    try { this.nodos = s.type === 'application/json' ? JSON.parse(s.textContent) : PmTree.desdeTexto(s.textContent); } catch (e) { console.error('pm-tree: los datos de dentro no valen', e); } }
  async carga(url) { try { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); const t = await r.text(); if (url !== this.getAttribute('src')) return;
      if (/\.(org|md|markdown)([?#]|$)/i.test(url)) this.nodos = PmTree.desdeTexto(t); else { const j = JSON.parse(t); this.nodos = Array.isArray(j) ? j : j.nodos; } }
    catch (e) { console.error('pm-tree: no puedo leer ' + url, e); this.emite('fallo', { src: url }); } }
  // lo abierto, lo plegado y lo que ha pasado, para la próxima visita (las tareas, no: esas vienen de su sitio)
  recupera() { const k = this.getAttribute('recuerda'); if (!k || this.recordado === k) return; this.recordado = k; try { const g = JSON.parse(localStorage.getItem('pm-tree:' + k)); if (g) { this.abierto = g.abierto ?? null; this.plegados = new Set((g.plegados || []).map(String)); this.conocidos = new Set(g.vistos || []); this.foto = g.foto || null; this.hechos = g.hechos || []; } } catch {} if (this.puesto) { this.estrena(); this.revisa(); } }
  // una tarea con «plegado» sale cerrada la primera vez; después manda quien mira
  estrena() { this.lista.forEach(n => { if (n.plegado && !this.conocidos.has(n.id)) this.plegados.add(n.id); this.conocidos.add(n.id); }); }
  apunta() { const k = this.getAttribute('recuerda'); if (k && this.recordado === k) try { localStorage.setItem('pm-tree:' + k, JSON.stringify({ abierto: this.abierto, plegados: [...this.plegados], vistos: [...this.conocidos], foto: this.foto, hechos: this.hechos.slice(-100) })); } catch {} }
  // --- lo que va pasando ---
  // el retrato es lo que se compara entre una vez y la siguiente; la tarea que aún se está escribiendo no sale
  retrato() { return Object.fromEntries(this.lista.filter(n => !(this.nace && n.id === this.editando)).map(n => [n.id, [estado(n), n.nombre || '', n.padre ?? '', String(n.respuesta ?? '')]])); }
  // vale igual para lo que toca quien mira y para lo que llega de fuera (otra sesión, el fichero, la base de datos)
  revisa(yo = this.miMano) { if (!this.lista.length && !yo) return; const antes = this.foto, ahora = this.retrato(); this.foto = ahora;
    if (antes) { const apunte = (tipo, id, x) => this.anota({ tipo, id, nombre: (ahora[id] || antes[id])[1], ...x, ...(yo && { yo: true }) });
      for (const [id, [est, nombre, padre, resp]] of Object.entries(ahora)) { const a = antes[id];
        if (!a) { apunte('nueva', id, { a: est }); continue; }
        if (resp && resp !== a[3]) apunte('respuesta', id, { a: est, texto: resp }); else if (est !== a[0]) apunte('estado', id, { de: a[0], a: est });
        if (nombre !== a[1]) apunte('nombre', id, { de: a[1], a: est }); if (padre !== a[2]) apunte('movida', id, { a: est }); }
      for (const id in antes) if (!(id in ahora)) apunte('quitada', id, { a: antes[id][0] }); }
    this.apunta(); }
  anota(e) { if (e.clave && this.hechos.some(x => x.clave === e.clave)) return; const ev = { cuando: Date.now(), ...(e.yo && this.autor && { autor: this.autor }), ...e }; this.hechos.push(ev); if (this.hechos.length > (this.tope || 200)) this.hechos.shift(); this.sucedidos++; this.apunta(); this.emite('evento', structuredClone(ev)); }
  get historial() { return structuredClone(this.hechos); }
  // tareas y pasado tal como estaban guardados: se enseñan sin contar como cambios
  restaura(ns, hechos = []) { this.hechos = structuredClone(hechos); this.foto = null; this.nodos = ns; this.foto = this.retrato(); this.apunta(); }
  get nodos() { return structuredClone(this.lista); }
  set nodos(ns) { this.puesto = true; const vistos = new Set(), escrita = this.nace && this.editando != null ? this.busca(this.editando) : null;
    this.lista = (Array.isArray(ns) ? ns : []).filter(n => n && n.id != null && !vistos.has(String(n.id)) && vistos.add(String(n.id))).map(n => ({ ...n, id: String(n.id), padre: n.padre == null ? undefined : String(n.padre) }));
    if (escrita && !this.busca(escrita.id)) this.lista.push(escrita);
    this.lista.forEach(n => { const paso = new Set([n.id]); let p = n; while (p?.padre != null) { const s = this.busca(p.padre); if (!s || paso.has(s.id)) { p.padre = undefined; break; } paso.add(s.id); p = s; } }); this.estrena(); this.pinta(); this.publica(); this.revisa(); }
  get estado() { return { nodos: this.nodos, plegados: [...this.plegados] }; }
  set estado(e) { this.plegados = new Set((e?.plegados || []).map(String)); this.nodos = e?.nodos; }
  get data() { return this.nodos; }
  set data(ns) { this.nodos = ns; }
  get edicion() { return this.hasAttribute('editable') || this.hasAttribute('anadir'); }
  // --- flujos ---
  oye(tipo, sale) { const f = e => sale(e.detail); this.addEventListener(tipo, f); return () => this.removeEventListener(tipo, f); }
  get cambios$() { return new Flujo(sale => this.oye('cambio', sale)); }
  get nodos$() { return new Flujo(sale => { const baja = this.oye('datos', sale); sale(this.nodos); return baja; }).distinct(); }
  get toca$() { return this.nodos$.map(() => { const n = this.primera(); return n ? structuredClone(n) : null; }).distinct(n => n?.id ?? null); }
  // como un ReplaySubject: primero lo que ya había pasado y después lo que pase
  get eventos$() { return new Flujo(sale => { const antes = this.historial, baja = this.oye('evento', sale); antes.forEach(sale); return baja; }); }
  publica() { this.dispatchEvent(new CustomEvent('datos', { detail: this.nodos })); }
  busca(id) { return this.lista.find(n => n.id === String(id)); }
  hijos(id) { return this.lista.filter(n => n.padre === id).map((n, i) => [n, n.orden ?? i]).sort((a, b) => a[1] - b[1]).map(x => x[0]); }
  hojas(n) { const h = this.hijos(n.id); return h.length ? h.flatMap(x => this.hojas(x)) : n.seccion && estado(n) === 'pendiente' ? [] : [n]; }
  pon(n) { const v = this.busca(n.id); this.nodos = v ? this.lista.map(x => x === v ? { ...x, ...n } : x) : [...this.lista, n]; }
  quita(id) { const fuera = new Set([String(id)]); for (let k = 0; k !== fuera.size;) { k = fuera.size; this.lista.forEach(n => fuera.has(n.padre) && fuera.add(n.id)); } this.nodos = this.lista.filter(n => !fuera.has(n.id)); }
  // colgar de una tarea otra lista (el árbol de otra sesión, otro fichero): sus ids llevan prefijo para no chocar y repetirlo la sustituye
  injerta(padre, nodos, prefijo = padre ?? 'rama') { const p = prefijo + ':', base = padre == null ? undefined : String(padre);
    this.nodos = [...this.lista.filter(n => !n.id.startsWith(p)), ...(nodos || []).map(n => ({ ...n, id: p + n.id, padre: n.padre == null ? base : p + n.padre }))]; }
  aTexto() { const sale = (id, h) => this.hijos(id).flatMap(n => { const e = estado(n); return [`${'  '.repeat(h)}- [${SIGNO[e] || ' '}] ${e === 'en espera' ? 'WAITING ' : ''}${n.nombre || 'Sin nombre'}`, ...sale(n.id, h + 1)]; }); return sale(undefined, 0).join('\n'); }
  emite(tipo, detail) { this.dispatchEvent(new CustomEvent(tipo, { bubbles: true, composed: true, detail })); }
  avisa(tipo, nodo) { const antes = this.sucedidos; this.revisa(true); if (tipo === 'mover' && this.sucedidos === antes) this.anota({ tipo: 'movida', id: nodo.id, nombre: nodo.nombre, a: estado(nodo), yo: true });
    this.emite('cambio', { tipo, nodo: structuredClone(nodo), nodos: this.nodos }); this.publica(); }
  // --- cambiar tareas ---
  ordena(ns) { ns.forEach((n, i) => { n.orden = i; }); }
  nueva(padre, tras) { const n = { id: crypto.randomUUID?.() || String(Math.random()).slice(2), padre, nombre: '', estado: 'pendiente', ...(!this.hasAttribute('editable') && { mio: true }) }, h = this.hijos(padre);
    // detrás de otra hay que renumerar las hermanas; al final basta con darle el número siguiente, sin tocar a nadie
    if (tras) { h.splice(h.indexOf(tras) + 1, 0, n); this.ordena(h); } else n.orden = Math.max(-1, ...h.map((x, i) => x.orden ?? i)) + 1;
    this.lista.push(n); this.plegados.delete(padre); this.edita(n, true); }
  edita(n, nace) { this.editando = n.id; this.nace = !!nace; this.pinta(); const i = this.shadowRoot.querySelector('input'); i?.focus(); i?.select(); }
  acaba(n, texto, sigue) { if (this.editando !== n.id) return; this.editando = null; const nace = this.nace, t = texto.trim(); this.nace = false;
    if (!t) { if (nace) this.quita(n.id); else this.pinta(); return; }
    const cambia = t !== n.nombre; n.nombre = t; if (nace || cambia) this.avisa(nace ? 'crear' : 'editar', n); if (sigue) this.nueva(n.padre, n); else this.pinta(); }
  borra(n) { const copia = { ...n }; if (this.abierto === n.id) this.abierto = null; this.miMano = true; this.quita(n.id); this.miMano = false; this.avisa('quitar', copia); }
  mueve(n, tecla) { const h = this.hijos(n.padre), i = h.indexOf(n);
    if (tecla === 'dentro') { if (!i) return; const p = h[i - 1]; n.padre = p.id; this.ordena([...this.hijos(p.id).filter(x => x !== n), n]); this.plegados.delete(p.id); }
    else if (tecla === 'fuera') { const p = this.busca(n.padre); if (!p) return; n.padre = p.padre; const a = this.hijos(p.padre).filter(x => x !== n); a.splice(a.indexOf(p) + 1, 0, n); this.ordena(a); }
    else { const j = i + tecla; if (j < 0 || j >= h.length) return; [h[i], h[j]] = [h[j], h[i]]; this.ordena(h); }
    return true; }
  // --- piezas ---
  punto(est) { const e = el('span', 'e', el('i')); e.setAttribute('role', 'img'); e.setAttribute('aria-label', est); return e; }
  marca(n, est, nombre) { return boton('e', el('i'), `${nombre}: ${est}. Cambiar`, () => { n.estado = ESTADOS[(ESTADOS.indexOf(est) + 1) % 5]; if (n.estado === 'te toca' && !n.pregunta) n.estado = 'hecho'; if (n.estado === 'te toca') delete n.respuesta; this.avisa('editar', n); this.pinta(['.e', n.id]); }); }
  campo(n) { const i = el('input'); i.value = n.nombre; i.setAttribute('aria-label', 'Nombre de la tarea'); i.placeholder = 'Nueva tarea';
    i.onkeydown = k => { const mv = k.key === 'Tab' ? (k.shiftKey ? 'fuera' : 'dentro') : k.altKey && k.key === 'ArrowUp' ? -1 : k.altKey && k.key === 'ArrowDown' ? 1 : null;
      if (k.key === 'Enter') { k.preventDefault(); this.acaba(n, i.value, !this.hasAttribute('compacto') && !!i.value.trim()); } else if (k.key === 'Escape') { k.stopPropagation(); this.acaba(n, this.nace ? '' : n.nombre); this.foco(['.n', n.id]); }
      else if (mv != null) { const v = i.value, pos = i.selectionStart; if (!this.mueve(n, mv)) return; k.preventDefault(); this.moviendo = true; this.pinta(); this.moviendo = false; const j = this.shadowRoot.querySelector('input'); j.value = v; j.focus(); j.setSelectionRange(pos, pos); if (!this.nace) this.avisa('mover', n); } };
    i.onblur = () => { if (!this.moviendo && !this.pintando) this.acaba(n, i.value); }; return i; }
  enlace(n) { if (!(this.soloHttps ? /^https:\/\// : /^https?:\/\//).test(n.enlace || '')) return null; const a = el('a', '', n.enlaceTexto || 'Abrir'); a.href = n.enlace; a.target = '_blank'; a.rel = 'noopener'; return a; }
  fila(n, nivel) {
    const hs = this.hijos(n.id), est = estado(n), hojas = hs.length ? this.hojas(n) : [], edit = this.hasAttribute('editable'), nombre = n.nombre || 'Sin nombre';
    const li = el('li', [CLASE[est] || est, nivel ? '' : 'raiz'].join(' ').trim()); li.dataset.id = n.id;
    const e = edit ? this.marca(n, est, nombre) : this.punto(est);
    const c = el('div', 'c');
    if (this.editando === n.id) c.append(this.campo(n));
    else { c.append(edit ? boton('n', nombre, 'Cambiar el nombre: ' + nombre, () => this.edita(n)) : el('span', 'n', nombre)); if (hojas.length) c.append(el('span', 'k', `${hojas.filter(x => estado(x) === 'hecho').length} de ${hojas.length}`)); const m = this.mano(n); if (m) c.append(m); }
    [n.nota, n.que, est === 'en espera' && (n.espera ? 'Espera: ' + n.espera : 'En espera'), n.sigue && 'Sigue: ' + n.sigue].filter(Boolean).forEach(t => c.append(el('p', 'nota', String(t))));
    const a = this.enlace(n); if (a) c.append(a);
    if (n.respuesta) { const r = el('p', 'r', el('b', '', String(n.respuesta))); if (n.pregunta) r.prepend(n.pregunta + ' '); c.append(r); }
    else if (n.pregunta && est === 'te toca') { const ops = el('div'); (n.opciones?.length ? n.opciones : ['Sí', 'No']).forEach(o => ops.append(boton('', String(o), '', () => { n.respuesta = String(o); n.estado = 'en marcha'; this.avisa('responder', n); this.pinta(['.n,.e', n.id]); }))); c.append(el('div', 'q', el('p', '', String(n.pregunta)), ops)); }
    const f = el('div', 'fila', e, c); li.append(f);
    if (edit && this.editando !== n.id) f.append(el('div', 'h', boton('', '+', 'Añadir dentro de ' + nombre, () => this.nueva(n.id)), boton('', '×', 'Quitar ' + nombre, () => this.borra(n))));
    if (hs.length) { const ab = !this.plegados.has(n.id), p = boton('p', '', (ab ? 'Plegar ' : 'Abrir ') + nombre, () => { ab ? this.plegados.add(n.id) : this.plegados.delete(n.id); this.apunta(); this.pinta(['.p', n.id]); this.emite('pliega', { id: n.id, abierto: !ab }); }); p.setAttribute('aria-expanded', ab); f.append(p); if (ab) li.append(el('ul', '', ...hs.map(h => this.fila(h, nivel + 1)))); }
    return li;
  }
  // --- todo de golpe, y la tarea señalada desde fuera ---
  pliegaTodo(id) { this.dobla(id, false); }
  despliegaTodo(id) { this.dobla(id, true); }
  dobla(id, abierto) { const sub = n => [n, ...this.hijos(n.id).flatMap(sub)], base = id == null ? null : this.busca(id);
    const padres = (id == null ? this.lista : base ? sub(base) : []).filter(n => this.hijos(n.id).length); if (!padres.length) return;
    padres.forEach(n => abierto ? this.plegados.delete(n.id) : this.plegados.add(n.id));
    // lo abierto que queda escondido se cierra
    for (let p = this.busca(this.abierto); p?.padre != null; p = this.busca(p.padre)) if (this.plegados.has(p.padre)) { this.abierto = null; break; }
    this.apunta(); this.pinta(); this.emite('pliega', { id: id == null ? null : String(id), abierto, todo: true }); }
  senala(id) { this.senalada = id == null ? null : String(id); this.marcaSenal(); }
  marcaSenal() { this.shadowRoot.querySelectorAll('li').forEach(l => { const si = l.dataset.id === this.senalada, n = l.querySelector(':scope > .fila .n'); l.classList.toggle('senalada', si); si ? n?.setAttribute('aria-current', 'true') : n?.removeAttribute('aria-current'); }); }
  // --- compacto: una línea por tarea y el resto al picar ---
  primera() { const h = id => this.hijos(id).flatMap(n => [n, ...h(n.id)]), t = h(undefined).filter(n => estado(n) === 'te toca'); return t.find(n => n.pregunta || !this.hijos(n.id).length) || t[0] || null; }
  // quién lleva la rama: se enseña donde cambia de manos
  mano(n) { return n.quien && n.quien !== this.busca(n.padre ?? '')?.quien ? el('span', 'quien', String(n.quien)) : null; }
  muestra(id) { const n = this.busca(id); if (!n) return; for (let p = n; p?.padre != null; p = this.busca(p.padre)) this.plegados.delete(p.padre); this.abierto = n.id; this.apunta(); this.pinta(['.n', n.id]); this.renglon(n.id)?.scrollIntoView({ block: 'start' }); this.emite('abre', { id: n.id }); }
  di(id, texto) { this.avisos.set(String(id), texto); this.pinta(); }
  pliega(id) { const abre = this.plegados.has(id); abre ? this.plegados.delete(id) : this.plegados.add(id); this.apunta(); this.pinta(['.n', id]); this.emite('pliega', { id, abierto: abre }); }
  abre(id) { this.abierto = this.abierto === id ? null : id; this.apunta(); this.pinta(['.n', id]); this.emite('abre', { id: this.abierto }); }
  responde(n, texto) { n.respuesta = texto; delete n.leida; if (estado(n) === 'te toca') n.estado = 'en marcha'; this.borradores.delete(n.id); this.avisos.delete(n.id); this.avisa('responder', n); this.pinta(['.n', n.id]); }
  barra() {
    const b = el('div', 'barra'), n = this.primera(), acciones = el('div', 'acciones');
    if (n) { const t = boton('toca-ya', el('b', '', 'Te toca'), '', () => this.muestra(n.id)); t.append(el('span', '', String(n.haz || n.nombre))); b.append(t); }
    if (this.hasAttribute('compacto')) { if (this.edicion) acciones.append(boton('', '+ Tarea', 'Añadir tarea', () => { const r = this.hijos(undefined); this.nueva(r.length === 1 && this.hijos(r[0].id).length ? r[0].id : undefined); }));
      const si = this.hasAttribute('ordenable'), o = boton('', si ? 'Listo' : 'Ordenar', '', () => { if (!si) { this.abierto = null; this.apunta(); } this.toggleAttribute('ordenable', !si); }); o.setAttribute('aria-pressed', String(si)); acciones.append(o); }
    b.append(acciones); return b;
  }
  detalle(n) {
    const d = el('div', 'det'), ops = n.opciones || [], nombre = n.nombre || 'Sin nombre';
    [n.nota, n.que].filter(Boolean).forEach(t => d.append(el('p', '', String(t))));
    if (/^(https:\/\/|[\w-][\w./-]*$)/.test(n.video || '')) { let v = this.videos.get(n.video); if (!v) { v = el('video'); v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.src = n.video; this.videos.set(n.video, v); } d.append(v); }
    if (n.pregunta) d.append(el('p', 'preg', String(n.pregunta)));
    if (ops.length) d.append(el('div', 'ops', ...ops.map(o => { const b = boton('', String(o), '', () => this.responde(n, String(o))); b.setAttribute('aria-pressed', String(n.respuesta === String(o))); return b; })));
    if (this.hasAttribute('comentable')) { const t = el('textarea'); t.rows = 2; t.value = this.borradores.get(n.id) || ''; t.placeholder = ops.length ? 'O dímelo con tus palabras' : n.pregunta ? 'Con tus palabras. Puedes dictarlo' : '¿Me dices algo de esto?'; t.setAttribute('aria-label', t.placeholder); t.oninput = () => this.borradores.set(n.id, t.value);
      d.append(t, boton('envia', 'Enviar', '', () => { const v = t.value.trim(); if (v) this.responde(n, v); else t.focus(); })); }
    const dicho = this.avisos.get(n.id) || (n.respuesta && `${n.leida ? 'Leído. Dijiste' : 'Tu respuesta'}: «${n.respuesta}»`);
    if (dicho) d.append(el('p', 'dicho', dicho));
    if (n.sigue) d.append(el('p', 'nota', 'Sigue: ' + n.sigue));
    const a = this.enlace(n); if (a) d.append(a);
    if (this.edicion) { const acc = el('div', 'ops', boton('', '+ dentro', 'Añadir dentro de ' + nombre, () => this.nueva(n.id)));
      // con «anadir» solo se toca lo que puso quien mira
      if (this.hasAttribute('editable') || (n.mio && this.hijos(n.id).every(h => h.mio))) acc.append(boton('', 'Cambiar nombre', '', () => { this.abierto = null; this.edita(n); }), boton('', 'Quitar', 'Quitar ' + nombre, () => this.borra(n)));
      d.append(acc); }
    return d;
  }
  filaCorta(n, nivel) {
    const hs = this.hijos(n.id), est = estado(n), nombre = n.nombre || 'Sin nombre', plegada = this.plegados.has(n.id), abierta = this.abierto === n.id;
    const conDetalle = !hs.length || this.edicion || !!(n.que || n.nota || n.pregunta || n.enlace || n.video);
    const li = el('li', [CLASE[est] || est, nivel ? '' : 'raiz'].join(' ').trim()); li.dataset.id = n.id;
    const e = this.hasAttribute('editable') ? this.marca(n, est, nombre) : this.punto(est);
    let nom;
    if (this.editando === n.id) nom = this.campo(n);
    else { nom = boton('n', nombre, '', () => conDetalle ? this.abre(n.id) : this.pliega(n.id)); if (conDetalle) nom.setAttribute('aria-expanded', String(abierta));
      if (hs.length) { const h = this.hojas(n); nom.append(el('span', 'k', `${h.filter(x => estado(x) === 'hecho').length} de ${h.length}`)); } const m = this.mano(n); if (m) nom.append(m); }
    const lado = hs.length ? (plegada && this.hojas(n).some(x => estado(x) === 'te toca') ? 'te toca' : '') : est === 'te toca' ? est : est === 'en espera' ? String(n.espera || est) : est === 'en marcha' ? est : '';
    const f = el('div', 'fila', e, el('div', 'c', nom), lado && el('span', lado === 'te toca' ? 'lado pide' : 'lado', lado)); li.append(f);
    f.onclick = ev => { if (!ev.target.closest('button,a,input')) nom.click(); };
    if (this.hasAttribute('ordenable') && nivel) { const h = this.hijos(n.padre), i = h.indexOf(n), va = (p, cual) => () => { if (this.mueve(n, p)) { this.avisa('mover', n); this.pinta([cual, n.id]); } };
      const sube = boton('sube', '▲', 'Subir ' + nombre, va(-1, '.sube')), baja = boton('baja', '▼', 'Bajar ' + nombre, va(1, '.baja')); sube.disabled = !i; baja.disabled = i === h.length - 1; f.append(el('div', 'o', sube, baja)); }
    if (hs.length) { const p = boton('p', '', (plegada ? 'Abrir ' : 'Plegar ') + nombre, () => this.pliega(n.id)); p.setAttribute('aria-expanded', String(!plegada)); f.append(p); }
    if (abierta && conDetalle) { const d = this.detalle(n); if (this.pintado !== n.id) d.classList.add('entra'); li.append(d); }
    if (hs.length && !plegada) li.append(el('ul', '', ...hs.map(h => this.filaCorta(h, nivel + 1))));
    return li;
  }
  renglon(id) { return [...this.shadowRoot.querySelectorAll('li')].find(l => l.dataset.id === id); }
  foco([sel, id]) { this.renglon(id)?.querySelector(sel)?.focus({ preventScroll: true }); }
  pinta(foco) { if (!this.isConnected) return; const edit = this.hasAttribute('editable'), corto = this.hasAttribute('compacto');
    const act = this.shadowRoot.activeElement, escribe = /^(TEXTAREA|INPUT)$/.test(act?.tagName) ? { que: act.tagName, id: act.closest('li')?.dataset.id, v: act.value, a: act.selectionStart, b: act.selectionEnd } : null;
    const antes = new Map(corto && this.hasAttribute('ordenable') && !matchMedia('(prefers-reduced-motion: reduce)').matches ? [...this.shadowRoot.querySelectorAll('.fila')].map(f => [f.parentElement.dataset.id, f.getBoundingClientRect().top]) : []);
    const cosas = [el('style', '', css), this.hasAttribute('barra') ? this.barra() : null, el('ul', '', ...this.hijos(undefined).map(n => corto ? this.filaCorta(n, 0) : this.fila(n, 0)))].filter(Boolean);
    if (edit && !corto) cosas.push(boton('mas', 'Añadir tarea', '', () => this.nueva(undefined)), el('p', 'ayuda teclas', 'Al escribir: Intro, otra tarea; Tab, meterla dentro; Alt y flechas, moverla.'));
    this.pintando = true; this.shadowRoot.replaceChildren(...cosas); this.pintando = false; this.pintado = this.abierto; this.marcaSenal(); if (foco) this.foco(foco);
    if (escribe) { const t = this.renglon(escribe.id)?.querySelector(escribe.que); if (t) { t.value = escribe.v; t.focus({ preventScroll: true }); t.setSelectionRange(escribe.a, escribe.b); } }
    // las filas se deslizan desde donde estaban: al reordenar se ve quién adelanta a quién
    if (antes.size) this.shadowRoot.querySelectorAll('.fila').forEach(f => { const y = antes.get(f.parentElement.dataset.id); if (y === undefined) return f.animate([{ opacity: 0 }, { opacity: 1 }], 220); const d = y - f.getBoundingClientRect().top; if (Math.abs(d) > 1) f.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }); }); }
}
if (!customElements.get('pm-tree')) customElements.define('pm-tree', PmTree);
})();
