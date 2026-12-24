// <pm-timeline>: lo que va pasando en un <pm-tree>, en una línea de tiempo. Un solo fichero, sin dependencias.
//
//   <pm-tree id="obra" recuerda="obra">…</pm-tree>
//   <pm-timeline de="obra"></pm-timeline>
//
// Al conectarse pinta lo que ya había pasado y sigue en vivo. Si no es un árbol, vale cualquier flujo con subscribe
// (un Subject de RxJS) con .conecta(flujo), o una lista fija con .eventos = [...].
// Un suceso: { cuando (ms o fecha ISO), tipo?, id?, nombre?, de?, a?, texto?, yo? }. Sin tipo conocido, se pinta el texto.
// Atributos: de (id del árbol) · max (cuántos se ven; 30) · tema = noche | papel | terminal.
// Al picar un suceso se abre esa tarea en el árbol y sale el evento 'elige' { id, suceso }. El texto entra como texto, nunca como HTML.
(() => {
const css = `:host{display:block;--f:var(--pm-surface,#fff);--s:var(--pm-strong,#111);--m:var(--pm-muted,#666);--l:var(--pm-border,#ccc);--a:var(--pm-accent,#2f6fab);--b:var(--pm-good,#2d7d45);--o:var(--pm-bar,#d0214f);color:var(--pm-text,#444);font:400 15px/1.4 var(--pm-font,system-ui,sans-serif)}
:host([tema=noche]){--f:#1b1922;--s:#f5f3fa;--m:#9a96a8;--l:#4a4658;--a:#7cb0ea;--b:#7fc98b;--o:#f2b84b;color:#c9c7d1}:host([tema=papel]){--f:#fbf8ef;--s:#1d1a22;--m:#716b78;--l:#cfc8bb;--a:#2f6fab;--b:#2d7d45;--o:#d0214f;color:#4b4750}:host([tema=terminal]){--f:#0b110c;--s:#e2f7e5;--m:#7c9a82;--l:#2b4a32;--a:#e3b95b;--b:#6fd584;--o:#e77f62;color:#a9c4ae;font-family:ui-monospace,monospace}
:host([tema]){background:var(--f);padding:16px 20px;border-radius:14px}:host([hidden]){display:none}h3{margin:14px 0 2px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--m)}h3:first-of-type{margin-top:0}ol{list-style:none;margin:0;padding:0}
li{position:relative;display:flex;gap:10px;align-items:flex-start}li::before{content:'';position:absolute;left:9px;top:0;bottom:0;width:2px;background:var(--l)}li:first-child::before{top:18px}li:last-child::before{bottom:auto;height:18px}li:only-child::before{display:none}
i{position:relative;flex:none;width:16px;height:18px;margin:10px 2px 0;background:var(--m);clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)}.hecho i{background:var(--b)}.toca i{background:var(--o)}.marcha i{background:var(--a)}.nueva i{background:var(--s)}
button{flex:1;min-width:0;display:flex;gap:10px;align-items:baseline;justify-content:space-between;text-align:left;font:inherit;color:var(--s);background:none;border:0;padding:8px 0;min-height:40px;cursor:pointer;overflow-wrap:anywhere}button:disabled{cursor:default}button:focus-visible{outline:2px solid var(--a);outline-offset:1px;border-radius:5px}time{flex:none;font-size:12px;color:var(--m);font-variant-numeric:tabular-nums}
.nada{margin:0;color:var(--m)}li.entra{animation:entra .5s ease-out}@keyframes entra{from{opacity:0;transform:translateY(-8px)}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;
const PASA = { hecho: 'Hecho', 'te toca': 'Te toca', 'en marcha': 'En marcha', 'en espera': 'En espera', pendiente: 'Pendiente otra vez' };
const CLASE = { 'en marcha': 'marcha', 'te toca': 'toca', hecho: 'hecho' };
const frase = e => { const n = `«${e.nombre || 'sin nombre'}»`; switch (e.tipo) {
  case 'nueva': return (e.yo ? 'Añadiste ' : 'Nueva: ') + n;
  case 'estado': return `${PASA[e.a] || 'Cambia'}: ${e.nombre}`;
  case 'respuesta': return `${e.yo ? 'Contestaste' : 'Contestado'} «${e.texto}» en ${n}`;
  case 'nombre': return `«${e.de}» ahora es ${n}`;
  case 'movida': return (e.yo ? 'Moviste ' : 'Movida: ') + n;
  case 'quitada': return (e.yo ? 'Quitaste ' : 'Quitada: ') + n;
  default: return String(e.texto || e.nombre || e.tipo || ''); } };
const clase = e => e.tipo === 'nueva' ? 'nueva' : e.tipo === 'respuesta' ? 'hecho' : CLASE[e.a] || '';
const hora = e => +new Date(e.cuando) || 0;
const el = (t, c, ...h) => { const n = document.createElement(t); if (c) n.className = c; n.append(...h); return n; };
class PmTimeline extends HTMLElement {
  static observedAttributes = ['de', 'max'];
  constructor() { super(); this.attachShadow({ mode: 'open' }); this.lista = []; this.vistos = new WeakSet(); }
  connectedCallback() { this.vivo = true; this.busca(); this.pinta(); }
  disconnectedCallback() { this.vivo = false; this.suelta(); }
  attributeChangedCallback(nombre) { if (!this.vivo) return; if (nombre === 'de') this.busca(); this.pinta(); }
  busca() { const id = this.getAttribute('de'); if (!id) return;
    const mira = () => { const a = this.getRootNode().getElementById?.(id) || document.getElementById(id);
      if (!a) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mira, { once: true }); return; }
      customElements.whenDefined(a.localName).then(() => { if (!this.vivo || this.getAttribute('de') !== id) return; this.arbol = a; this.conecta(a.eventos$); }); };
    mira(); }
  conecta(flujo) { this.suelta(); this.lista = []; this.estrenado = false; this.sus = flujo.subscribe(e => { this.lista.push(e); this.luego(); }); this.luego(); return this; }
  suelta() { this.sus?.unsubscribe(); this.sus = null; }
  get eventos() { return [...this.lista]; }
  set eventos(es) { this.suelta(); this.lista = [...(es || [])]; this.estrenado = false; this.pinta(); }
  // lo que llega de golpe (lo pasado) se pinta una sola vez
  luego() { if (this.pendiente) return; this.pendiente = true; queueMicrotask(() => { this.pendiente = false; this.pinta(); }); }
  pinta() { if (!this.isConnected) return; const max = +this.getAttribute('max') || 30, es = [...this.lista].sort((a, b) => hora(b) - hora(a)).slice(0, max);
    const dia = t => new Date(t).toDateString(), hoy = dia(Date.now()), ayer = dia(Date.now() - 864e5), cosas = [el('style', '', css)];
    let ultimo = null, ol;
    for (const e of es) { const t = hora(e), d = dia(t);
      if (d !== ultimo) { ultimo = d; ol = el('ol'); cosas.push(el('h3', '', d === hoy ? 'Hoy' : d === ayer ? 'Ayer' : new Date(t).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })), ol); }
      const b = el('button', '', el('span', '', frase(e)), el('time', '', new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }))); b.type = 'button'; b.disabled = !e.id;
      b.onclick = () => { this.arbol?.muestra(e.id); this.dispatchEvent(new CustomEvent('elige', { bubbles: true, composed: true, detail: { id: e.id, suceso: e } })); };
      const li = el('li', [clase(e), this.estrenado && !this.vistos.has(e) ? 'entra' : ''].join(' ').trim(), el('i'), b); this.vistos.add(e); ol.append(li); }
    if (!es.length) cosas.push(el('p', 'nada', 'Todavía no ha pasado nada.'));
    this.shadowRoot.replaceChildren(...cosas); if (es.length) this.estrenado = true; }
}
if (!customElements.get('pm-timeline')) customElements.define('pm-timeline', PmTimeline);
})();
