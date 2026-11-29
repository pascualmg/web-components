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

// TOKENS. Todo el diseño de la librería cuelga de estas variables --ce-*.
// Se declaran UNA vez en el documento con :where(:root) (especificidad cero), así que
// cualquiera las pisa desde fuera:   body { --ce-accent: hotpink; }
// Por defecto apuntan a las paletas de themes.js (--bg1, --head1...), y si no hay tema
// cargado caen a spacemacs-dark.
export const tokensCss = `
:where(:root) {
    --ce-bg: var(--bg1, #292b2e);
    --ce-surface: var(--bg2, #212026);
    --ce-text: var(--base, #b2b2b2);
    --ce-strong: var(--cursor, #e3dedd);
    --ce-muted: var(--base-dim, #686868);
    --ce-border: color-mix(in srgb, var(--border, #5d4d7a) 70%, transparent);
    --ce-accent: var(--head1, #4f97d7);
    --ce-accent-2: var(--head2, #2d9574);
    --ce-pop: var(--comp, #c56ec3);
    --ce-on-accent: var(--bg1, #292b2e);
    --ce-term: var(--bg3, #100a14);
    --ce-term-text: var(--suc, #86dc2f);
    --ce-radius: 16px;
    --ce-font: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    --ce-mono: 'JetBrains Mono', 'Fira Code', ui-monospace, monospace;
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
    :host { display: block; color: var(--ce-text); font-family: var(--ce-font); line-height: 1.55; }
    :host([hidden]) { display: none; }
    a { color: var(--ce-accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    ul { list-style: none; }
    h2, h3, h4 { color: var(--ce-strong); line-height: 1.25; }
    .muted { color: var(--ce-muted); }
    .eyebrow { font: 600 12px/1.2 var(--ce-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--ce-accent-2); }
    .btn {
        display: inline-flex; align-items: center; gap: 8px;
        padding: 10px 18px; border-radius: 999px; font: 600 15px var(--ce-font);
        border: 1px solid var(--ce-border); color: var(--ce-strong); background: transparent; cursor: pointer;
        transition: transform .15s ease, border-color .15s ease;
    }
    .btn:hover { text-decoration: none; transform: translateY(-1px); border-color: var(--ce-accent); }
    .btn.primary { background: var(--ce-accent); color: var(--ce-on-accent); border-color: transparent; }
`);

// Base de todos los componentes: shadow DOM abierto + tokens + hoja base + la propia.
export class CeElement extends HTMLElement {
    static styles = null;   // sheet(...) propia de cada componente

    constructor() {
        super();
        ensureTokens();
        const own = this.constructor.styles;
        this.attachShadow({ mode: 'open' }).adoptedStyleSheets = own ? [baseSheet, own] : [baseSheet];
    }
}
