// <pm-tree>: un árbol de tareas para incrustar en cualquier página. Un solo fichero, sin dependencias.
//
//   <pm-tree editable tema="papel"><script type="application/json">
//     [{ "id": "1", "nombre": "Mudanza" }, { "id": "2", "padre": "1", "nombre": "Cajas", "estado": "hecho" }]
//   </script></pm-tree>
//
// El árbol es una lista plana, para poder cambiar una tarea sin reescribir el resto:
//   { id, nombre, padre?, orden?, estado?, nota?, pregunta?, opciones?: [texto], respuesta? }
//   estado: 'pendiente' (si no se dice) | 'en marcha' | 'en espera' | 'te toca' | 'hecho'; valen también R, S, T y ok.
//   Con «te toca» y «pregunta», quien mira contesta desde el árbol. Opcionales: espera (a qué), que y sigue (textos), enlace y enlaceTexto.
// Atributos: editable · tema = noche | papel | terminal (sin él, hereda las variables --pm-* de la página).
//   compacto: una línea por tarea y el resto al picar (pensado para el móvil; no es para editar nombres).
//   Con compacto: ordenable (subir y bajar entre hermanas) y comentable (contestar con tus palabras en cualquier tarea).
//   Campos extra en compacto: video (https o ruta relativa) y leida (la respuesta ya se ha leído).
//   Código: .primera() (la primera «te toca» de arriba abajo), .muestra(id), .di(id, texto) (aviso bajo la tarea). Evento 'abre'.
// Desde código: .nodos (leer y poner), .pon({ id, ... }) crea o cambia una tarea, .quita(id).
// .estado (leer y poner) es lo mismo más las ramas plegadas: { nodos, plegados }.
// Eventos: 'pliega' al abrir o cerrar una rama, y 'cambio' con detail = { tipo: 'crear' | 'editar' | 'mover' | 'quitar' | 'responder', nodo, nodos }.
// No guarda nada: escucha 'cambio' y guárdalo donde quieras, o envuélvelo en <pm-persist>. Los datos entran como texto, nunca como HTML.
(() => {
const ESTADOS = ['pendiente', 'en marcha', 'en espera', 'te toca', 'hecho'], CORTO = { R: 'en marcha', S: 'en espera', T: 'te toca', ok: 'hecho' }, CLASE = { 'en marcha': 'marcha', 'en espera': 'espera', 'te toca': 'toca' };
const estado = n => { const e = CORTO[n.estado] || n.estado; return ESTADOS.includes(e) ? e : 'pendiente'; };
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
input{width:100%;font:inherit;font-size:16px;color:var(--s);background:transparent;border:0;border-bottom:2px solid var(--a);padding:2px 0;border-radius:0}.mas{margin-top:12px}.ayuda{margin:10px 0 0;font-size:14px;color:var(--m)}@container(max-width:460px){ul ul{padding-left:20px}ul ul>li::before{left:-11px;width:9px}ul ul>li:not(:last-child)::after{left:-11px}.ayuda.teclas{display:none}}:host([compacto]) .fila{align-items:center}:host([compacto]) .fila{cursor:pointer}:host([compacto]) .c{padding:0}:host([compacto]) .n{display:block;width:100%;min-height:40px}
.lado{flex:none;max-width:38%;text-align:right;font-size:13px;line-height:1.25;color:var(--m)}.lado.pide{background:var(--o);color:var(--f);font-weight:700;border-radius:6px;padding:4px 9px}
.o{flex:none;display:flex;gap:5px}.o button{width:34px;height:42px;border:1px solid var(--l);border-radius:8px;font-size:11px;color:var(--s)}.o button:disabled{opacity:.22}:host([ordenable]) .lado,:host([ordenable]) .k{display:none}
.det{display:grid;gap:11px;margin:2px 0 14px;padding:14px;border-radius:12px;background:var(--pm-fill,rgba(127,127,127,.14))}.det p{margin:0}.det .preg{color:var(--s);font-weight:600}.det .nota,.det .dicho{font-size:14px;color:var(--m)}.det .dicho{color:var(--b)}
.ops{display:flex;flex-wrap:wrap;gap:8px}.ops button,.envia{border:1px solid var(--l);border-radius:8px;padding:10px 14px;min-height:44px;color:var(--s)}.ops button[aria-pressed=true]{background:var(--o);border-color:var(--o);color:var(--f);font-weight:700}.envia{justify-self:start}
textarea{width:100%;font:inherit;font-size:16px;color:var(--s);background:transparent;border:1px solid var(--l);border-radius:8px;padding:10px;resize:vertical}textarea:focus-visible{outline:2px solid var(--a)}video{display:block;width:100%;max-height:70vh;border-radius:8px;background:#000}
:host([compacto]) .marcha>.fila .e i{animation:late 2.4s ease-in-out infinite}@keyframes late{50%{opacity:.45}}.det.entra{animation:entra .22s ease-out}@keyframes entra{from{opacity:0;transform:translateY(-6px)}}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;
const el = (t, c, ...h) => { const n = document.createElement(t); if (c) n.className = c; n.append(...h.filter(x => x != null && x !== '')); return n; };
const boton = (c, texto, nombre, f) => { const b = el('button', c, texto); b.type = 'button'; if (nombre) { b.setAttribute('aria-label', nombre); b.title = nombre; } b.onclick = f; return b; };
class PmTree extends HTMLElement {
  static observedAttributes = ['editable', 'compacto', 'ordenable', 'comentable'];
  constructor() { super(); this.attachShadow({ mode: 'open' }); this.lista = []; this.plegados = new Set(); this.abierto = null; this.borradores = new Map(); this.avisos = new Map(); this.videos = new Map(); }
  connectedCallback() { const s = this.querySelector('script[type="application/json"]'); if (s && !this.puesto) { try { this.nodos = JSON.parse(s.textContent); } catch (e) { console.error('pm-tree: el JSON no vale', e); } } this.pinta(); }
  attributeChangedCallback() { if (this.isConnected) this.pinta(); }
  get nodos() { return structuredClone(this.lista); }
  set nodos(ns) { this.puesto = true; const vistos = new Set(); this.lista = (Array.isArray(ns) ? ns : []).filter(n => n && n.id != null && !vistos.has(String(n.id)) && vistos.add(String(n.id))).map(n => ({ ...n, id: String(n.id), padre: n.padre == null ? undefined : String(n.padre) }));
    this.lista.forEach(n => { const paso = new Set([n.id]); let p = n; while (p?.padre != null) { const s = this.busca(p.padre); if (!s || paso.has(s.id)) { p.padre = undefined; break; } paso.add(s.id); p = s; } }); this.pinta(); }
  get estado() { return { nodos: this.nodos, plegados: [...this.plegados] }; }
  set estado(e) { this.plegados = new Set((e?.plegados || []).map(String)); this.nodos = e?.nodos; }
  get data() { return this.nodos; }
  set data(ns) { this.nodos = ns; }
  busca(id) { return this.lista.find(n => n.id === String(id)); }
  hijos(id) { return this.lista.filter(n => n.padre === id).map((n, i) => [n, n.orden ?? i]).sort((a, b) => a[1] - b[1]).map(x => x[0]); }
  hojas(n) { const h = this.hijos(n.id); return h.length ? h.flatMap(x => this.hojas(x)) : [n]; }
  pon(n) { const v = this.busca(n.id); this.nodos = v ? this.lista.map(x => x === v ? { ...x, ...n } : x) : [...this.lista, n]; }
  quita(id) { const fuera = new Set([String(id)]); for (let k = 0; k !== fuera.size;) { k = fuera.size; this.lista.forEach(n => fuera.has(n.padre) && fuera.add(n.id)); } this.nodos = this.lista.filter(n => !fuera.has(n.id)); }
  avisa(tipo, nodo) { this.dispatchEvent(new CustomEvent('cambio', { bubbles: true, composed: true, detail: { tipo, nodo: structuredClone(nodo), nodos: this.nodos } })); }
  ordena(ns) { ns.forEach((n, i) => { n.orden = i; }); }
  nueva(padre, tras) { const n = { id: crypto.randomUUID?.() || String(Math.random()).slice(2), padre, nombre: '', estado: 'pendiente' }, h = this.hijos(padre); h.splice(tras ? h.indexOf(tras) + 1 : h.length, 0, n); this.lista.push(n); this.ordena(h); this.plegados.delete(padre); this.edita(n, true); }
  edita(n, nace) { this.editando = n.id; this.nace = !!nace; this.pinta(); const i = this.shadowRoot.querySelector('input'); i?.focus(); i?.select(); }
  acaba(n, texto, sigue) { if (this.editando !== n.id) return; this.editando = null; const nace = this.nace, t = texto.trim(); this.nace = false;
    if (!t) { if (nace) this.quita(n.id); else this.pinta(); return; }
    const cambia = t !== n.nombre; n.nombre = t; if (nace || cambia) this.avisa(nace ? 'crear' : 'editar', n); if (sigue) this.nueva(n.padre, n); else this.pinta(); }
  mueve(n, tecla) { const h = this.hijos(n.padre), i = h.indexOf(n);
    if (tecla === 'dentro') { if (!i) return; const p = h[i - 1]; n.padre = p.id; this.ordena([...this.hijos(p.id).filter(x => x !== n), n]); this.plegados.delete(p.id); }
    else if (tecla === 'fuera') { const p = this.busca(n.padre); if (!p) return; n.padre = p.padre; const a = this.hijos(p.padre).filter(x => x !== n); a.splice(a.indexOf(p) + 1, 0, n); this.ordena(a); }
    else { const j = i + tecla; if (j < 0 || j >= h.length) return; [h[i], h[j]] = [h[j], h[i]]; this.ordena(h); }
    return true; }
  fila(n, nivel) {
    const hs = this.hijos(n.id), est = estado(n), hojas = hs.length ? this.hojas(n) : [], edit = this.hasAttribute('editable'), nombre = n.nombre || 'Sin nombre';
    const li = el('li', [CLASE[est] || est, nivel ? '' : 'raiz'].join(' ').trim()); li.dataset.id = n.id;
    const e = edit ? boton('e', '', `${nombre}: ${est}. Cambiar`, () => { n.estado = ESTADOS[(ESTADOS.indexOf(est) + 1) % 5]; if (n.estado === 'te toca' && !n.pregunta) n.estado = 'hecho'; if (n.estado === 'te toca') delete n.respuesta; this.avisa('editar', n); this.pinta(['.e', n.id]); }) : el('span', 'e'); e.append(el('i')); if (!edit) { e.setAttribute('role', 'img'); e.setAttribute('aria-label', est); }
    const c = el('div', 'c');
    if (this.editando === n.id) { const i = el('input'); i.value = n.nombre; i.setAttribute('aria-label', 'Nombre de la tarea'); i.placeholder = 'Nueva tarea';
      i.onkeydown = k => { const mv = k.key === 'Tab' ? (k.shiftKey ? 'fuera' : 'dentro') : k.altKey && k.key === 'ArrowUp' ? -1 : k.altKey && k.key === 'ArrowDown' ? 1 : null;
        if (k.key === 'Enter') { k.preventDefault(); this.acaba(n, i.value, !!i.value.trim()); } else if (k.key === 'Escape') { k.stopPropagation(); this.acaba(n, this.nace ? '' : n.nombre); this.foco(['.n', n.id]); }
        else if (mv != null) { const v = i.value, pos = i.selectionStart; if (!this.mueve(n, mv)) return; k.preventDefault(); this.moviendo = true; this.pinta(); this.moviendo = false; const j = this.shadowRoot.querySelector('input'); j.value = v; j.focus(); j.setSelectionRange(pos, pos); if (!this.nace) this.avisa('mover', n); } };
      i.onblur = () => { if (!this.moviendo) this.acaba(n, i.value); }; c.append(i); }
    else { c.append(edit ? boton('n', nombre, 'Cambiar el nombre: ' + nombre, () => this.edita(n)) : el('span', 'n', nombre)); if (hojas.length) c.append(el('span', 'k', `${hojas.filter(x => estado(x) === 'hecho').length} de ${hojas.length}`)); }
    [n.nota, n.que, est === 'en espera' && (n.espera ? 'Espera: ' + n.espera : 'En espera'), n.sigue && 'Sigue: ' + n.sigue].filter(Boolean).forEach(t => c.append(el('p', 'nota', String(t))));
    if (/^https?:\/\//.test(n.enlace || '')) { const a = el('a', '', n.enlaceTexto || 'Abrir'); a.href = n.enlace; a.target = '_blank'; a.rel = 'noopener'; c.append(a); }
    if (n.respuesta) { const r = el('p', 'r', el('b', '', String(n.respuesta))); if (n.pregunta) r.prepend(n.pregunta + ' '); c.append(r); }
    else if (n.pregunta && est === 'te toca') { const ops = el('div'); (n.opciones?.length ? n.opciones : ['Sí', 'No']).forEach(o => ops.append(boton('', String(o), '', () => { n.respuesta = String(o); n.estado = 'en marcha'; this.avisa('responder', n); this.pinta(['.n,.e', n.id]); }))); c.append(el('div', 'q', el('p', '', String(n.pregunta)), ops)); }
    const f = el('div', 'fila', e, c); li.append(f);
    if (edit && this.editando !== n.id) f.append(el('div', 'h', boton('', '+', 'Añadir dentro de ' + nombre, () => this.nueva(n.id)), boton('', '×', 'Quitar ' + nombre, () => { const copia = { ...n }; this.quita(n.id); this.avisa('quitar', copia); })));
    if (hs.length) { const ab = !this.plegados.has(n.id), p = boton('p', '', (ab ? 'Plegar ' : 'Abrir ') + nombre, () => { ab ? this.plegados.add(n.id) : this.plegados.delete(n.id); this.pinta(['.p', n.id]); this.dispatchEvent(new CustomEvent('pliega', { bubbles: true, composed: true, detail: { id: n.id, abierto: !ab } })); }); p.setAttribute('aria-expanded', ab); f.append(p); if (ab) li.append(el('ul', '', ...hs.map(h => this.fila(h, nivel + 1)))); }
    return li;
  }
  // --- compacto: una línea por tarea y el resto al picar ---
  emite(tipo, detail) { this.dispatchEvent(new CustomEvent(tipo, { bubbles: true, composed: true, detail })); }
  primera() { const h = id => this.hijos(id).flatMap(n => this.hijos(n.id).length ? h(n.id) : [n]); return h(undefined).find(n => estado(n) === 'te toca') || null; }
  muestra(id) { const n = this.busca(id); if (!n) return; for (let p = n; p?.padre != null; p = this.busca(p.padre)) this.plegados.delete(p.padre); this.abierto = n.id; this.pinta(['.n', n.id]); this.renglon(n.id)?.scrollIntoView({ block: 'start' }); this.emite('abre', { id: n.id }); }
  di(id, texto) { this.avisos.set(String(id), texto); this.pinta(); }
  pliega(id) { const abre = this.plegados.has(id); abre ? this.plegados.delete(id) : this.plegados.add(id); this.pinta(['.n', id]); this.emite('pliega', { id, abierto: abre }); }
  abre(id) { this.abierto = this.abierto === id ? null : id; this.pinta(['.n', id]); this.emite('abre', { id: this.abierto }); }
  responde(n, texto) { n.respuesta = texto; delete n.leida; if (estado(n) === 'te toca') n.estado = 'en marcha'; this.borradores.delete(n.id); this.avisos.delete(n.id); this.avisa('responder', n); this.pinta(['.n', n.id]); }
  detalle(n) {
    const d = el('div', 'det'), ops = n.opciones || [];
    [n.nota, n.que].filter(Boolean).forEach(t => d.append(el('p', '', String(t))));
    if (/^(https:\/\/|[\w-][\w./-]*$)/.test(n.video || '')) { let v = this.videos.get(n.video); if (!v) { v = el('video'); v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.src = n.video; this.videos.set(n.video, v); } d.append(v); }
    if (n.pregunta) d.append(el('p', 'preg', String(n.pregunta)));
    if (ops.length) d.append(el('div', 'ops', ...ops.map(o => { const b = boton('', String(o), '', () => this.responde(n, String(o))); b.setAttribute('aria-pressed', String(n.respuesta === String(o))); return b; })));
    if (this.hasAttribute('comentable')) { const t = el('textarea'); t.rows = 2; t.value = this.borradores.get(n.id) || ''; t.placeholder = ops.length ? 'O dímelo con tus palabras' : n.pregunta ? 'Con tus palabras. Puedes dictarlo' : '¿Me dices algo de esto?'; t.setAttribute('aria-label', t.placeholder); t.oninput = () => this.borradores.set(n.id, t.value);
      d.append(t, boton('envia', 'Enviar', '', () => { const v = t.value.trim(); if (v) this.responde(n, v); else t.focus(); })); }
    const dicho = this.avisos.get(n.id) || (n.respuesta && `${n.leida ? 'Leído. Dijiste' : 'Tu respuesta'}: «${n.respuesta}»`);
    if (dicho) d.append(el('p', 'dicho', dicho));
    if (n.sigue) d.append(el('p', 'nota', 'Sigue: ' + n.sigue));
    if (/^https:\/\//.test(n.enlace || '')) { const a = el('a', '', n.enlaceTexto || 'Abrir'); a.href = n.enlace; a.target = '_blank'; a.rel = 'noopener'; d.append(a); }
    return d;
  }
  filaCorta(n, nivel) {
    const hs = this.hijos(n.id), est = estado(n), nombre = n.nombre || 'Sin nombre', plegada = this.plegados.has(n.id), abierta = this.abierto === n.id, conDetalle = !hs.length || !!(n.que || n.nota || n.pregunta || n.enlace || n.video);
    const li = el('li', [CLASE[est] || est, nivel ? '' : 'raiz'].join(' ').trim()); li.dataset.id = n.id;
    const e = el('span', 'e', el('i')); e.setAttribute('role', 'img'); e.setAttribute('aria-label', est);
    const nom = boton('n', nombre, '', () => conDetalle ? this.abre(n.id) : this.pliega(n.id)); if (conDetalle) nom.setAttribute('aria-expanded', String(abierta));
    if (hs.length) { const h = this.hojas(n); nom.append(el('span', 'k', `${h.filter(x => estado(x) === 'hecho').length} de ${h.length}`)); }
    const lado = hs.length ? (plegada && this.hojas(n).some(x => estado(x) === 'te toca') ? 'te toca' : '') : est === 'te toca' ? est : est === 'en espera' ? String(n.espera || est) : est === 'en marcha' ? est : '';
    const f = el('div', 'fila', e, el('div', 'c', nom), lado && el('span', lado === 'te toca' ? 'lado pide' : 'lado', lado)); li.append(f);
    f.onclick = ev => { if (!ev.target.closest('button,a')) nom.click(); };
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
    const act = this.shadowRoot.activeElement, escribe = act?.tagName === 'TEXTAREA' ? { id: act.closest('li').dataset.id, a: act.selectionStart, b: act.selectionEnd } : null;
    const antes = new Map(corto && this.hasAttribute('ordenable') && !matchMedia('(prefers-reduced-motion: reduce)').matches ? [...this.shadowRoot.querySelectorAll('.fila')].map(f => [f.parentElement.dataset.id, f.getBoundingClientRect().top]) : []);
    const cosas = [el('style', '', css), el('ul', '', ...this.hijos(undefined).map(n => corto ? this.filaCorta(n, 0) : this.fila(n, 0)))];
    if (edit && !corto) cosas.push(boton('mas', 'Añadir tarea', '', () => this.nueva(undefined)), el('p', 'ayuda teclas', 'Al escribir: Intro, otra tarea; Tab, meterla dentro; Alt y flechas, moverla.'));
    this.shadowRoot.replaceChildren(...cosas); this.pintado = this.abierto; if (foco) this.foco(foco);
    if (escribe) { const t = this.renglon(escribe.id)?.querySelector('textarea'); if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(escribe.a, escribe.b); } }
    // las filas se deslizan desde donde estaban: al reordenar se ve quién adelanta a quién
    if (antes.size) this.shadowRoot.querySelectorAll('.fila').forEach(f => { const y = antes.get(f.parentElement.dataset.id); if (y === undefined) return f.animate([{ opacity: 0 }, { opacity: 1 }], 220); const d = y - f.getBoundingClientRect().top; if (Math.abs(d) > 1) f.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }); }); }
}
if (!customElements.get('pm-tree')) customElements.define('pm-tree', PmTree);
})();
