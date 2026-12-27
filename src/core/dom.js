// Lo mínimo para escribir Web Components sin framework.
//
//  - template(): un <template> es un MOLDE. El navegador lo parsea una vez y no lo pinta.
//  - stamp():    clona el molde en un DocumentFragment (la BANDEJA). Montas ahí todo y lo
//                metes en la página de golpe: un solo repintado.
//  - sheet():    una hoja de estilos construible (CSSStyleSheet). Se crea UNA vez y la
//                comparten todos los shadow roots vía adoptedStyleSheets, sin duplicar CSS.
//  - define():   customElements.define idempotente (importar dos veces no revienta).

export const esc = (v = '') => String(v).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

export function template(markup) {
    const t = document.createElement('template');
    t.innerHTML = markup;
    return t;
}

// importNode (y no tpl.content.cloneNode): el contenido de un <template> vive en un documento
// inerte y ahí los custom elements NO se "despiertan". Importándolo, nacen ya mejorados.
export const stamp = (tpl) => document.importNode(tpl.content, true);

export function sheet(css) {
    const s = new CSSStyleSheet();
    s.replaceSync(css);
    return s;
}

export function define(tag, klass) {
    if (!customElements.get(tag)) customElements.define(tag, klass);
    return klass;
}

// A quién acompaña una pieza: el elemento con id = atributo `de` o, sin él, el primer custom element que lleva dentro.
export async function objetivo(host) {
    const id = host.getAttribute('de');
    const mira = () => id
        ? host.getRootNode().getElementById?.(id) || document.getElementById(id)
        : [...host.children].find((h) => h.localName.includes('-'));
    if (!mira() && document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
    const t = mira();
    if (t) await customElements.whenDefined(t.localName);
    return t || null;
}

// TOKENS. Todo el diseño de la librería cuelga de estas variables --pm-*.
// Se declaran UNA vez en el documento con :where(:root) (especificidad cero), así que
// cualquiera las pisa desde fuera:   body { --pm-accent: hotpink; }
// Por defecto apuntan a las paletas de themes.js (--bg1, --head1...), y si no hay tema
// cargado caen a spacemacs-dark.
export const tokensCss = `
:where(:root) {
    --pm-bg: var(--bg1, #292b2e);
    --pm-surface: var(--bg2, #212026);
    --pm-text: var(--base, #b2b2b2);
    --pm-strong: var(--cursor, #e3dedd);
    --pm-muted: var(--base-dim, #686868);
    --pm-border: color-mix(in srgb, var(--border, #5d4d7a) 70%, transparent);
    --pm-accent: var(--head1, #4f97d7);
    --pm-accent-2: var(--head2, #2d9574);
    --pm-pop: var(--comp, #c56ec3);
    --pm-on-accent: var(--bg1, #292b2e);
    --pm-term: var(--bg3, #100a14);
    --pm-term-text: var(--suc, #86dc2f);
    --pm-radius: 16px;
    --pm-font: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    --pm-mono: 'JetBrains Mono', 'Fira Code', ui-monospace, monospace;
}`;

let tokensReady = false;
export function ensureTokens() {
    if (tokensReady) return;
    tokensReady = true;
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet(tokensCss)];
}

// Estilos base que comparten todos los componentes.
export const baseSheet = sheet(`
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :host { display: block; color: var(--pm-text); font-family: var(--pm-font); line-height: 1.55; }
    :host([hidden]) { display: none; }
    a { color: var(--pm-accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    ul { list-style: none; }
    h2, h3, h4 { color: var(--pm-strong); line-height: 1.25; }
    .muted { color: var(--pm-muted); }
    .eyebrow { font: 600 12px/1.2 var(--pm-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--pm-accent-2); }
    .btn {
        display: inline-flex; align-items: center; gap: 8px;
        padding: 10px 18px; border-radius: 999px; font: 600 15px var(--pm-font);
        border: 1px solid var(--pm-border); color: var(--pm-strong); background: transparent; cursor: pointer;
        transition: transform .15s ease, border-color .15s ease;
    }
    .btn:hover { text-decoration: none; transform: translateY(-1px); border-color: var(--pm-accent); }
    .btn.primary { background: var(--pm-accent); color: var(--pm-on-accent); border-color: transparent; }
`);

// Base de todos los componentes: shadow DOM abierto + tokens + hoja base + la propia.
export class PmElement extends HTMLElement {
    static styles = null;   // sheet(...) propia de cada componente

    constructor() {
        super();
        ensureTokens();
        const own = this.constructor.styles;
        this.attachShadow({ mode: 'open' }).adoptedStyleSheets = own ? [baseSheet, own] : [baseSheet];
    }
}
