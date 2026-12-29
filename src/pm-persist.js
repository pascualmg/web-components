// <pm-persist>: le da memoria a otro componente. Lo envuelve y ya está: ninguno de los dos sabe nada del otro.
//
//   <pm-persist clave="borrador" prop="value"><textarea>…</textarea></pm-persist>
//
// 1. Al pintarse, el componente trae su estado de partida. No se guarda nada.
// 2. Cuando el usuario cambia algo, se guarda el estado nuevo en el navegador (localStorage), con la huella del de partida.
// 3. Al volver, se recupera lo del usuario. Si la huella no cuadra, el autor ha cambiado el punto de partida: se avisa y elige el usuario.
//
// Vale para cualquier componente con una propiedad que se lea y se escriba (JSON) y un evento que avise de los cambios.
// Atributos: clave (nombre con el que se guarda; por defecto, la página y la etiqueta) · prop (por defecto «estado», o «data») ·
//            eventos (por defecto "cambio pliega change") · mudo (sin la línea de abajo; se puede borrar con .olvida()).
// Eventos: 'guardado' y 'recuperado', con detail = { clave }.
// Se queda en ese navegador y lo puede leer cualquier código de la página: no es sitio para secretos.
(() => {
const css = `:host{display:block}:host([hidden]){display:none}p{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;margin:14px 0 0;font:400 14px/1.4 var(--pm-font,system-ui,sans-serif);color:var(--pm-muted,#666)}p[hidden]{display:none}button{font:inherit;font-weight:600;cursor:pointer;color:var(--pm-accent,#2f6fab);background:none;border:0;padding:8px 0;text-decoration:underline;text-underline-offset:4px}button:focus-visible{outline:2px solid;outline-offset:3px;border-radius:3px}`;
const huella = x => { let h = 2166136261; for (const c of JSON.stringify(x) ?? '') h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0).toString(36); };
class PmPersist extends HTMLElement {
  static observedAttributes = ['clave', 'mudo'];
  constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = `<style>${css}</style><slot></slot><p role="status" hidden></p>`; this.oye = e => { if (e.target === this.pieza) this.guarda(); }; this.otra = e => { if (e.key === this.llave && e.newValue !== e.oldValue) this.recupera(); }; }
  connectedCallback() { addEventListener('storage', this.otra); this.prepara(); }
  disconnectedCallback() { removeEventListener('storage', this.otra); (this.oidos || []).forEach(t => this.removeEventListener(t, this.oye)); this.oidos = null; this.lista = false; }
  attributeChangedCallback(n) { if (!this.isConnected) return; if (n === 'mudo') this.dice(this.aviso); else this.prepara(); }
  // En un microtask: así da igual si los datos del componente se ponen justo antes o justo después de la clave.
  prepara() { this.lista = false; const turno = this.turno = {}; queueMicrotask(async () => { const p = this.firstElementChild; if (!p) return; if (p.localName.includes('-')) await customElements.whenDefined(p.localName); if (turno !== this.turno || !this.isConnected) return;
    this.pieza = p; this.prop = this.getAttribute('prop') || ('estado' in p ? 'estado' : 'data'); this.llave = 'pm-persist:' + (this.getAttribute('clave') || location.pathname + ' ' + p.localName);
    (this.oidos || []).forEach(t => this.removeEventListener(t, this.oye)); this.oidos = (this.getAttribute('eventos') || 'cambio pliega change').split(/\s+/).filter(Boolean); this.oidos.forEach(t => this.addEventListener(t, this.oye));
    this.partida = structuredClone(p[this.prop]); this.lista = true; this.recupera(); }); }
  lee() { try { const g = JSON.parse(localStorage.getItem(this.llave)); return g && typeof g === 'object' && 'estado' in g ? g : null; } catch { return null; } }
  recupera() { if (!this.lista) return; const g = this.lee(); if (!g) { this.pieza[this.prop] = structuredClone(this.partida); return this.dice(null); }
    this.pieza[this.prop] = g.estado; this.dice(g.partida === huella(this.partida) ? 'guardado' : 'desfase'); this.dispatchEvent(new CustomEvent('recuperado', { bubbles: true, detail: { clave: this.llave } })); }
  guarda() { if (!this.lista) return; const antes = this.lee();
    try { localStorage.setItem(this.llave, JSON.stringify({ partida: antes?.partida ?? huella(this.partida), estado: this.pieza[this.prop] })); } catch { return this.dice('error'); }
    this.dice(this.aviso === 'desfase' ? 'desfase' : 'guardado'); this.dispatchEvent(new CustomEvent('guardado', { bubbles: true, detail: { clave: this.llave } })); }
  olvida() { try { localStorage.removeItem(this.llave); } catch {} this.recupera(); }
  dice(a) { this.aviso = a; const p = this.shadowRoot.querySelector('p'); p.hidden = !a || this.hasAttribute('mudo'); if (p.dataset.a === String(a)) return; p.dataset.a = a;
    const b = document.createElement('button'); b.type = 'button'; b.onclick = () => this.olvida(); b.textContent = a === 'desfase' ? 'Ver la nueva y perder la mía' : 'Volver al principio';
    p.replaceChildren({ guardado: 'Guardado en este navegador.', desfase: 'El punto de partida ha cambiado. Sigues viendo tu versión.', error: 'Este navegador no deja guardar. Al cerrar, se pierde.' }[a] || '', ...(a && a !== 'error' ? [b] : [])); }
}
if (!customElements.get('pm-persist')) customElements.define('pm-persist', PmPersist);
})();
