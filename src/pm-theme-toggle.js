// <pm-theme-toggle></pm-theme-toggle>
// Botón redondo que va rotando entre los temas de core/themes.js y recuerda el elegido.
//
// Atributos:
//   inline     si está, el botón va en su sitio (por defecto es fijo arriba a la derecha)
//   default    tema inicial si el visitante no ha elegido ninguno (spacemacs-dark)
//              default="" empieza con los colores de la página, que entran también en la vuelta
//   storage    clave de localStorage ("cohete_theme"; storage="" no guarda nada)
//
// Evento: pm-theme-change  (detail: { theme })
import { PmElement, define, sheet } from './core/dom.js';
import { themeNames, applyTheme, clearTheme } from './core/themes.js';

export class PmThemeToggle extends PmElement {
    static styles = sheet(`
        :host { position: fixed; top: 12px; right: 12px; z-index: 950; }
        :host([inline]) { position: static; display: inline-block; }
        button {
            width: 46px; height: 46px; border-radius: 50%;
            border: 1px solid var(--pm-border); background: var(--pm-surface);
            font-size: 22px; line-height: 1; cursor: pointer;
            display: grid; place-items: center;
            box-shadow: 0 4px 14px rgba(0, 0, 0, .35); transition: transform .2s ease;
        }
        button:hover { transform: scale(1.08); }
        button:focus-visible { outline: 2px solid var(--pm-accent); outline-offset: 2px; }
    `);

    connectedCallback() {
        if (this.btn) return;
        this.shadowRoot.innerHTML = `<button part="button" type="button">🎨</button>`;
        this.btn = this.shadowRoot.querySelector('button');
        this.btn.addEventListener('click', () => this.next());
        const saved = this.read();
        const start = this.names.includes(saved) ? saved : (this.getAttribute('default') ?? 'spacemacs-dark');
        this.set(start);
    }

    get key() { return this.hasAttribute('storage') ? this.getAttribute('storage') : 'cohete_theme'; }
    read() { try { return this.key ? localStorage.getItem(this.key) : null; } catch { return null; } }
    write(v) { try { if (this.key) localStorage.setItem(this.key, v); } catch { /* sin storage, sin memoria */ } }

    get names() { return this.getAttribute('default') === '' ? ['', ...themeNames] : themeNames; }

    next() {
        this.set(this.names[(this.names.indexOf(this.theme) + 1) % this.names.length]);
    }

    set(theme) {
        if (theme === '') clearTheme(); else if (!applyTheme(theme)) return;
        this.theme = theme;
        this.write(theme);
        const name = theme || 'el de la página';
        this.btn.title = `Tema: ${name} (pulsa para cambiar)`;
        this.btn.setAttribute('aria-label', `Cambiar tema (ahora: ${name})`);
        this.dispatchEvent(new CustomEvent('pm-theme-change', { detail: { theme }, bubbles: true, composed: true }));
    }
}

define('pm-theme-toggle', PmThemeToggle);
export default PmThemeToggle;
