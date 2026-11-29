// <ce-theme-toggle></ce-theme-toggle>
// Botón redondo que va rotando entre los temas de core/themes.js y recuerda el elegido.
//
// Atributos:
//   inline     si está, el botón va en su sitio (por defecto es fijo arriba a la derecha)
//   default    tema inicial si el visitante no ha elegido ninguno (spacemacs-dark)
//   storage    clave de localStorage ("cohete_theme"; storage="" no guarda nada)
//
// Evento: ce-theme-change  (detail: { theme })
import { CeElement, define, sheet } from './core/dom.js';
import { themeNames, applyTheme } from './core/themes.js';

export class CeThemeToggle extends CeElement {
    static styles = sheet(`
        :host { position: fixed; top: 12px; right: 12px; z-index: 950; }
        :host([inline]) { position: static; display: inline-block; }
        button {
            width: 46px; height: 46px; border-radius: 50%;
            border: 1px solid var(--ce-border); background: var(--ce-surface);
            font-size: 22px; line-height: 1; cursor: pointer;
            display: grid; place-items: center;
            box-shadow: 0 4px 14px rgba(0, 0, 0, .35); transition: transform .2s ease;
        }
        button:hover { transform: scale(1.08); }
        button:focus-visible { outline: 2px solid var(--ce-accent); outline-offset: 2px; }
    `);

    connectedCallback() {
        if (this.btn) return;
        this.shadowRoot.innerHTML = `<button part="button" type="button">🎨</button>`;
        this.btn = this.shadowRoot.querySelector('button');
        this.btn.addEventListener('click', () => this.next());
        const saved = this.read();
        const start = themeNames.includes(saved) ? saved : (this.getAttribute('default') || 'spacemacs-dark');
        this.set(start);
    }

    get key() { return this.hasAttribute('storage') ? this.getAttribute('storage') : 'cohete_theme'; }
    read() { try { return this.key ? localStorage.getItem(this.key) : null; } catch { return null; } }
    write(v) { try { if (this.key) localStorage.setItem(this.key, v); } catch { /* sin storage, sin memoria */ } }

    next() {
        const i = themeNames.indexOf(this.theme);
        this.set(themeNames[(i + 1) % themeNames.length]);
    }

    set(theme) {
        if (!applyTheme(theme)) return;
        this.theme = theme;
        this.write(theme);
        this.btn.title = `Tema: ${theme} (pulsa para cambiar)`;
        this.btn.setAttribute('aria-label', `Cambiar tema (ahora: ${theme})`);
        this.dispatchEvent(new CustomEvent('ce-theme-change', { detail: { theme }, bubbles: true, composed: true }));
    }
}

define('ce-theme-toggle', CeThemeToggle);
export default CeThemeToggle;
