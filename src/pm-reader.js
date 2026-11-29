// <pm-reader for=".content"></pm-reader>
// Herramientas de lectura para cualquier artículo, sin tocar cómo se genera:
//   - tiempo de lectura (lo pinta donde pongas la etiqueta)
//   - barra de progreso fija arriba
//   - índice con los h2/h3, que marca la sección en la que estás (en pantallas anchas va fijo
//     a la derecha; en estrechas, plegable donde pongas la etiqueta)
//   - anclas en cada título (# para enlazar una sección)
//   - botón "Copiar" en cada bloque de código
//
// Atributos:
//   for        selector del artículo a mejorar (obligatorio; p. ej. ".content" o "article")
//   wpm        palabras por minuto para el tiempo de lectura (220)
//   no-toc     sin índice · no-progress sin barra · no-copy sin botones de copiar
//   min-headings  títulos mínimos para mostrar índice (3)
//   headings   selector de los títulos del índice ("h2, h3"; p. ej. "h1, h2" si el contenido
//              usa h1 para las secciones, como el HTML que genera pandoc desde org)
//
// Partes: ::part(meta) ::part(toc) ::part(progress)
// Toca el artículo (light DOM) solo para añadir ids, anclas y botones; los estilos de esos
// añadidos van en una hoja que se adopta en el documento una sola vez.
import { PmElement, define, sheet, esc } from './core/dom.js';

const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'seccion';

let docSheetReady = false;
function adoptDocSheet() {
    if (docSheetReady) return;
    docSheetReady = true;
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet(`
        .pm-anchor { margin-left: .4em; opacity: 0; text-decoration: none; color: var(--pm-muted); font-weight: 400; transition: opacity .15s; }
        :is(h1, h2, h3, h4):hover > .pm-anchor, .pm-anchor:focus { opacity: 1; }
        :is(h1, h2, h3, h4)[id] { scroll-margin-top: 80px; }
        .pm-code { position: relative; }
        .pm-copy {
            position: absolute; top: 8px; right: 8px; z-index: 1;
            font: 600 12px var(--pm-font); padding: 4px 10px; border-radius: 6px; cursor: pointer;
            border: 1px solid var(--pm-border); background: var(--pm-surface); color: var(--pm-text);
            opacity: .75; transition: opacity .15s;
        }
        .pm-copy:hover, .pm-copy:focus-visible { opacity: 1; }
        .pm-copy.ok { color: var(--pm-accent-2); border-color: var(--pm-accent-2); }
    `)];
}

export class PmReader extends PmElement {
    static styles = sheet(`
        :host { display: block; margin: 12px 0; }
        .meta { font: 13px var(--pm-mono); color: var(--pm-muted); }
        .bar {
            position: fixed; top: 0; left: 0; height: 3px; width: 100%; z-index: 1000;
            transform-origin: 0 50%; transform: scaleX(0);
            background: linear-gradient(90deg, var(--pm-accent), var(--pm-pop));
        }
        details.toc { margin-top: 10px; border: 1px solid var(--pm-border); border-radius: 10px; padding: 8px 14px; background: var(--pm-surface); }
        details.toc summary { cursor: pointer; font-weight: 600; color: var(--pm-strong); }
        nav ol { list-style: none; margin-top: 8px; display: grid; gap: 4px; }
        nav li.sub { padding-left: 14px; font-size: .92em; }
        nav a { color: var(--pm-text); display: block; padding: 2px 0 2px 10px; border-left: 2px solid transparent; line-height: 1.35; }
        nav a:hover { color: var(--pm-strong); text-decoration: none; }
        nav a.on { color: var(--pm-accent); border-left-color: var(--pm-accent); }
        .side { display: none; }
        @media (min-width: 1300px) {
            details.toc { display: none; }
            .side {
                display: block; position: fixed; top: 110px; right: 24px; width: 230px;
                max-height: calc(100vh - 140px); overflow: auto; font-size: 14px;
            }
            .side .title { font: 600 12px/1 var(--pm-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--pm-accent-2); margin-bottom: 8px; }
        }
        @media (prefers-reduced-motion: reduce) { .bar { transition: none; } }
    `);

    connectedCallback() {
        if (this.done) return;
        // El artículo puede no estar aún en el DOM si la etiqueta va antes: esperamos al parseo.
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.connectedCallback(), { once: true });
            return;
        }
        const target = document.querySelector(this.getAttribute('for') || 'article');
        if (!target) return;
        this.done = true;
        adoptDocSheet();
        this.target = target;

        const words = (target.innerText || target.textContent || '').trim().split(/\s+/).length;
        const minutes = Math.max(1, Math.round(words / (Number(this.getAttribute('wpm')) || 220)));

        const heads = [...target.querySelectorAll(this.getAttribute('headings') || 'h2, h3')];
        const top = Math.min(...heads.map(h => Number(h.tagName[1])));
        const used = new Set();
        heads.forEach(h => {
            if (!h.id) {
                let id = slug(h.textContent), n = 2;
                while (used.has(id) || document.getElementById(id)) id = `${slug(h.textContent)}-${n++}`;
                h.id = id;
            }
            used.add(h.id);
            if (!h.querySelector('.pm-anchor')) {
                const a = document.createElement('a');
                a.className = 'pm-anchor';
                a.href = `#${h.id}`;
                a.setAttribute('aria-label', `Enlace a esta sección`);
                a.textContent = '#';
                h.append(a);
            }
        });

        const showToc = !this.hasAttribute('no-toc') && heads.length >= (Number(this.getAttribute('min-headings')) || 3);
        const list = showToc ? `<ol>${heads.map(h => `<li class="${Number(h.tagName[1]) > top ? 'sub' : ''}"><a href="#${esc(h.id)}">${esc(h.firstChild?.textContent?.trim() || h.textContent)}</a></li>`).join('')}</ol>` : '';
        this.shadowRoot.innerHTML = `
            <div class="meta" part="meta">⏱ ${minutes} min de lectura · ${words.toLocaleString('es-ES')} palabras</div>
            ${showToc ? `<details class="toc" part="toc"><summary>Índice</summary><nav aria-label="Índice">${list}</nav></details>
                         <aside class="side" part="toc"><div class="title">En este post</div><nav aria-label="Índice">${list}</nav></aside>` : ''}
            ${this.hasAttribute('no-progress') ? '' : '<div class="bar" part="progress" aria-hidden="true"></div>'}`;

        if (!this.hasAttribute('no-copy')) this.#copyButtons();
        this.bar = this.shadowRoot.querySelector('.bar');
        this.links = [...this.shadowRoot.querySelectorAll('nav a')];
        this.heads = heads;
        this.onScroll = () => { if (!this.ticking) { this.ticking = true; requestAnimationFrame(() => { this.ticking = false; this.#update(); }); } };
        addEventListener('scroll', this.onScroll, { passive: true });
        addEventListener('resize', this.onScroll, { passive: true });
        this.#update();
    }

    disconnectedCallback() {
        removeEventListener('scroll', this.onScroll);
        removeEventListener('resize', this.onScroll);
    }

    #copyButtons() {
        this.target.querySelectorAll('pre').forEach(pre => {
            if (pre.closest('.pm-code')) return;
            const wrap = document.createElement('div');
            wrap.className = 'pm-code';
            pre.replaceWith(wrap);
            wrap.append(pre);
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pm-copy';
            b.textContent = 'Copiar';
            b.addEventListener('click', async () => {
                try { await navigator.clipboard.writeText(pre.innerText); b.textContent = '¡Copiado!'; b.classList.add('ok'); }
                catch { b.textContent = 'Selecciona y copia'; }
                setTimeout(() => { b.textContent = 'Copiar'; b.classList.remove('ok'); }, 1600);
            });
            wrap.append(b);
        });
    }

    #update() {
        const r = this.target.getBoundingClientRect();
        const total = r.height - innerHeight;
        const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : (r.top < 0 ? 1 : 0);
        if (this.bar) this.bar.style.transform = `scaleX(${p})`;
        if (!this.links.length) return;
        let current = this.heads[0]?.id;
        for (const h of this.heads) { if (h.getBoundingClientRect().top < 120) current = h.id; else break; }
        this.links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === `#${current}`));
    }
}

define('pm-reader', PmReader);
export default PmReader;
