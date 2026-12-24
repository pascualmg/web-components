// <pm-matrix>: convierte la página en la lluvia de Matrix, poco a poco, y luego la devuelve intacta. Sin dependencias.
//   <pm-matrix><button>Entrar</button></pm-matrix>    un toque en lo de dentro la empieza
//   <pm-matrix konami></pm-matrix>                    sin nada a la vista: el código Konami. O desde tu código: .entra() y .sal()
// Tres fases: cada letra se vuelve un signo sin moverse de su sitio; los signos se desprenden y caen; y acaba en lluvia con fondo.
// La página no se toca: las letras se tapan con la API de resaltado (CSS Custom Highlight) y lo demás se pinta encima.
// Se sale con un toque o con Escape. Eventos: entra, sale. Con «reducir movimiento», el código Konami no hace nada.
(() => {
const SIGNOS = [...'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:=*+<>'], N = SIGNOS.length;
const TONOS = ['#0b5a2b', '#12a04a', '#35e573', '#d9ffe6'], CELDA = 64, CUERPO = 44;      // de fondo a cabeza; un signo de 44 en una celda de 64
const CAMBIA = 2.6, CAE = 3, NEGRO = [3.2, 6.6], LLUVIA = 4.6, FONDO = 12000;             // segundos de cada fase; y tope de letras
const KONAMI = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a', MARCA = 'pm-matrix';
const azar = (a, b) => a + Math.random() * (b - a), uno = n => Math.random() * n | 0, entre = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const quieto = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const REGLA = `::highlight(${MARCA}){color:transparent!important;fill:transparent!important;text-shadow:none;text-decoration-color:transparent}`;

let hojaSignos;
// Todos los signos, ya espejados y con su brillo, en una sola imagen: pintar mil por fotograma es copiar trozos.
function signos() {
  if (hojaSignos) return hojaSignos;
  const c = document.createElement('canvas'); c.width = N * CELDA; c.height = TONOS.length * CELDA; const x = c.getContext('2d');
  x.font = `${CUERPO}px "Hiragino Kaku Gothic ProN","Noto Sans Mono CJK JP","Noto Sans CJK JP","Yu Gothic","MS Gothic",monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
  TONOS.forEach((t, f) => SIGNOS.forEach((s, i) => { x.save(); x.translate((i + .5) * CELDA, (f + .5) * CELDA); x.scale(-1, 1); x.fillStyle = t; x.shadowColor = '#2bff7a'; x.shadowBlur = f === 3 ? 12 : f * 3; x.fillText(s, 0, 2); x.restore(); }));
  return hojaSignos = c;
}

// Las letras que se ven ahora mismo, una a una: dónde están y cuánto miden. Entra en los componentes con sombra abierta.
function letras(raices) {
  const W = innerWidth, H = innerHeight, sale = [], cortes = new Map();
  const padre = n => n.assignedSlot || n.parentElement || (n.getRootNode() instanceof ShadowRoot ? n.getRootNode().host : null);
  const corte = n => { if (!n) return [0, 0, W, H]; if (cortes.has(n)) return cortes.get(n);
    let c = corte(padre(n)); if (getComputedStyle(n).overflow !== 'visible' && n !== document.body && n !== document.documentElement) { const r = n.getBoundingClientRect(); c = [Math.max(c[0], r.left), Math.max(c[1], r.top), Math.min(c[2], r.right), Math.min(c[3], r.bottom)]; }
    cortes.set(n, c); return c; };
  const anda = raiz => { raices.push(raiz); const w = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 1) { if (n.shadowRoot && n.localName !== 'pm-matrix') anda(n.shadowRoot); continue; }
      const p = n.parentElement || n.getRootNode().host; if (sale.length > FONDO || !n.data.trim() || !p || /^(script|style|noscript|textarea|title)$/i.test(p.localName) || p.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue;
      const r = document.createRange(); r.selectNodeContents(n); const t = r.getBoundingClientRect(); if (!t.width || t.bottom < 0 || t.top > H || t.right < 0 || t.left > W) continue;
      const [x0, y0, x1, y1] = corte(p), alto = parseFloat(getComputedStyle(p).fontSize);
      let i = 0; for (const s of n.data) { const de = i; i += s.length; if (!s.trim()) continue; r.setStart(n, de); r.setEnd(n, i); const b = r.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
        if (b.width && x > x0 && x < x1 && y > y0 && y < y1) sale.push({ x, y, alto: Math.min(alto, b.height), r: new StaticRange({ startContainer: n, startOffset: de, endContainer: n, endOffset: i }) }); } } };
  anda(document.body); return sale;
}

const css = `:host{display:contents}dialog{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;overflow:hidden;cursor:pointer;transition:opacity .4s;touch-action:none;outline:0}
dialog::backdrop{background:none}dialog.fuera{opacity:0}canvas{display:block;width:100%;height:100%}
button{position:absolute;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);padding:10px 16px;border:0;border-radius:8px;background:#021008cc;color:#c9ffdb;font:16px/1.3 system-ui,sans-serif;cursor:pointer;opacity:0;transition:opacity .8s}button.ve{opacity:1}button:focus-visible{outline:2px solid #35e573}`;

class PmMatrix extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = `<style>${css}</style><slot></slot><dialog aria-label="Lluvia de letras"><canvas aria-hidden="true"></canvas><button type="button">Volver a la página</button></dialog>`;
    this.d = this.shadowRoot.querySelector('dialog'); this.c = this.shadowRoot.querySelector('canvas'); this.b = this.shadowRoot.querySelector('button'); this.shadowRoot.querySelector('slot').addEventListener('click', () => this.entra());
    this.d.addEventListener('click', e => { e.stopPropagation(); this.sal(); }); this.d.addEventListener('cancel', e => { e.preventDefault(); this.sal(); }); this.d.addEventListener('close', () => this.limpia());
    for (const t of ['wheel', 'touchmove']) this.d.addEventListener(t, e => e.preventDefault(), { passive: false });
    this.d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.sal(); } else if (/^(Arrow|Page|Home|End)/.test(e.key)) e.preventDefault(); }); }
  connectedCallback() { let teclas = []; this.fin = new AbortController();
    addEventListener('keydown', e => { if (!this.hasAttribute('konami') || quieto() || e.composedPath()[0]?.closest?.('input:not([type=range]),textarea,[contenteditable]')) return; teclas = [...teclas, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-10); if (teclas.join(' ') === KONAMI) { teclas = []; this.entra(); } }, { signal: this.fin.signal });
    addEventListener('resize', () => { if (this.dentro) this.t < LLUVIA + 3 ? this.sal() : this.mide(); }, { signal: this.fin.signal }); }
  disconnectedCallback() { this.fin.abort(); this.limpia(); }
  mide() { const e = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 2); this.W = innerWidth; this.H = innerHeight; this.c.width = this.W * e; this.c.height = this.H * e; this.x = this.c.getContext('2d'); this.x.setTransform(e, 0, 0, e, 0, 0); }
  entra() {
    if (this.dentro || !this.isConnected) return; this.dentro = true; this.t = 0; this.antes = 0; this.raices = []; this.mide(); signos();
    this.ls = letras(this.raices); this.tapa = typeof Highlight === 'function' && CSS.highlights ? new Highlight() : null;
    if (this.tapa) { this.tapa.priority = 1; this.estilo = new CSSStyleSheet(); this.estilo.replaceSync(REGLA); CSS.highlights.set(MARCA, this.tapa); this.raices.forEach(r => { const q = r instanceof ShadowRoot ? r : document; q.adoptedStyleSheets = [...q.adoptedStyleSheets, this.estilo]; }); }
    // Cada columna de letras se suelta a la vez, empezando por la de abajo. Los turnos salen de su sitio, con algo de azar.
    const cols = new Map(), cae = x => { const k = x / 16 | 0; if (!cols.has(k)) cols.set(k, azar(0, 2.2)); return cols.get(k); };
    this.ls.forEach(l => { l.t = azar(0, CAMBIA); l.s = uno(N); l.cae = CAE + cae(l.x) + (1 - l.y / this.H) * .9 + azar(0, .25); l.g = azar(380, 620); l.v = azar(260, 520); });
    this.ls.sort((a, b) => a.t - b.t); this.hechas = 0;
    this.tiras = Array.from({ length: entre(this.W / 11 | 0, 34, 120) }, (_, i) => this.tira({}, azar(.25, 1), LLUVIA + i * .035)).sort((a, b) => b.z - a.z);
    this.d.classList.remove('fuera'); this.b.classList.remove('ve'); this.d.showModal(); this.dispatchEvent(new CustomEvent('entra', { bubbles: true }));
    this.r = requestAnimationFrame(h => this.pinta(h));
  }
  sal() { if (!this.dentro || this.d.classList.contains('fuera')) return; this.destapa(); this.d.classList.add('fuera'); this.cierre = setTimeout(() => this.d.close(), 420); }
  destapa() { if (!this.tapa) return; CSS.highlights.delete(MARCA); this.raices.forEach(r => { const q = r instanceof ShadowRoot ? r : document; q.adoptedStyleSheets = q.adoptedStyleSheets.filter(h => h !== this.estilo); }); this.tapa = null; }
  limpia() { if (!this.dentro) return; clearTimeout(this.cierre); cancelAnimationFrame(this.r); this.destapa(); if (this.d.open) this.d.close(); this.dentro = false; this.ls = this.tiras = this.raices = null; this.c.width = this.c.height = 0; this.dispatchEvent(new CustomEvent('sale', { bubbles: true })); }
  // Una tira de signos, en el espacio: x y z de sitio, y su propio ritmo de aparecer por arriba y borrarse.
  tira(o, z, nace) { const n = 18 + uno(16); return Object.assign(o, { z, x: azar(-1, 1) * (.2 + z), y: azar(-1.15, .1) * z - .1, n, nace, ritmo: azar(7, 15), aguanta: azar(1, 3.5), onda: azar(0, 9), g: Array.from({ length: n }, () => uno(N)) }); }
  signo(g, tono, x, y, alto, a) { if (a <= .02 || y < -alto || y > this.H + alto) return; const q = alto * CELDA / CUERPO; this.x.globalAlpha = a > 1 ? 1 : a; this.x.drawImage(hojaSignos, g * CELDA, tono * CELDA, CELDA, CELDA, x - q / 2, y - q / 2, q, q); }
  pinta(hora) {
    if (!this.dentro) return; const dt = this.antes ? Math.min(.05, (hora - this.antes) / 1000) : 0; this.antes = hora; const t = this.t += dt, { x, W, H } = this;
    if (t > 1.5) this.b.classList.add('ve');
    x.globalAlpha = 1; x.clearRect(0, 0, W, H); const negro = entre((t - NEGRO[0]) / (NEGRO[1] - NEGRO[0])); if (negro) { x.fillStyle = `rgba(0,5,2,${negro * negro * (3 - 2 * negro)})`; x.fillRect(0, 0, W, H); }
    if (t > LLUVIA) this.llueve(t, dt);
    while (this.hechas < this.ls.length && this.ls[this.hechas].t <= t) { const l = this.ls[this.hechas++]; this.tapa?.add(l.r); }
    if (this.ls.length) { let quedan = 0;
      for (let i = 0; i < this.hechas; i++) { const l = this.ls[i]; if (l.fuera) continue; quedan++; const edad = t - l.t; if (Math.random() < dt * (edad < .5 ? 12 : 1.5)) l.s = uno(N);
        const c = t - l.cae; if (c <= 0) { this.signo(l.s, edad < .35 ? 3 : 2, l.x, l.y, l.alto, edad * 6); continue; }
        // Cae acelerando hasta su velocidad, y va dejando una estela que sale de donde estaba.
        const tope = l.v / l.g, y = l.y + (c < tope ? l.g * c * c / 2 : l.v * (c - tope / 2)), paso = l.alto * 1.05, estela = Math.min(9, (y - l.y) / paso | 0); if (y - estela * paso > H + paso) { l.fuera = true; continue; }
        const base = Math.min(estela, 9), pie = l.y + Math.floor((y - l.y) / paso) * paso; this.signo(l.s, 3, l.x, y, l.alto, 1); for (let k = 0; k < base; k++) { const py = pie - k * paso; this.signo((l.s + (py / paso | 0) * 7 + N * 9) % N, k < 3 ? 2 : 1, l.x, py, l.alto, .75 * (1 - k / 9)); } }
      if (!quedan && this.hechas === this.ls.length) this.ls = []; }
    this.r = requestAnimationFrame(h => this.pinta(h));
  }
  llueve(t, dt) {
    const { W, H } = this, k = H * .62, giro = Math.sin(t * .16) * .32, entra = entre((t - LLUVIA) / 3); let orden = false;
    for (const o of this.tiras) { const e = t - o.nace; if (e < 0) continue; o.z -= dt * .055; const sale = o.n / o.ritmo + o.aguanta, borra = Math.max(0, (e - sale) * o.ritmo * 1.3);
      if (o.z < .16 || borra >= o.n) { this.tira(o, azar(.55, 1.05), t + azar(0, .6)); orden = true; continue; }
      const px = W / 2 + (o.x + giro * (o.z - .5)) / o.z * k * Math.max(.75, W / H) * .8, alto = .032 / o.z * k; if (px < -alto || px > W + alto) continue;
      const lejos = entre((1.12 - o.z) / .7) * entre((o.z - .16) / .14) * entra, cabeza = e * o.ritmo, hasta = Math.min(o.n, cabeza | 0); if (Math.random() < dt * 9) o.g[uno(o.n)] = uno(N);
      for (let i = borra | 0; i < hasta; i++) { const punta = i === hasta - 1 && hasta < o.n, onda = Math.sin(i * .55 - t * 3 + o.onda), y = H / 2 + (o.y + i * .036) / o.z * k; this.signo(o.g[i], punta ? 3 : onda > .35 ? 2 : onda > -.45 ? 1 : 0, px, y, alto, punta ? lejos * 1.3 : lejos * entre(cabeza - i)); } }
    if (orden) this.tiras.sort((a, b) => b.z - a.z);
  }
}
customElements.define('pm-matrix', PmMatrix);
})();
