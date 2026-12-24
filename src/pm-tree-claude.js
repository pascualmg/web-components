// <pm-tree-claude>: conecta un <pm-tree> con la base de datos y los comentarios de un artifact de claude.ai.
//
//   <pm-tree-claude><pm-tree id="arbol" compacto barra anadir comentable recuerda="arbol"></pm-tree></pm-tree-claude>
//   <script src="pm-tree.js"></script><script src="pm-tree-claude.js"></script>
//
// El artifact declara las capacidades db y comments. Cada tarea es un documento de la colección «procesos»
// ({ padre, orden, nombre, estado, pregunta?, opciones?, ... }) y cada respuesta de quien mira, uno de «respuestas»
// (así la sesión que escribe las tareas no pisa lo que se contesta). Lo que se contesta, se añade o se quita
// se avisa además a la sesión por un comentario.
// Atributos: tareas (colección) · respuestas (colección) · hilo (documento { hilo } del comentario) ·
//            sucesos (colección opcional con { cuando, texto } para la línea de tiempo).
(() => {
const css = `:host{display:block}p{margin:0 0 10px;font:400 14px/1.4 var(--pm-font,system-ui,sans-serif);color:var(--pm-muted,#666)}p:empty{display:none}`;
class PmTreeClaude extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = `<style>${css}</style><p role="status"></p><slot></slot>`; this.datos = []; this.resp = new Map(); this.visto = ''; }
  connectedCallback() { if (this.arrancado) return; this.arrancado = true; queueMicrotask(() => this.arranca()); }
  dice(t) { this.shadowRoot.querySelector('p').textContent = t; }
  nombre(atributo, otro) { return this.getAttribute(atributo) || otro; }
  async arranca() {
    await customElements.whenDefined('pm-tree'); const arbol = this.arbol = this.querySelector('pm-tree'); if (!arbol) return;
    arbol.addEventListener('cambio', e => this.cambio(e.detail)); arbol.addEventListener('abre', () => this.mira());
    const usa = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
    this.dice('Leyendo el árbol…'); const tarde = setTimeout(() => this.dice('No consigo leer el árbol desde aquí. Te lo cuento en el chat.'), 12000);
    usa('comments').then(c => { this.com = c; return this.mira(); });
    const db = this.db = await usa('db');
    if (!db) { clearTimeout(tarde); return this.dice('El árbol no se puede leer desde aquí. Te lo cuento en el chat.'); }
    db.doc(this.nombre('hilo', 'tablero/linea')).get().then(s => { if (s.exists) this.hilo = s.data().hilo || null; }).catch(() => {});
    const conResp = () => { this.conResp = true; this.pinta(); };
    db.collection(this.nombre('respuestas', 'respuestas')).onSnapshot(q => { this.resp = new Map(q.docs.map(x => [x.id, x.data()])); this.resp.forEach((r, id) => { if (r.vista) arbol.avisos.delete(id); }); conResp(); }, conResp);
    db.collection(this.nombre('tareas', 'procesos')).onSnapshot(q => {
      if (!q.metadata?.fromCache || q.size) clearTimeout(tarde);
      if (!q.size) { if (!q.metadata?.fromCache) this.dice('Aquí saldrá el árbol cuando haya algo en marcha.'); return; }
      this.datos = q.docs.map(x => ({ ...x.data(), id: x.id })); this.dice(''); this.pinta();
    }, () => { clearTimeout(tarde); this.dice('El árbol se ha quedado sin conexión. Puede no estar al día.'); });
    const sucesos = this.getAttribute('sucesos');
    if (sucesos) db.collection(sucesos).onSnapshot(q => q.docs.forEach(x => arbol.anota({ ...x.data(), clave: x.id })), () => {});
  }
  // hasta que no han llegado tareas y respuestas no se pinta, para no dar por nuevo lo ya contestado
  pinta() { if (!this.conResp || !this.datos.length) return;
    const nodos = this.datos.map(d => { const r = this.resp.get(d.id); return r ? { ...d, respuesta: r.texto, leida: !!r.vista, estado: !r.vista && /^(T|te toca)$/.test(d.estado) ? 'R' : d.estado } : d; });
    const s = JSON.stringify(nodos); if (s === this.visto) return; this.visto = s; this.arbol.nodos = nodos; }
  cambio({ tipo, nodo, nodos }) {
    const db = this.db, ruta = id => this.nombre('tareas', 'procesos') + '/' + id, mal = id => () => this.arbol.di(id, 'No se ha podido guardar. Dímelo en el chat.');
    if (!db) return this.arbol.di(nodo.id, 'Aquí no se puede guardar. Dímelo en el chat.');
    this.visto = '';
    if (tipo === 'responder') return this.envia(nodo);
    if (tipo === 'quitar') { const fuera = new Set([nodo.id]); for (let k = 0; k !== fuera.size;) { k = fuera.size; this.datos.forEach(d => fuera.has(d.padre) && fuera.add(d.id)); }
      this.datos = this.datos.filter(d => !fuera.has(d.id)); fuera.forEach(id => db.doc(ruta(id)).delete().catch(mal(id))); return this.avisa(`He quitado «${nodo.nombre}».`); }
    if (tipo === 'crear') { const d = { padre: nodo.padre || '', orden: nodo.orden ?? 0, nombre: nodo.nombre, estado: nodo.estado || 'pendiente', mio: true };
      this.datos.push({ ...d, id: nodo.id }); db.doc(ruta(nodo.id)).set(d).catch(mal(nodo.id));
      const padre = nodo.padre && this.datos.find(x => x.id === nodo.padre); this.avisa(`Tarea nueva: «${nodo.nombre}»${padre ? `, dentro de «${padre.nombre}»` : ''}.`); }
    // del resto solo se escribe lo que ha cambiado: el orden de las que se han movido, y de quién cuelga la movida
    nodos.forEach(n => { const d = this.datos.find(x => x.id === n.id); if (!d) return; const c = {};
      if (n.orden !== undefined && n.orden !== d.orden) c.orden = n.orden;
      if (n.id === nodo.id && tipo === 'mover' && (n.padre || '') !== (d.padre || '')) c.padre = n.padre || '';
      if (n.id === nodo.id && tipo === 'editar') { if (n.nombre !== d.nombre) c.nombre = n.nombre; if (n.estado !== d.estado) c.estado = n.estado; }
      if (Object.keys(c).length) { Object.assign(d, c); db.doc(ruta(n.id)).update(c).catch(mal(n.id)); } });
  }
  async envia(n) {
    const id = n.id, texto = String(n.respuesta), a = this.arbol; a.di(id, 'Enviando…');
    const g = this.db.doc(this.nombre('respuestas', 'respuestas') + '/' + id).set({ texto: texto.slice(0, 4000), cuando: Date.now(), vista: false }).then(() => true, () => false);
    const aviso = this.avisa(`${n.nombre}: ${texto.slice(0, 900)}`);
    const ok = await g; a.di(id, ok ? `Guardado: «${texto}».` : 'No se ha podido guardar. Dímelo en el chat.');
    if (await aviso) a.di(id, `Enviado: «${texto}». Me llega ahora.`); else if (ok) a.di(id, `Guardado: «${texto}». Escríbeme «ya» en el chat y lo leo.`);
  }
  async mira() { try { this.puede = !!this.com && await this.com.canSendToClaude() === 'available'; } catch { this.puede = false; } }
  async avisa(texto) {
    if (!this.puede) return false;
    const tira = async h => this.com.sendToClaude(h ? { threadId: h, text: texto } : { anchor: await this.com.anchorFor(document.querySelector('h1') || this), text: texto });
    try { let r; try { r = await tira(this.hilo); } catch (e) { if (!this.hilo || !['not_found', 'reply_limit', 'invalid'].includes(e?.code)) throw e; r = await tira(null); }
      if (r.threadId && r.threadId !== this.hilo) { this.hilo = r.threadId; this.db?.doc(this.nombre('hilo', 'tablero/linea')).set({ hilo: r.threadId }).catch(() => {}); } return true; }
    catch { return false; }
  }
}
if (!customElements.get('pm-tree-claude')) customElements.define('pm-tree-claude', PmTreeClaude);
})();
